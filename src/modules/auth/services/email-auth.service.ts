import { AUTH_ERROR_CODE } from '@/core/constants/exception/error-code/authentication.code';
import { AUTH_ERROR_RES } from '@/core/constants/exception/error-response/authentication.res';
import { formatStorageUrl } from '@/core/helper';
import { CacheService } from '@/libs/redis/cache.service';
import {
  EMAIL_OTP_EXPIRED_MESSAGE,
  EMAIL_OTP_INCORRECT_MESSAGE,
  EMAIL_OTP_MAX_FAILED_ATTEMPTS,
  EMAIL_OTP_TOO_MANY_ATTEMPTS_MESSAGE,
} from '@/modules/mailbox/constant/email-otp.constant';
import { EmailOtpPayload } from '@/modules/mailbox/constant/mailbox.type';
import { MailboxService } from '@/modules/mailbox/mailbox.service';
import { SessionRevokeReason } from '../constant/session-revoke.constant';
import { Device as AuthDevice, DeviceDocument as AuthDeviceDocument } from '@/modules/devices/schemas/device.schema';
import { AuthProviderType } from '@/modules/users/constant/user.constant';
import { User, UserDocument } from '@/modules/users/schemas/user.schema';
import { UserService } from '@/modules/users/user.service';
import { ConflictException, HttpException, HttpStatus, Injectable, UnauthorizedException } from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import { Connection, Model, Types } from 'mongoose';
import { getEmailOtpCacheKey } from '../../mailbox/constant/email-otp.constant';
import { SendEmailOtpDto } from '../dto/send-email-otp.dto';
import { VerifyEmailOtpDto } from '../dto/verify-email-otp.dto';
import { generateDisplayNameFromEmail } from '../utils/display-name.util';
import { AuthTokenIssuerService } from './auth-token-issuer.service';

@Injectable()
export class EmailAuthService {
  constructor(
    @InjectConnection()
    private readonly connection: Connection,
    @InjectModel(User.name)
    private readonly userModel: Model<UserDocument>,
    @InjectModel(AuthDevice.name)
    private readonly sessionModel: Model<AuthDeviceDocument>,
    private readonly cacheService: CacheService,
    private readonly authTokenIssuerService: AuthTokenIssuerService,
    private readonly mailboxService: MailboxService,
    private readonly userService: UserService,
  ) {}

  async sendEmailOtp(dto: SendEmailOtpDto) {
    // Step 1: Use the normalized email from the DTO.
    const email = dto.email;

    // Step 2: Reserve send quota, store the short-lived plaintext OTP, and enqueue SMTP delivery.
    return this.mailboxService.createAndQueueEmailOtp(email);
  }

  async verifyEmailOtp(params: {
    dto: VerifyEmailOtpDto;
    currentSessionId: string;
    currentUserId: string;
    currentDeviceId: string;
  }) {
    const { dto, currentSessionId, currentUserId, currentDeviceId } = params;
    const email = dto.email;

    // Step 1: Validate signed auth context before reading the OTP cache.
    if (
      !Types.ObjectId.isValid(currentSessionId) ||
      !Types.ObjectId.isValid(currentUserId) ||
      !Types.ObjectId.isValid(currentDeviceId)
    ) {
      throw new UnauthorizedException({
        errorCode: AUTH_ERROR_CODE.TOKEN_INVALID,
        message: AUTH_ERROR_RES[AUTH_ERROR_CODE.TOKEN_INVALID],
      });
    }

    const sessionObjectId = new Types.ObjectId(currentSessionId);
    const userObjectId = new Types.ObjectId(currentUserId);
    const deviceObjectId = new Types.ObjectId(currentDeviceId);
    const otpKey = getEmailOtpCacheKey(email);
    const payload = await this.cacheService.get<EmailOtpPayload>(otpKey);

    // Step 2: Load the Redis OTP payload stored for this normalized email.
    if (!payload) {
      throw new HttpException(
        {
          message: EMAIL_OTP_EXPIRED_MESSAGE,
          errorType: 'EMAIL_OTP_EXPIRED_MESSAGE',
        },
        HttpStatus.BAD_REQUEST,
      );
    }

    const nowMs = Date.now();
    const expiresAtMs = new Date(payload.expiresAt).getTime();

    // Step 3: Consume expired or malformed OTPs so clients request a new one.
    if (Number.isNaN(expiresAtMs) || expiresAtMs <= nowMs) {
      await this.cacheService.del(otpKey);
      throw new HttpException(
        {
          message: EMAIL_OTP_EXPIRED_MESSAGE,
          errorType: 'EMAIL_OTP_EXPIRED_MESSAGE',
        },
        HttpStatus.BAD_REQUEST,
      );
    }

    // Step 4: Stop accepting codes once the allowed incorrect attempts are exceeded.
    if (payload.failedAttempts > EMAIL_OTP_MAX_FAILED_ATTEMPTS) {
      throw new HttpException(
        {
          message: EMAIL_OTP_TOO_MANY_ATTEMPTS_MESSAGE,
          errorType: 'EMAIL_OTP_TOO_MANY_ATTEMPTS_MESSAGE',
        },
        HttpStatus.BAD_REQUEST,
      );
    }

    // Step 5: Wrong codes increment attempts while preserving the original TTL.
    if (payload.code !== dto.code) {
      const failedAttempts = payload.failedAttempts + 1;

      await this.cacheService.set(otpKey, { ...payload, failedAttempts }, Math.max(1, expiresAtMs - nowMs));

      if (failedAttempts > EMAIL_OTP_MAX_FAILED_ATTEMPTS) {
        throw new HttpException(
          {
            message: EMAIL_OTP_TOO_MANY_ATTEMPTS_MESSAGE,
            errorType: 'EMAIL_OTP_TOO_MANY_ATTEMPTS_MESSAGE',
          },
          HttpStatus.BAD_REQUEST,
        );
      }

      throw new HttpException(
        {
          message: EMAIL_OTP_INCORRECT_MESSAGE,
          errorType: 'EMAIL_OTP_INCORRECT_MESSAGE',
        },
        HttpStatus.BAD_REQUEST,
      );
    }

    const now = new Date();
    const credentials = this.authTokenIssuerService.generateCredentials();
    const generatedDisplayName = generateDisplayNameFromEmail(email);
    const emailProviderAccount = {
      providerName: AuthProviderType.EMAIL,
      providerId: email,
      email,
      linkedAt: now,
    };
    let registeredUser!: UserDocument;
    let previousActiveSessionIds: string[] = [];
    let canSync = false;
    let responseDisplayName: string | null | undefined;

    const mongoSession = await this.connection.startSession();
    try {
      // Step 6: Resolve the email account and rotate the session atomically.
      await mongoSession.withTransaction(async () => {
        // Step 6.1: Re-check the current session to avoid stale tokens.
        const currentSession = await this.sessionModel
          .findOne({
            _id: sessionObjectId,
            userId: userObjectId,
            authDeviceId: deviceObjectId,
            revokedAt: null,
            deletedAt: null,
          })
          .session(mongoSession)
          .exec();

        if (!currentSession) {
          throw new UnauthorizedException({
            errorCode: AUTH_ERROR_CODE.SESSION_REVOKED,
            message: AUTH_ERROR_RES[AUTH_ERROR_CODE.SESSION_REVOKED],
          });
        }

        // Step 6.2: Email OTP login must start from the device's guest user.
        const guestUser = await this.userModel
          .findOne({
            _id: userObjectId,
            deviceIds: deviceObjectId,
            'authProviders.0': { $exists: false },
            deletedAt: null,
          })
          .session(mongoSession)
          .exec();

        if (!guestUser) {
          throw new UnauthorizedException({
            errorCode: AUTH_ERROR_CODE.ANONYMOUS_DEVICE_NOT_READY,
            message: AUTH_ERROR_RES[AUTH_ERROR_CODE.ANONYMOUS_DEVICE_NOT_READY],
          });
        }

        // Step 6.3: Resolve by email provider first, then by primaryEmail.
        const existingUserByProvider = await this.userModel
          .findOne({
            authProviders: {
              $elemMatch: {
                providerName: AuthProviderType.EMAIL,
                providerId: email,
              },
            },
            deletedAt: null,
          })
          .session(mongoSession)
          .exec();

        const existingUser =
          existingUserByProvider ??
          (await this.userModel
            .findOne({
              primaryEmail: email,
              deletedAt: null,
            })
            .session(mongoSession)
            .exec());

        if (existingUser && !existingUser._id.equals(guestUser._id)) {
          // Step 6.4: Existing accounts take over this guest session.
          registeredUser = existingUser;
          responseDisplayName = existingUser.displayName ?? null;

          const hasEmailProvider = existingUser.authProviders?.some(
            (provider) => provider.providerName === AuthProviderType.EMAIL && provider.providerId === email,
          );
          const userSet: Record<string, unknown> = {};
          if (!existingUser.primaryEmail) {
            userSet.primaryEmail = email;
          }

          if (!existingUser.displayName && generatedDisplayName) {
            userSet.displayName = generatedDisplayName;
            responseDisplayName = generatedDisplayName;
          }

          const userUpdate: Record<string, unknown> = {};
          if (Object.keys(userSet).length > 0) {
            userUpdate.$set = userSet;
          }

          if (!hasEmailProvider) {
            userUpdate.$addToSet = {
              authProviders: emailProviderAccount,
            };
          }

          if (Object.keys(userUpdate).length > 0) {
            await this.userModel.updateOne({ _id: existingUser._id, deletedAt: null }, userUpdate, {
              session: mongoSession,
            });
          }

          await this.userModel.updateOne(
            {
              _id: registeredUser._id,
              deletedAt: null,
            },
            {
              $inc: {
                authSessionVersion: 1,
              },
            },
            {
              session: mongoSession,
            },
          );

          // Step 6.5: Enforce one active session for this registered account.
          const previousSessions = await this.sessionModel
            .find({
              _id: { $ne: sessionObjectId },
              userId: registeredUser._id,
              revokedAt: null,
              deletedAt: null,
            })
            .select('_id authDeviceId')
            .session(mongoSession)
            .exec();

          previousActiveSessionIds = previousSessions.map((session) => session._id.toString());

          const previousDeviceIds = previousSessions
            .map((session) => session.authDeviceId)
            .filter((id): id is Types.ObjectId => id != null);

          if (previousDeviceIds.length > 0) {
            await this.userModel
              .find({
                deviceIds: { $in: previousDeviceIds },
                'authProviders.0': { $exists: false },
                deletedAt: null,
              })
              .select('_id')
              .session(mongoSession)
              .exec();
          }

          if (previousSessions.length > 0) {
            await this.sessionModel.updateMany(
              {
                _id: {
                  $in: previousSessions.map((session) => session._id),
                },
              },
              {
                $set: {
                  revokedAt: now,
                  revokeReason: SessionRevokeReason.SIGNED_IN_ON_ANOTHER_DEVICE,
                },
                $unset: {
                  publicKey: '',
                  privateKey: '',
                },
              },
              { session: mongoSession },
            );
          }

          currentSession.userId = registeredUser._id;
          currentSession.authDeviceId = deviceObjectId;
          currentSession.revokedAt = null;
          currentSession.revokeReason = null;
          currentSession.publicKey = credentials.publicKey;
          currentSession.privateKey = credentials.privateKey;
          await currentSession.save({ session: mongoSession });

          return;
        }

        // Step 6.6: No account owns the email, so promote the current guest user.
        const updatedUser = await this.userModel
          .findOneAndUpdate(
            {
              _id: guestUser._id,
              'authProviders.0': { $exists: false },
              deletedAt: null,
            },
            {
              $set: {
                primaryEmail: email,
                firstAccountSyncedAt: now,
                ...(generatedDisplayName ? { displayName: generatedDisplayName } : {}),
              },
              $addToSet: {
                authProviders: emailProviderAccount,
              },
            },
            { returnDocument: 'after', session: mongoSession },
          )
          .exec();

        if (!updatedUser) {
          throw new UnauthorizedException({
            errorCode: AUTH_ERROR_CODE.ANONYMOUS_DEVICE_NOT_READY,
            message: AUTH_ERROR_RES[AUTH_ERROR_CODE.ANONYMOUS_DEVICE_NOT_READY],
          });
        }

        registeredUser = updatedUser;
        canSync = true;
        responseDisplayName = updatedUser.displayName ?? null;
        currentSession.userId = registeredUser._id;
        currentSession.authDeviceId = deviceObjectId;
        currentSession.revokedAt = null;
        currentSession.revokeReason = null;
        currentSession.publicKey = credentials.publicKey;
        currentSession.privateKey = credentials.privateKey;
        await currentSession.save({ session: mongoSession });
      });
    } catch (error: any) {
      if (error?.code === 11000) {
        throw new ConflictException({
          errorCode: AUTH_ERROR_CODE.EMAIL_EXIST,
          message: AUTH_ERROR_RES[AUTH_ERROR_CODE.EMAIL_EXIST],
        });
      }

      throw error;
    } finally {
      // Step 7: Always release the Mongo session after commit or abort.
      await mongoSession.endSession();
    }

    // Step 8: Apply cache side effects only after the transaction commits.
    await Promise.all(
      previousActiveSessionIds.map((sessionId) => this.authTokenIssuerService.invalidateCachedSecrets(sessionId)),
    );
    await this.authTokenIssuerService.replaceCachedSecrets(currentSessionId, credentials);
    await this.cacheService.del(otpKey);

    const registeredUserId = registeredUser._id.toString();

    return {
      ...this.authTokenIssuerService.issueTokens({
        userId: registeredUserId,
        sessionId: currentSessionId,
        deviceId: currentDeviceId,
        credentials,
      }),
      provider: AuthProviderType.EMAIL,
      canSync,
      user: {
        id: registeredUserId,
        email: registeredUser.primaryEmail ?? email ?? null,
        displayName: responseDisplayName ?? registeredUser.displayName ?? null,
        avatarUrl: registeredUser.avatarUrl ? formatStorageUrl(registeredUser.avatarUrl) : null,
      },
    };
  }
}
