import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { DEFAULT_REDIS_PREFIX, validateRedisPrefix } from '@/libs/redis/utils/redis-key.util';

/**
 * Shared BullMQ root module.
 * Import this once in AppModule to configure the Redis connection globally.
 * Feature modules only need BullModule.registerQueue({ name: '...' }).
 */
@Module({
  imports: [
    BullModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: (configService: ConfigService) => ({
        prefix: `bull:${validateRedisPrefix(configService.get<string>('redis.prefix') || DEFAULT_REDIS_PREFIX)}`,
        connection: {
          host: configService.get<string>('redis.host'),
          port: configService.get<number>('redis.port'),
          password: configService.get<string>('redis.password'),
        },
      }),
      inject: [ConfigService],
    }),
  ],
  exports: [BullModule],
})
export class QueueModule {}
