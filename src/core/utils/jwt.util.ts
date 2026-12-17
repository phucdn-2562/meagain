import { randomBytes } from 'node:crypto';

export const ACCESS_TOKEN_CACHE_PREFIX = 'SECRET_KEY_ACCESS_TOKEN';
export const REFRESH_TOKEN_CACHE_PREFIX = 'SECRET_KEY_REFRESH_TOKEN';

export const generateKeyPair = (): {
  publicKey: string;
  privateKey: string;
} => ({
  publicKey: randomBytes(64).toString('hex'),
  privateKey: randomBytes(64).toString('hex'),
});

export const getAccessTokenCacheKey = (sessionId: string): string => `${ACCESS_TOKEN_CACHE_PREFIX}:${sessionId}`;

export const getRefreshTokenCacheKey = (sessionId: string): string => `${REFRESH_TOKEN_CACHE_PREFIX}:${sessionId}`;

export const parseJwtTtl = (value: string | undefined, defaultValue: string): number => {
  const raw = value || defaultValue;
  const match = /^(\d+)(ms|s|m|h|d)?$/.exec(raw.trim());

  if (!match) {
    return parseJwtTtl(defaultValue, '1h');
  }

  const amount = Number(match[1]);
  const unit = match[2] || 'ms';

  switch (unit) {
    case 'ms':
      return amount;
    case 's':
      return amount * 1000;
    case 'm':
      return amount * 60 * 1000;
    case 'h':
      return amount * 60 * 60 * 1000;
    case 'd':
      return amount * 24 * 60 * 60 * 1000;
    default:
      return amount;
  }
};
