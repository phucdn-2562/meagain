import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { Inject, Injectable, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Cache } from 'cache-manager';
import IORedis from 'ioredis';
import { createRedisConnection } from './utils/redis-connection.util';
import { DEFAULT_REDIS_PREFIX, redisKey, validateRedisPrefix } from './utils/redis-key.util';

@Injectable()
export class CacheService implements OnModuleDestroy {
  private readonly prefix: string;
  private redisPubSubClient: IORedis | null = null;
  private readonly redisSubscribers = new Set<IORedis>();

  constructor(
    @Inject(CACHE_MANAGER) private readonly cacheManager: Cache,
    private readonly configService: ConfigService,
  ) {
    this.prefix = validateRedisPrefix(this.configService.get<string>('redis.prefix') || DEFAULT_REDIS_PREFIX);
  }

  private redisKey(key: string): string {
    return redisKey(key, this.prefix);
  }

  /**
   * Get value from cache by key
   * @param key Cache key
   * @returns Cached value or undefined
   */
  async get<T = any>(key: string): Promise<T | undefined> {
    return await this.cacheManager.get<T>(this.redisKey(key));
  }

  /**
   * Set value in cache
   * @param key Cache key
   * @param value Value to cache
   * @param ttl Time to live in milliseconds (optional)
   */
  async set<T = any>(key: string, value: T, ttl?: number): Promise<void> {
    await this.cacheManager.set(this.redisKey(key), value, ttl);
  }

  /**
   * Delete value from cache by key
   * @param key Cache key
   */
  async del(key: string): Promise<void> {
    await this.cacheManager.del(this.redisKey(key));
  }

  /**
   * Reset this application cache only (never clear other projects)
   */
  async reset(): Promise<void> {
    // CacheManager.clear() may flush unrelated applications on shared Redis.
    // Delete only this application's keys, including the default Keyv namespace.
    const client = this.getOrCreateRedisPubSubClient();
    for (const pattern of [`${this.prefix}:*`, `keyv:${this.prefix}:*`]) {
      let cursor = '0';
      do {
        const [nextCursor, keys] = await client.scan(cursor, 'MATCH', pattern, 'COUNT', 100);
        cursor = nextCursor;
        if (keys.length > 0) await client.unlink(...keys);
      } while (cursor !== '0');
    }
  }

  /**
   * Get multiple values from cache
   * @param keys Array of cache keys
   * @returns Array of cached values (undefined for missing keys)
   */
  async mget<T = any>(keys: string[]): Promise<(T | undefined)[]> {
    return await Promise.all(keys.map((key) => this.get<T>(key)));
  }

  /**
   * Set multiple values in cache
   * @param entries Array of [key, value, ttl?] tuples
   */
  async mset<T = any>(entries: Array<[string, T, number?]>): Promise<void> {
    await Promise.all(entries.map(([key, value, ttl]) => this.set(key, value, ttl)));
  }

  /**
   * Delete multiple keys from cache
   * @param keys Array of cache keys to delete
   */
  async mdel(keys: string[]): Promise<void> {
    await Promise.all(keys.map((key) => this.del(key)));
  }

  /**
   * Check if key exists in cache
   * @param key Cache key
   * @returns True if key exists
   */
  async has(key: string): Promise<boolean> {
    const value = await this.get(key);

    return value !== undefined;
  }

  /**
   * Get value or compute and cache it
   * @param key Cache key
   * @param factory Function to compute value if not cached
   * @param ttl Time to live in milliseconds (optional)
   * @returns Cached or computed value
   */
  async getOrSet<T = any>(key: string, factory: () => Promise<T> | T, ttl?: number): Promise<T> {
    const cached = await this.get<T>(key);
    if (cached !== undefined) {
      return cached;
    }

    const value = await factory();
    await this.set(key, value, ttl);

    return value;
  }

  /**
   * Wrap a function with caching
   * @param key Cache key or key generator function
   * @param fn Function to wrap
   * @param ttl Time to live in milliseconds (optional)
   * @returns Wrapped function with caching
   */
  wrap<T extends (...args: any[]) => Promise<any>>(
    key: string | ((...args: Parameters<T>) => string),
    fn: T,
    ttl?: number,
  ): T {
    return (async (...args: Parameters<T>) => {
      const cacheKey = typeof key === 'function' ? key(...args) : key;

      return await this.getOrSet(cacheKey, () => fn(...args), ttl);
    }) as T;
  }

  /**
   * Increment a numeric value in cache (atomic operation using Redis INCR)
   * @param key Cache key
   * @returns New value after increment
   */
  async increment(key: string): Promise<number> {
    const store: any = await (this.cacheManager as any).store;
    if (store?.client?.incr) {
      const result = await store.client.incr(this.redisKey(key));

      return typeof result === 'number' ? result : Number(result);
    }

    const current = (await this.get<number>(key)) || 0;
    const newValue = current + 1;
    await this.set(key, newValue);

    return newValue;
  }

  /**
   * Atomic fixed-window counter increment. The TTL is set only when the
   * counter is created, preserving the original window for later increments.
   */
  async incrementWithInitialTtl(key: string, ttlSeconds: number): Promise<number> {
    const store: any = await (this.cacheManager as any).store;
    const client = store?.client;

    if (client?.eval) {
      const script = `
        local current = redis.call('INCR', KEYS[1])
        if current == 1 then
          redis.call('EXPIRE', KEYS[1], ARGV[1])
        end
        return current
      `;
      let result: number | string;

      try {
        result = await client.eval(script, 1, this.redisKey(key), String(ttlSeconds));
      } catch {
        result = await client.eval(script, {
          keys: [this.redisKey(key)],
          arguments: [String(ttlSeconds)],
        });
      }

      return typeof result === 'number' ? result : Number(result);
    }

    const next = await this.increment(key);
    if (next === 1) {
      await this.expire(key, ttlSeconds);
    }

    return next;
  }

  /** Atomic DECR, clamps at 0 to prevent negative counters. */
  async decrement(key: string): Promise<number> {
    const store: any = await (this.cacheManager as any).store;
    if (store?.client?.decr) {
      const rawNext = await store.client.decr(this.redisKey(key));
      const next = typeof rawNext === 'number' ? rawNext : Number(rawNext);
      if (next < 0) {
        await store.client.set(this.redisKey(key), 0, 'KEEPTTL');

        return 0;
      }

      return next;
    }

    const current = (await this.get<number>(key)) || 0;
    const newValue = Math.max(0, current - 1);
    await this.set(key, newValue);

    return newValue;
  }

  /**
   * Get remaining TTL for a key in seconds. Returns undefined when the key is
   * missing, has no expiration, or the cache store cannot report TTL.
   */
  async getTtlSeconds(key: string): Promise<number | undefined> {
    const cacheManager = this.cacheManager as any;
    const redisClients = [cacheManager.stores?.[0]?.store?.client, cacheManager.store?.client];

    for (const client of redisClients) {
      if (!client?.ttl) {
        continue;
      }

      const rawTtl = await client.ttl(this.redisKey(key));
      const ttl = typeof rawTtl === 'number' ? rawTtl : Number(rawTtl);

      if (Number.isFinite(ttl) && ttl > 0) {
        return ttl;
      }
    }

    if (!cacheManager.ttl) {
      return undefined;
    }

    const rawExpiresAt = await cacheManager.ttl(this.redisKey(key));
    const expiresAtMs = typeof rawExpiresAt === 'number' ? rawExpiresAt : Number(rawExpiresAt);

    if (!Number.isFinite(expiresAtMs) || expiresAtMs <= Date.now()) {
      return undefined;
    }

    return Math.ceil((expiresAtMs - Date.now()) / 1000);
  }

  /**
   * SET key value NX EX ttlSeconds — atomic "create with TTL only if absent".
   * Returns true if the key was created, false if it already existed.
   */
  async setNX(key: string, value: string, ttlSeconds: number): Promise<boolean> {
    if (!Number.isSafeInteger(ttlSeconds) || ttlSeconds <= 0) {
      throw new RangeError('setNX ttlSeconds must be a positive integer');
    }

    // Keyv/CacheManager does not expose a reliable native Redis client.
    // Always use ioredis directly: SET key value EX seconds NX is atomic.
    // Redis failures must propagate; never fall back to a racy GET -> SET.
    const result = await this.getOrCreateRedisPubSubClient().set(this.redisKey(key), value, 'EX', ttlSeconds, 'NX');

    return result === 'OK';
  }

  /**
   * Set expiration time for a key (TTL in seconds)
   * @param key Cache key
   * @param ttl Time to live in seconds
   */
  async expire(key: string, ttl: number): Promise<void> {
    const store: any = await (this.cacheManager as any).store;
    if (store?.client?.expire) {
      // Use native Redis EXPIRE command
      await store.client.expire(this.redisKey(key), ttl);
    } else {
      // Fallback: re-set value with new TTL
      const value = await this.get(key);
      if (value !== undefined) {
        await this.set(key, value, ttl * 1000); // Convert seconds to milliseconds
      }
    }
  }

  /** Execute a Redis Lua script atomically. Never fall back to a non-atomic GET/DEL. */
  async eval<T = number>(script: string, keys: string[], args: string[]): Promise<T> {
    const cacheClient = this.getCacheRedisClient();
    const client = cacheClient?.eval ? cacheClient : this.getOrCreateRedisPubSubClient();
    // ioredis uses positional arguments; a node-redis client uses an options object.
    if (client instanceof IORedis) {
      return (await client.eval(script, keys.length, ...keys.map((key) => this.redisKey(key)), ...args)) as T;
    }

    return (await client.eval(script, { keys: keys.map((key) => this.redisKey(key)), arguments: args })) as T;
  }

  private getCacheRedisClient(): any {
    const store: any = (this.cacheManager as any).store;

    return store?.client ?? null;
  }

  private getOrCreateRedisPubSubClient(): IORedis {
    if (!this.redisPubSubClient) {
      this.redisPubSubClient = createRedisConnection(this.configService);
    }

    return this.redisPubSubClient;
  }

  /**
   * Publish a message to a Redis channel.
   * @param channel Channel name
   * @param message Message string
   */
  async publish(channel: string, message: string): Promise<void> {
    const cacheRedisClient = this.getCacheRedisClient();
    const client = cacheRedisClient?.publish ? cacheRedisClient : this.getOrCreateRedisPubSubClient();
    await client.publish(this.redisKey(channel), message);
  }

  /**
   * Subscribe to a Redis channel.
   * IMPORTANT: ioredis requires a dedicated connection for subscribe mode.
   * This creates a duplicate client internally — caller must handle cleanup.
   * @param channel Channel name
   * @param handler Message handler
   * @returns Unsubscribe function
   */
  async subscribe(channel: string, handler: (message: string) => void): Promise<() => Promise<void>> {
    const cacheRedisClient = this.getCacheRedisClient();
    const client = cacheRedisClient?.duplicate ? cacheRedisClient : this.getOrCreateRedisPubSubClient();

    // duplicate() tạo connection mới cùng config, không ảnh hưởng client gốc
    const subscriber = client.duplicate();
    const onMessage = (_ch: string, msg: string) => handler(msg);
    await subscriber.subscribe(this.redisKey(channel));
    subscriber.on('message', onMessage);
    this.redisSubscribers.add(subscriber);

    return async () => {
      subscriber.off('message', onMessage);
      await subscriber.unsubscribe(this.redisKey(channel));
      await subscriber.quit();
      this.redisSubscribers.delete(subscriber);
    };
  }

  async onModuleDestroy(): Promise<void> {
    await Promise.allSettled(
      Array.from(this.redisSubscribers).map(async (subscriber) => {
        await subscriber.quit();
      }),
    );
    this.redisSubscribers.clear();

    if (this.redisPubSubClient) {
      await this.redisPubSubClient.quit();
      this.redisPubSubClient = null;
    }
  }
}
