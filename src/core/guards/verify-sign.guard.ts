import { IS_PUBLIC } from '@/core/constants/app.constant';
import { AUTH_ERROR_CODE } from '@/core/constants/exception/error-code/authentication.code';
import { CacheService } from '@/libs/redis/cache.service';
import { CanActivate, ExecutionContext, ForbiddenException, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { createHmac, timingSafeEqual } from 'crypto';
import { Request } from 'express';
import { AUTH_ERROR_RES } from '../constants/exception/error-response/authentication.res';

const TIMESTAMP_TOLERANCE = 300; // 5 minutes in seconds
const NONCE_TTL_SECONDS = TIMESTAMP_TOLERANCE;
const NONCE_PREFIX = 'nonce';

@Injectable()
export class VerifySignGuard implements CanActivate {
  private readonly logger = new Logger(VerifySignGuard.name);

  constructor(
    private readonly cacheService: CacheService,
    private readonly configService: ConfigService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, [context.getHandler(), context.getClass()]);

    if (isPublic) {
      return true;
    }

    const request: Request = context.switchToHttp().getRequest();
    const secret = this.configService.get<string>('SECRET_KEY_SIGN_REQUEST');
    if (!secret) {
      this.logger.error('SECRET_KEY_SIGN_REQUEST is not configured');
      throw new ForbiddenException({
        error: AUTH_ERROR_CODE.SIGN_INVALID,
        message: AUTH_ERROR_RES[AUTH_ERROR_CODE.SIGN_INVALID],
      });
    }

    const { nonce, timestamp: timestampStr, sign } = request.query;

    if (!nonce || !timestampStr || !sign) {
      throw new ForbiddenException({
        error: AUTH_ERROR_CODE.SIGN_INVALID,
        message: AUTH_ERROR_RES[AUTH_ERROR_CODE.SIGN_INVALID],
      });
    }

    const nonceValue = String(nonce);
    const timestamp = Number(timestampStr);

    // 1. Check timestamp
    this.validateTimestamp(timestamp);

    // 2. Check signature (HMAC-SHA256) - use query params + body
    const path = (request.originalUrl || request.url || '').split('?')[0] || request.path;
    this.validateSignature(path, nonceValue, String(timestampStr), String(sign), secret, request.query, request);

    await this.validateNonce(nonceValue);

    return true;
  }

  private async validateNonce(nonce: string): Promise<void> {
    const created = await this.cacheService.setNX(`${NONCE_PREFIX}:${nonce}`, '1', NONCE_TTL_SECONDS);

    if (!created) {
      this.logger.error(
        `Replay attack detected: nonce ${nonce} has already been used within the last ${NONCE_TTL_SECONDS} seconds`,
      );
      throw new ForbiddenException({
        error: AUTH_ERROR_CODE.SIGN_INVALID,
        message: AUTH_ERROR_RES[AUTH_ERROR_CODE.SIGN_INVALID],
      });
    }
  }

  private validateTimestamp(timestamp: number): void {
    if (!Number.isFinite(timestamp) || timestamp <= 0) {
      throw new ForbiddenException({
        error: AUTH_ERROR_CODE.SIGN_INVALID,
        message: AUTH_ERROR_RES[AUTH_ERROR_CODE.SIGN_INVALID],
      });
    }

    const nowSec = Math.floor(Date.now() / 1000);
    if (Math.abs(nowSec - timestamp) > TIMESTAMP_TOLERANCE) {
      throw new ForbiddenException({
        error: AUTH_ERROR_CODE.SIGN_INVALID,
        message: AUTH_ERROR_RES[AUTH_ERROR_CODE.SIGN_INVALID],
      });
    }
  }

  private validateSignature(
    path: string,
    nonce: string,
    timestamp: string,
    sign: string,
    secret: string,
    queryParams: any,
    request: Request,
  ): void {
    if (!path) {
      throw new ForbiddenException({
        error: AUTH_ERROR_CODE.SIGN_INVALID,
        message: AUTH_ERROR_RES[AUTH_ERROR_CODE.SIGN_INVALID],
      });
    }

    const additionalParams: Record<string, any> = {};
    for (const [key, value] of Object.entries(queryParams)) {
      if (key !== 'nonce' && key !== 'timestamp' && key !== 'sign') {
        additionalParams[key] = String(value);
      }
    }

    const allParams = {
      nonce,
      timestamp,
      ...additionalParams,
    };

    const paramsString = this.sortAndStringifyParams(allParams);

    const signBuffer = Buffer.from(sign, 'hex');
    const signingStringPrefix = `${secret}${path}${paramsString}`;
    const bodyCandidates = this.getBodySigningCandidates(path, request);
    const isValidSignature = bodyCandidates.some((body) => {
      const expectedSign = createHmac('sha256', secret).update(`${signingStringPrefix}${body}${secret}`).digest('hex');
      const expectedBuffer = Buffer.from(expectedSign, 'hex');

      return expectedBuffer.length === signBuffer.length && timingSafeEqual(expectedBuffer, signBuffer);
    });

    if (!isValidSignature) {
      throw new ForbiddenException({
        error: AUTH_ERROR_CODE.SIGN_INVALID,
        message: AUTH_ERROR_RES[AUTH_ERROR_CODE.SIGN_INVALID],
      });
    }
  }

  private getBodySigningCandidates(path: string, request: Request): string[] {
    const contentType = String(request.headers['content-type'] || '');
    const isMultipart = contentType.includes('multipart/form-data');
    const hasBody = request.body && (typeof request.body !== 'object' || Object.keys(request.body).length > 0);

    if (isMultipart || !hasBody) {
      return [''];
    }

    return [typeof request.body === 'string' ? request.body : JSON.stringify(request.body)];
  }

  private isAvailabilityBody(body: unknown): body is { recipeId: unknown; date: unknown } {
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return false;
    }

    const keys = Object.keys(body).sort();

    return keys.length === 2 && keys[0] === 'date' && keys[1] === 'recipeId';
  }

  private sortAndStringifyParams(params: Record<string, any>): string {
    const sortedKeys = Object.keys(params).sort();

    return sortedKeys.map((key) => `${key}${params[key]}`).join('');
  }
}
