import { AUTH_ERROR_CODE } from '@/core/constants/exception/error-code/authentication.code';
import { AUTH_ERROR_RES } from '@/core/constants/exception/error-response/authentication.res';
import { CacheService } from '@/libs/redis/cache.service';
import { Device, DeviceDocument } from '@/modules/devices/schemas/device.schema';
import { SessionRevokeReason } from '../constant/session-revoke.constant';
import { Device as AuthDevice, DeviceDocument as AuthDeviceDocument } from '@/modules/devices/schemas/device.schema';
import { AuthProviderType } from '@/modules/users/constant/user.constant';
import { User, UserDocument } from '@/modules/users/schemas/user.schema';
import { UserService } from '@/modules/users/user.service';
import { ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import { Connection, Model, Types } from 'mongoose';
import { AppleLoginDto } from '../dto/apple-login.dto';
import { generateDisplayNameFromEmail, normalizeProviderDisplayName } from '../utils/display-name.util';
import { AppleIdentityTokenService } from './apple-identity-token.service';
import { AppleNonceService } from './apple-nonce.service';
import { AuthTokenIssuerService } from './auth-token-issuer.service';
import { ProviderAccountLinkerService } from './provider-account-linker.service';

@Injectable()
export class AppleAuthService {
  constructor(
    @InjectConnection()
    private readonly connection: Connection,
    @InjectModel(User.name)
    private readonly userModel: Model<UserDocument>,
    @InjectModel(AuthDevice.name)
    private readonly sessionModel: Model<AuthDeviceDocument>,
    @InjectModel(Device.name)
    private readonly deviceModel: Model<DeviceDocument>,
    private readonly appleIdentityTokenService: AppleIdentityTokenService,
    private readonly appleNonceService: AppleNonceService,
    private readonly authTokenIssuerService: AuthTokenIssuerService,
    private readonly userService: UserService,
    private readonly cacheService: CacheService,
    private readonly providerAccountLinkerService: ProviderAccountLinkerService,
  ) {}

  async login(params: {
    dto: AppleLoginDto;
    currentSessionId: string;
    currentUserId: string;
    currentDeviceId: string;
  }) {
    const { dto, currentSessionId, currentUserId, currentDeviceId } = params;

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

    const expectedNonceHash = await this.appleNonceService.consume(currentSessionId, dto.rawNonce);
    const appleIdentity = await this.appleIdentityTokenService.verify(dto.identityToken, expectedNonceHash);

    const sessionObjectId = new Types.ObjectId(currentSessionId);
    const deviceObjectId = new Types.ObjectId(currentDeviceId);
    const requestUserObjectId = new Types.ObjectId(currentUserId);
    const credentials = this.authTokenIssuerService.generateCredentials();

    let registeredUserId!: Types.ObjectId;
    let anonymousUserId!: Types.ObjectId;
    let previousActiveSessionIds: string[] = [];
    let canSync = false;
    let responseEmail: string | undefined;
    let responseDisplayName: string | undefined;

    const mongoSession = await this.connection.startSession();
    try {
      await mongoSession.withTransaction(async () => {
        const currentSession = await this.sessionModel
          .findOne({
            _id: sessionObjectId,
            authDeviceId: deviceObjectId,
            userId: requestUserObjectId,
            revokedAt: null,
          })
          .session(mongoSession)
          .exec();

        if (!currentSession) {
          throw new UnauthorizedException({
            errorCode: AUTH_ERROR_CODE.SESSION_REVOKED,
            message: AUTH_ERROR_RES[AUTH_ERROR_CODE.SESSION_REVOKED],
          });
        }

        const device = await this.deviceModel.findById(deviceObjectId).session(mongoSession).exec();

        if (!device) {
          throw new ConflictException({
            errorCode: AUTH_ERROR_CODE.ANONYMOUS_DEVICE_NOT_READY,
            message: AUTH_ERROR_RES[AUTH_ERROR_CODE.ANONYMOUS_DEVICE_NOT_READY],
          });
        }

        const anonymousUser = await this.userModel
          .findOne({
            deviceIds: deviceObjectId,
            'authProviders.0': { $exists: false },
            deletedAt: null,
          })
          .session(mongoSession)
          .exec();

        if (!anonymousUser) {
          throw new ConflictException({
            errorCode: AUTH_ERROR_CODE.ANONYMOUS_DEVICE_NOT_READY,
            message: AUTH_ERROR_RES[AUTH_ERROR_CODE.ANONYMOUS_DEVICE_NOT_READY],
          });
        }

        anonymousUserId = anonymousUser._id;

        const now = new Date();

        const displayName = this.buildDisplayName(dto.givenName, dto.familyName, appleIdentity.email);

        const { user: registeredUser, canSync: providerSynced } =
          await this.providerAccountLinkerService.resolveOrCreateRegisteredUser({
            anonymousUserId,
            provider: AuthProviderType.APPLE,
            subject: appleIdentity.subject,
            email: appleIdentity.email,
            displayName,
            now,
            session: mongoSession,
            invalidIdentityErrorCode: AUTH_ERROR_CODE.APPLE_IDENTITY_INVALID,
            invalidIdentityMessage: AUTH_ERROR_RES[AUTH_ERROR_CODE.APPLE_IDENTITY_INVALID],
            missingEmailErrorCode: AUTH_ERROR_CODE.PROVIDER_EMAIL_REQUIRED,
            missingEmailMessage: AUTH_ERROR_RES[AUTH_ERROR_CODE.PROVIDER_EMAIL_REQUIRED],
          });
        canSync = providerSynced;

        registeredUserId = registeredUser._id;
        responseEmail = registeredUser.primaryEmail ?? appleIdentity.email;
        responseDisplayName = registeredUser.displayName ?? displayName;

        await this.userModel.updateOne(
          {
            _id: registeredUserId,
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

        const previousSessions = await this.sessionModel
          .find({
            _id: { $ne: sessionObjectId },
            userId: registeredUserId,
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
              _id: { $in: previousSessions.map((session) => session._id) },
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

        currentSession.userId = registeredUserId;
        currentSession.authDeviceId = deviceObjectId;
        currentSession.revokedAt = null;
        currentSession.revokeReason = null;
        currentSession.publicKey = credentials.publicKey;
        currentSession.privateKey = credentials.privateKey;
        await currentSession.save({ session: mongoSession });

        const userSet: Record<string, unknown> = {};
        if (!registeredUser.primaryEmail && appleIdentity.email) {
          userSet.primaryEmail = appleIdentity.email;
          responseEmail = appleIdentity.email;
        }

        if (!registeredUser.displayName && displayName) {
          userSet.displayName = displayName;
          responseDisplayName = displayName;
        }

        const userUpdate: Record<string, unknown> = { $set: userSet };
        const hasAppleProvider = registeredUser.authProviders?.some(
          (provider) =>
            provider.providerName === AuthProviderType.APPLE && provider.providerId === appleIdentity.subject,
        );
        if (!hasAppleProvider) {
          userUpdate.$addToSet = {
            authProviders: {
              providerName: AuthProviderType.APPLE,
              providerId: appleIdentity.subject,
              email: appleIdentity.email,
              linkedAt: now,
            },
          };
        }

        await this.userModel.updateOne({ _id: registeredUserId }, userUpdate, {
          session: mongoSession,
        });
      });
    } catch (error: any) {
      if (error?.code === 11000) {
        throw new ConflictException({
          errorCode: AUTH_ERROR_CODE.APPLE_LOGIN_CONFLICT,
          message: AUTH_ERROR_RES[AUTH_ERROR_CODE.APPLE_LOGIN_CONFLICT],
        });
      }

      throw error;
    } finally {
      await mongoSession.endSession();
    }

    await Promise.all(
      previousActiveSessionIds.map((sessionId) => this.authTokenIssuerService.invalidateCachedSecrets(sessionId)),
    );
    await this.authTokenIssuerService.replaceCachedSecrets(currentSessionId, credentials);

    const tokens = this.authTokenIssuerService.issueTokens({
      userId: registeredUserId.toString(),
      sessionId: currentSessionId,
      deviceId: currentDeviceId,
      credentials,
    });

    return {
      ...tokens,
      provider: AuthProviderType.APPLE,
      canSync,
      user: {
        id: registeredUserId.toString(),
        email: responseEmail ?? null,
        displayName: responseDisplayName ?? null,
      },
    };
  }

  private buildDisplayName(givenName?: string, familyName?: string, email?: string): string | undefined {
    const providerDisplayName = normalizeProviderDisplayName(
      [givenName, familyName]
        .map((part) => part?.trim())
        .filter(Boolean)
        .join(' '),
    );

    /*
     * Nếu Apple có trả tên thật thì giữ tên đó.
     */
    if (providerDisplayName) {
      return providerDisplayName;
    }

    /*
     * Apple không trả tên:
     * fallback từ email.
     */
    return generateDisplayNameFromEmail(email);
  }
}
