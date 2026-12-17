import { AUTH_ERROR_CODE } from '@/core/constants/exception/error-code/authentication.code';
import { AUTH_ERROR_RES } from '@/core/constants/exception/error-response/authentication.res';
import { HttpService } from '@nestjs/axios';
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as jwt from 'jsonwebtoken';
import { createPublicKey } from 'node:crypto';
import { firstValueFrom } from 'rxjs';

const DEFAULT_APPLE_ISSUER = 'https://appleid.apple.com';
const DEFAULT_APPLE_JWKS_URL = 'https://appleid.apple.com/auth/keys';
const JWKS_CACHE_TTL_MS = 6 * 60 * 60 * 1000;

type AppleJwk = {
  kty: string;
  kid: string;
  use?: string;
  alg?: string;
  n: string;
  e: string;
};

type AppleJwksResponse = {
  keys: AppleJwk[];
};

type DecodedAppleToken = {
  header: jwt.JwtHeader;
  payload: jwt.JwtPayload;
};

export type VerifiedAppleIdentity = {
  subject: string;
  email?: string;
  emailVerified: boolean;
  isPrivateEmail: boolean;
};

@Injectable()
export class AppleIdentityTokenService {
  private cachedKeys: AppleJwk[] = [];
  private keysExpireAt = 0;

  constructor(
    private readonly httpService: HttpService,
    private readonly configService: ConfigService,
  ) {}

  async verify(identityToken: string, expectedNonceHash: string): Promise<VerifiedAppleIdentity> {
    const decoded = jwt.decode(identityToken, {
      complete: true,
    }) as DecodedAppleToken | null;
    const header = decoded?.header;

    if (!header?.kid || header.alg !== 'RS256') {
      this.throwInvalidToken();
    }

    const jwk = await this.getSigningKey(header.kid);
    const publicKey = createPublicKey({
      key: jwk as any,
      format: 'jwk',
    });

    let payload: jwt.JwtPayload;
    try {
      payload = jwt.verify(identityToken, publicKey, {
        algorithms: ['RS256'],
        issuer: this.issuer,
        audience: this.clientIds,
        clockTolerance: 5,
        // Apple credentials are submitted immediately after authorization.
        maxAge: '10m',
      }) as jwt.JwtPayload;
    } catch {
      this.throwInvalidToken();
    }

    if (
      typeof payload.sub !== 'string' ||
      !payload.sub ||
      typeof payload.nonce !== 'string' ||
      !this.safeStringEqual(payload.nonce, expectedNonceHash)
    ) {
      this.throwInvalidToken();
    }

    const emailVerified = this.toBoolean(payload.email_verified);
    const email = emailVerified && typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : undefined;

    return {
      subject: payload.sub,
      email,
      emailVerified,
      isPrivateEmail: this.toBoolean(payload.is_private_email),
    };
  }

  private async getSigningKey(kid: string): Promise<AppleJwk> {
    let keys = await this.getKeys(false);
    let key = keys.find((item) => item.kid === kid);

    // Apple rotates keys. Force-refresh once when the token kid is unknown.
    if (!key) {
      keys = await this.getKeys(true);
      key = keys.find((item) => item.kid === kid);
    }

    if (!key) this.throwInvalidToken();

    return key;
  }

  private async getKeys(forceRefresh: boolean): Promise<AppleJwk[]> {
    if (!forceRefresh && this.cachedKeys.length > 0 && Date.now() < this.keysExpireAt) {
      return this.cachedKeys;
    }

    try {
      const response = await firstValueFrom(
        this.httpService.get<AppleJwksResponse>(this.jwksUrl, {
          timeout: 5000,
        }),
      );
      this.cachedKeys = response.data.keys ?? [];
      this.keysExpireAt = Date.now() + JWKS_CACHE_TTL_MS;

      return this.cachedKeys;
    } catch {
      this.throwInvalidToken();
    }
  }

  private get clientIds(): [string, ...string[]] {
    const configured = this.configService.get<string[]>('apple.clientIds') ?? [];
    if (configured.length === 0) {
      throw new UnauthorizedException({
        errorCode: AUTH_ERROR_CODE.APPLE_CONFIG_INVALID,
        message: AUTH_ERROR_RES[AUTH_ERROR_CODE.APPLE_CONFIG_INVALID],
      });
    }

    return configured as [string, ...string[]];
  }

  private get issuer(): string {
    return this.configService.get<string>('apple.issuer') || DEFAULT_APPLE_ISSUER;
  }

  private get jwksUrl(): string {
    return this.configService.get<string>('apple.jwksUrl') || DEFAULT_APPLE_JWKS_URL;
  }

  private toBoolean(value: unknown): boolean {
    return value === true || value === 'true';
  }

  private safeStringEqual(left: string, right: string): boolean {
    // Both values are fixed-length SHA-256 hex strings in the expected flow.
    return left.length === right.length && left === right;
  }

  private throwInvalidToken(): never {
    throw new UnauthorizedException({
      errorCode: AUTH_ERROR_CODE.APPLE_TOKEN_INVALID,
      message: AUTH_ERROR_RES[AUTH_ERROR_CODE.APPLE_TOKEN_INVALID],
    });
  }
}
