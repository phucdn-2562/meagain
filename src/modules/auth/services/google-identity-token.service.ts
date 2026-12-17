import { AUTH_ERROR_CODE } from '@/core/constants/exception/error-code/authentication.code';
import { AUTH_ERROR_RES } from '@/core/constants/exception/error-response/authentication.res';
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { OAuth2Client } from 'google-auth-library';

export type VerifiedGoogleIdentity = {
  subject: string;
  email?: string;
  emailVerified: boolean;
  displayName?: string;
  avatarUrl?: string;
};

@Injectable()
export class GoogleIdentityTokenService {
  private readonly client = new OAuth2Client();

  constructor(private readonly configService: ConfigService) {}

  async verify(idToken: string): Promise<VerifiedGoogleIdentity> {
    const audience = this.clientIds;

    try {
      const ticket = await this.client.verifyIdToken({
        idToken,
        audience,
      });

      const payload = ticket.getPayload();
      if (!payload?.sub) {
        this.throwInvalidToken();
      }

      const emailVerified = payload.email_verified === true;
      const email = emailVerified && payload.email ? payload.email.trim().toLowerCase() : undefined;

      return {
        subject: payload.sub,
        email,
        emailVerified,
        displayName: payload.name || undefined,
        avatarUrl: payload.picture || undefined,
      };
    } catch {
      this.throwInvalidToken();
    }
  }

  private get clientIds(): [string, ...string[]] {
    const configured = this.configService.get<string[]>('google.clientIds') ?? [];
    if (configured.length === 0) {
      throw new UnauthorizedException({
        errorCode: AUTH_ERROR_CODE.GOOGLE_CONFIG_INVALID,
        message: AUTH_ERROR_RES[AUTH_ERROR_CODE.GOOGLE_CONFIG_INVALID],
      });
    }

    return configured as [string, ...string[]];
  }

  private throwInvalidToken(): never {
    throw new UnauthorizedException({
      errorCode: AUTH_ERROR_CODE.GOOGLE_TOKEN_INVALID,
      message: AUTH_ERROR_RES[AUTH_ERROR_CODE.GOOGLE_TOKEN_INVALID],
    });
  }
}
