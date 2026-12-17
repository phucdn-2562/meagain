import { IS_PUBLIC } from '@/core/constants/app.constant';
import { AUTH_ERROR_CODE } from '@/core/constants/exception/error-code/authentication.code';
import { AUTH_ERROR_RES } from '@/core/constants/exception/error-response/authentication.res';
import { getAccessTokenCacheKey, parseJwtTtl } from '@/core/utils/jwt.util';
import { CacheService } from '@/libs/redis/cache.service';
import { AccessTokenPayload } from '@/modules/auth/constant/token.type';
import { DeviceService } from '@/modules/devices/device.service';
import { SessionRevokeReason } from '@/modules/auth/constant/session-revoke.constant';
import { Device, DeviceDocument } from '@/modules/devices/schemas/device.schema';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { Request } from 'express';
import * as jwt from 'jsonwebtoken';
import { Types } from 'mongoose';

@Injectable()
export class JwtAccessGuard implements CanActivate {
  constructor(
    private readonly cacheService: CacheService,
    private readonly configService: ConfigService,
    @InjectModel(Device.name) private readonly sessionModel: Model<DeviceDocument>,
    private readonly deviceService: DeviceService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, [context.getHandler(), context.getClass()]);
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest<Request>();
    const token = this.extractBearerToken(request);
    if (!token) this.throwAuthError(AUTH_ERROR_CODE.UNAUTHORIZED);

    const decoded = jwt.decode(token) as AccessTokenPayload | null;
    const sessionId = decoded?.sessionId;
    const deviceId = decoded?.deviceId;

    if (!sessionId || !deviceId || !Types.ObjectId.isValid(sessionId) || !Types.ObjectId.isValid(deviceId)) {
      this.throwAuthError(AUTH_ERROR_CODE.TOKEN_INVALID);
    }

    const session = await this.sessionModel.findOne({
      _id: new Types.ObjectId(sessionId),
      authDeviceId: new Types.ObjectId(deviceId),
    });
    this.assertUsableSession(session);

    const publicKey = await this.getPublicKey(session);
    const payload = this.verifyToken(token, publicKey);

    if (
      !payload.userId ||
      !payload.sessionId ||
      !payload.deviceId ||
      payload.sessionId !== session._id.toString() ||
      payload.deviceId !== session.authDeviceId?.toString() ||
      payload.userId !== session.userId?.toString()
    ) {
      this.throwAuthError(AUTH_ERROR_CODE.TOKEN_INVALID);
    }

    const device = await this.deviceService.findOneById(payload.deviceId);
    if (!device) this.throwAuthError(AUTH_ERROR_CODE.SESSION_REVOKED);

    (request as any).user = {
      userId: payload.userId,
      sessionId: payload.sessionId,
    };
    (request as any).device = device;

    return true;
  }

  private assertUsableSession(session: DeviceDocument | null | undefined): asserts session is DeviceDocument {
    if (!session) this.throwAuthError(AUTH_ERROR_CODE.SESSION_REVOKED);
    if (session.revokedAt || session.revokeReason === SessionRevokeReason.SIGNED_IN_ON_ANOTHER_DEVICE) {
      const code =
        session.revokeReason === SessionRevokeReason.SIGNED_IN_ON_ANOTHER_DEVICE
          ? AUTH_ERROR_CODE.SIGNED_IN_ON_ANOTHER_DEVICE
          : AUTH_ERROR_CODE.SESSION_REVOKED;
      this.throwAuthError(code);
    }

    if (!session.publicKey || !session.userId || !session.authDeviceId) {
      this.throwAuthError(AUTH_ERROR_CODE.SESSION_REVOKED);
    }
  }

  private verifyToken(token: string, publicKey: string): AccessTokenPayload {
    try {
      return jwt.verify(token, publicKey) as AccessTokenPayload;
    } catch (error) {
      if (error instanceof jwt.TokenExpiredError) {
        this.throwAuthError(AUTH_ERROR_CODE.TOKEN_EXPIRED);
      }

      this.throwAuthError(AUTH_ERROR_CODE.TOKEN_INVALID);
    }
  }

  private extractBearerToken(request: Request): string | null {
    const authorization = request.headers.authorization;
    if (!authorization) return null;

    const [type, token] = authorization.split(' ');

    return type === 'Bearer' && token ? token : null;
  }

  private async getPublicKey(session: DeviceDocument): Promise<string> {
    const sessionId = session._id.toString();
    const cacheKey = getAccessTokenCacheKey(sessionId);
    const cached = await this.cacheService.get<string>(cacheKey);
    if (cached) return cached;

    if (!session.publicKey) {
      this.throwAuthError(AUTH_ERROR_CODE.SESSION_REVOKED);
    }

    await this.cacheService.set(
      cacheKey,
      session.publicKey,
      parseJwtTtl(this.configService.get<string>('AUTH_ACCESS_TOKEN_EXPIRES_IN'), '15m'),
    );

    return session.publicKey;
  }

  private throwAuthError(code: string): never {
    throw new UnauthorizedException({
      errorCode: code,
      message: AUTH_ERROR_RES[code] ?? AUTH_ERROR_RES[AUTH_ERROR_CODE.UNAUTHORIZED],
    });
  }
}
