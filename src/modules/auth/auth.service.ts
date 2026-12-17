import { AUTH_ERROR_CODE } from '@/core/constants/exception/error-code/authentication.code';
import { AUTH_ERROR_RES } from '@/core/constants/exception/error-response/authentication.res';
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Device, DeviceDocument } from '../devices/schemas/device.schema';
import { DeviceService } from '../devices/device.service';
import { UserService } from '../users/user.service';
import { RegisterDeviceDto } from './dto/register-device.dto';
import { AuthTokenIssuerService } from './services/auth-token-issuer.service';

@Injectable()
export class AuthService {
  constructor(
    private readonly deviceService: DeviceService,
    @InjectModel(Device.name) private readonly deviceModel: Model<DeviceDocument>,
    private readonly userService: UserService,
    private readonly authTokenIssuerService: AuthTokenIssuerService,
  ) {}

  async registerDevice(dto: RegisterDeviceDto) {
    const device = await this.deviceService.createOrUpdate({
      deviceId: dto.deviceId,
      deviceName: dto.deviceName,
      deviceType: dto.deviceType,
      timezone: dto.timezone,
    });
    const guest = await this.userService.findOrCreateByDeviceId(device._id);
    const credentials = this.authTokenIssuerService.generateCredentials();
    // Register device returns a guest identity, as before. Rotate both keys.
    await this.deviceModel.updateOne(
      { _id: device._id },
      {
        $set: {
          userId: guest._id,
          authDeviceId: device._id,
          revokedAt: null,
          revokeReason: null,
          publicKey: credentials.publicKey,
          privateKey: credentials.privateKey,
        },
      },
    );
    const sessionId = device._id.toString();
    await this.authTokenIssuerService.replaceCachedSecrets(sessionId, credentials);

    return {
      ...this.authTokenIssuerService.issueTokens({
        userId: guest._id.toString(),
        sessionId,
        deviceId: sessionId,
        credentials,
      }),
      provider: null,
      user: { id: guest._id.toString() },
    };
  }

  async logout(sessionId: string) {
    const device = await this.activeDevice(sessionId);
    const guest = await this.userService.findOrCreateByDeviceId(device._id);
    const credentials = this.authTokenIssuerService.generateCredentials();
    await this.deviceModel.updateOne(
      { _id: device._id },
      {
        $set: {
          userId: guest._id,
          authDeviceId: device._id,
          revokedAt: null,
          revokeReason: null,
          publicKey: credentials.publicKey,
          privateKey: credentials.privateKey,
        },
      },
    );
    await this.authTokenIssuerService.replaceCachedSecrets(sessionId, credentials);

    return {
      ...this.authTokenIssuerService.issueTokens({
        userId: guest._id.toString(),
        sessionId,
        deviceId: sessionId,
        credentials,
      }),
      provider: null,
      user: { id: guest._id.toString() },
    };
  }

  async refreshToken(sessionId: string) {
    const device = await this.activeDevice(sessionId);
    const credentials = this.authTokenIssuerService.generateCredentials();
    await this.deviceModel.updateOne(
      { _id: device._id },
      {
        $set: {
          publicKey: credentials.publicKey,
          privateKey: credentials.privateKey,
        },
      },
    );
    await this.authTokenIssuerService.replaceCachedSecrets(sessionId, credentials);

    return this.authTokenIssuerService.issueTokens({
      userId: device.userId!.toString(),
      sessionId,
      deviceId: device._id.toString(),
      credentials,
    });
  }

  private async activeDevice(sessionId: string): Promise<DeviceDocument> {
    const device = Types.ObjectId.isValid(sessionId) ? await this.deviceModel.findById(sessionId).exec() : null;
    if (!device || device.revokedAt || !device.userId || !device.publicKey || !device.privateKey) {
      throw new UnauthorizedException({
        errorCode: AUTH_ERROR_CODE.SESSION_REVOKED,
        message: AUTH_ERROR_RES[AUTH_ERROR_CODE.SESSION_REVOKED],
      });
    }

    return device;
  }
}
