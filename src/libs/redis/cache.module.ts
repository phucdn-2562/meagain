import { Global, Module } from '@nestjs/common';
import { CacheService } from './cache.service';

/**
 * Cache Module - provides global CacheService that wraps NestJS CacheManager
 * Used for Redis caching with ioredis backend
 */
@Global()
@Module({
  providers: [CacheService],
  exports: [CacheService],
})
export class RedisModule {}
