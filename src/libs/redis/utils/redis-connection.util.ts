import { ConfigService } from '@nestjs/config';
import IORedis from 'ioredis';
import { RedisConfig } from '../config/redis-config.type';

export function createRedisConnection(configService: ConfigService): IORedis {
  const redisConfig = configService.get<RedisConfig>('redis');
  if (!redisConfig) {
    throw new Error('Redis configuration not found');
  }

  return new IORedis({
    host: redisConfig.host,
    port: redisConfig.port,
    password: redisConfig.password,
    maxRetriesPerRequest: null,
    enableReadyCheck: false,
    ...(redisConfig.tlsEnabled && { tls: {} }),
  });
}
