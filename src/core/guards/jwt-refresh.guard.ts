import { AUTH_ERROR_CODE } from '@/core/constants/exception/error-code/authentication.code';
import { AUTH_ERROR_RES } from '@/core/constants/exception/error-response/authentication.res';
import { getRefreshTokenCacheKey, parseJwtTtl } from '@/core/utils/jwt.util';
import { CacheService } from '@/libs/redis/cache.service';
import { RefreshTokenPayload } from '@/modules/auth/constant/token.type';
import { SessionRevokeReason } from '@/modules/auth/constant/session-revoke.constant';
import { Device, DeviceDocument } from '@/modules/devices/schemas/device.schema';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Request } from 'express';
import * as jwt from 'jsonwebtoken';
import { Types } from 'mongoose';

@Injectable()
export class JwtRefreshGuard implements CanActivate {
  constructor(
    private readonly cacheService: CacheService,
    private readonly configService: ConfigService,
    @InjectModel(Device.name) private readonly sessionModel: Model<DeviceDocument>,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>();
    const token = this.extractRefreshToken(request);
    if (!token) this.throwAuthError(AUTH_ERROR_CODE.UNAUTHORIZED);

    const decoded = jwt.decode(token) as RefreshTokenPayload | null;
    const sessionId = decoded?.sessionId;
    if (!sessionId || !Types.ObjectId.isValid(sessionId)) {
      this.throwAuthError(AUTH_ERROR_CODE.TOKEN_INVALID);
    }

    const session = await this.sessionModel.findOne({
      _id: new Types.ObjectId(sessionId),
    });
    this.assertUsableSession(session);

    const privateKey = await this.getPrivateKey(session);
    const payload = this.verifyToken(token, privateKey);
    if (!payload.sessionId || payload.sessionId !== session._id.toString()) {
      this.throwAuthError(AUTH_ERROR_CODE.TOKEN_INVALID);
    }

    (request as any).user = { sessionId: payload.sessionId };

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

    if (!session.privateKey) {
      this.throwAuthError(AUTH_ERROR_CODE.SESSION_REVOKED);
    }
  }

  private verifyToken(token: string, privateKey: string): RefreshTokenPayload {
    try {
      return jwt.verify(token, privateKey) as RefreshTokenPayload;
    } catch (error) {
      if (error instanceof jwt.TokenExpiredError) {
        this.throwAuthError(AUTH_ERROR_CODE.TOKEN_EXPIRED);
      }

      this.throwAuthError(AUTH_ERROR_CODE.TOKEN_INVALID);
    }
  }

  private extractRefreshToken(request: Request): string | null {
    const refreshToken = (request.body as { refreshToken?: unknown } | undefined)?.refreshToken;

    return typeof refreshToken === 'string' && refreshToken ? refreshToken : null;
  }

  private async getPrivateKey(session: DeviceDocument): Promise<string> {
    const sessionId = session._id.toString();
    const cacheKey = getRefreshTokenCacheKey(sessionId);
    const cached = await this.cacheService.get<string>(cacheKey);
    if (cached) return cached;

    if (!session.privateKey) {
      this.throwAuthError(AUTH_ERROR_CODE.SESSION_REVOKED);
    }

    await this.cacheService.set(
      cacheKey,
      session.privateKey,
      parseJwtTtl(this.configService.get<string>('AUTH_REFRESH_TOKEN_EXPIRES_IN'), '1d'),
    );

    return session.privateKey;
  }

  private throwAuthError(code: string): never {
    throw new UnauthorizedException({
      errorCode: code,
      message: AUTH_ERROR_RES[code] ?? AUTH_ERROR_RES[AUTH_ERROR_CODE.UNAUTHORIZED],
    });
  }
}
