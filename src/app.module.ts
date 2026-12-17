import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_GUARD, APP_FILTER, APP_INTERCEPTOR } from '@nestjs/core';
import { MessagesModule } from './messages/messages.module';
import { ApiExceptionFilter } from './messages/api-exception.filter';
import { ResponseInterceptor } from './core/interceptors/response/response.interceptor';
import { MongooseModule } from '@nestjs/mongoose';
import { CacheModule } from '@nestjs/cache-manager';
import { createKeyv } from '@keyv/redis';
import configuration from './config/configuration';
import { JwtAccessGuard } from './core/guards/jwt-access.guard';
import { QueueModule } from './libs/queue/queue.module';
import { RedisModule } from './libs/redis/cache.module';
import { DeviceModule } from './modules/devices/device.module';
import { UserModule } from './modules/users/user.module';
import { AuthModule } from './modules/auth/auth.module';
import { MailboxModule } from './modules/mailbox/mailbox.module';
import { MediaModule } from './modules/media/media.module';
import { ObservabilityModule } from './core/observability/observability.module';
import { HealthModule } from './core/health/health.module';
import { getEnvFilePath } from './core/helper';
@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, envFilePath: getEnvFilePath(), load: [configuration] }),
    MongooseModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        uri: config.getOrThrow<string>('database.mongoUri'),
        dbName: config.get<string>('database.databaseName'),
      }),
    }),
    MessagesModule,
    CacheModule.registerAsync({
      isGlobal: true,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const host = config.get<string>('redis.host', 'localhost');
        const port = config.get<number>('redis.port', 6379);
        const password = config.get<string>('redis.password');
        const redisUrl = `redis://${password ? `:${encodeURIComponent(password)}@` : ``}${host}:${port}`;

        return { stores: [createKeyv(redisUrl)], ttl: 300000 };
      },
    }),
    RedisModule,
    QueueModule,
    DeviceModule,
    UserModule,
    MailboxModule,
    MediaModule,
    AuthModule,
    ObservabilityModule,
    HealthModule,
  ],
  providers: [
    { provide: APP_GUARD, useExisting: JwtAccessGuard },
    { provide: APP_FILTER, useClass: ApiExceptionFilter },
    { provide: APP_INTERCEPTOR, useClass: ResponseInterceptor },
  ],
})
export class AppModule {}
