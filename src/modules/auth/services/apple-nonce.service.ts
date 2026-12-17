import { AUTH_ERROR_CODE } from '@/core/constants/exception/error-code/authentication.code';
import { AUTH_ERROR_RES } from '@/core/constants/exception/error-response/authentication.res';
import { CacheService } from '@/libs/redis/cache.service';
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';

const APPLE_NONCE_TTL_MS = 5 * 60 * 1000;
const APPLE_NONCE_LOCK_TTL_SECONDS = 10;
const APPLE_NONCE_PREFIX = 'auth:apple:nonce:';
const APPLE_NONCE_LOCK_PREFIX = 'auth:apple:nonce-lock:';

@Injectable()
export class AppleNonceService {
  constructor(private readonly cacheService: CacheService) {}

  async issue(sessionId: string): Promise<{
    nonce: string;
    expiresInSeconds: number;
  }> {
    const rawNonce = randomBytes(32).toString('base64url');
    const nonceHash = this.sha256(rawNonce);

    await this.cacheService.set(this.cacheKey(sessionId), nonceHash, APPLE_NONCE_TTL_MS);

    return {
      nonce: rawNonce,
      expiresInSeconds: APPLE_NONCE_TTL_MS / 1000,
    };
  }

  /**
   * Consumes the server-issued nonce once and returns its SHA-256 hash.
   * A short Redis lock prevents concurrent replay attempts from reading the
   * challenge before it is deleted.
   */
  async consume(sessionId: string, rawNonce: string): Promise<string> {
    const lockKey = `${APPLE_NONCE_LOCK_PREFIX}${sessionId}`;
    const locked = await this.cacheService.setNX(lockKey, '1', APPLE_NONCE_LOCK_TTL_SECONDS);

    if (!locked) {
      this.throwInvalidNonce();
    }

    try {
      const key = this.cacheKey(sessionId);
      const expectedHash = await this.cacheService.get<string>(key);

      // Delete before comparing so even a failed attempt consumes the challenge.
      await this.cacheService.del(key);

      const actualHash = this.sha256(rawNonce);
      if (!expectedHash || !this.safeEqual(expectedHash, actualHash)) {
        this.throwInvalidNonce();
      }

      return expectedHash;
    } finally {
      await this.cacheService.del(lockKey);
    }
  }

  private cacheKey(sessionId: string): string {
    return `${APPLE_NONCE_PREFIX}${sessionId}`;
  }

  private sha256(value: string): string {
    return createHash('sha256').update(value, 'utf8').digest('hex');
  }

  private safeEqual(left: string, right: string): boolean {
    const leftBuffer = Buffer.from(left, 'utf8');
    const rightBuffer = Buffer.from(right, 'utf8');

    return leftBuffer.length === rightBuffer.length && timingSafeEqual(leftBuffer, rightBuffer);
  }

  private throwInvalidNonce(): never {
    throw new UnauthorizedException({
      errorCode: AUTH_ERROR_CODE.APPLE_NONCE_INVALID,
      message: AUTH_ERROR_RES[AUTH_ERROR_CODE.APPLE_NONCE_INVALID],
    });
  }
}
