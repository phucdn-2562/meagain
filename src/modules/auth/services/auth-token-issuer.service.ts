import { generateKeyPair, getAccessTokenCacheKey, getRefreshTokenCacheKey, parseJwtTtl } from '@/core/utils/jwt.util';
import { CacheService } from '@/libs/redis/cache.service';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as jwt from 'jsonwebtoken';

export type SessionCredentials = {
  publicKey: string;
  privateKey: string;
};

@Injectable()
export class AuthTokenIssuerService {
  constructor(
    private readonly cacheService: CacheService,
    private readonly configService: ConfigService,
  ) {}

  generateCredentials(): SessionCredentials {
    return generateKeyPair();
  }

  async replaceCachedSecrets(sessionId: string, credentials: SessionCredentials): Promise<void> {
    await this.invalidateCachedSecrets(sessionId);
    await Promise.all([
      this.cacheService.set(getAccessTokenCacheKey(sessionId), credentials.publicKey, this.accessTokenTtl),
      this.cacheService.set(getRefreshTokenCacheKey(sessionId), credentials.privateKey, this.refreshTokenTtl),
    ]);
  }

  async invalidateCachedSecrets(sessionId: string): Promise<void> {
    await Promise.all([
      this.cacheService.del(getAccessTokenCacheKey(sessionId)),
      this.cacheService.del(getRefreshTokenCacheKey(sessionId)),
    ]);
  }

  issueTokens(params: { userId: string; sessionId: string; deviceId: string; credentials: SessionCredentials }): {
    accessToken: string;
    refreshToken: string;
  } {
    const { userId, sessionId, deviceId, credentials } = params;

    return {
      accessToken: jwt.sign({ userId, sessionId, deviceId }, credentials.publicKey, {
        expiresIn: this.accessTokenExpiresIn,
      }),
      refreshToken: jwt.sign({ sessionId }, credentials.privateKey, { expiresIn: this.refreshTokenExpiresIn }),
    };
  }

  private get accessTokenExpiresIn(): jwt.SignOptions['expiresIn'] {
    return (this.configService.get<string>('AUTH_ACCESS_TOKEN_EXPIRES_IN') || '15m') as jwt.SignOptions['expiresIn'];
  }

  private get refreshTokenExpiresIn(): jwt.SignOptions['expiresIn'] {
    return (this.configService.get<string>('AUTH_REFRESH_TOKEN_EXPIRES_IN') || '1d') as jwt.SignOptions['expiresIn'];
  }

  private get accessTokenTtl(): number {
    return parseJwtTtl(String(this.accessTokenExpiresIn), '15m');
  }

  private get refreshTokenTtl(): number {
    return parseJwtTtl(String(this.refreshTokenExpiresIn), '1d');
  }
}
