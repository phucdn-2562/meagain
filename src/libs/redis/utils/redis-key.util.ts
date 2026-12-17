/** Namespace cache keys and channels consistently on a shared Redis server. */
export const DEFAULT_REDIS_PREFIX = 'teleprompter';

export function validateRedisPrefix(prefix: string): string {
  if (!/^[a-zA-Z0-9_-]+$/.test(prefix)) {
    throw new Error('REDIS_PREFIX must contain only letters, numbers, underscores, or hyphens.');
  }

  return prefix;
}

export function redisKey(key: string, prefix: string): string {
  return key.startsWith(`${prefix}:`) ? key : `${prefix}:${key}`;
}
