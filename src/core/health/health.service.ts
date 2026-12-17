import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectConnection } from '@nestjs/mongoose';
import IORedis from 'ioredis';
import { Connection } from 'mongoose';

const TIMEOUT_MS = 1500;

@Injectable()
export class HealthService implements OnModuleDestroy {
  private redis?: IORedis;
  private running?: Promise<boolean>;

  constructor(
    @InjectConnection() private readonly mongo: Connection,
    private readonly config: ConfigService,
  ) {}

  // Coalesce concurrent probes, but perform real PING commands on every new check.
  check(): Promise<boolean> {
    if (this.running) return this.running;
    const probe = Promise.all([this.checkMongo(), this.checkRedis()])
      .then(([mongoOk, redisOk]) => mongoOk && redisOk)
      .catch(() => false);
    this.running = probe;
    void probe.finally(() => {
      if (this.running === probe) this.running = undefined;
    });

    return probe;
  }

  private async checkMongo(): Promise<boolean> {
    if (this.mongo.readyState !== 1 || !this.mongo.db) return false;

    return this.withTimeout(async () => {
      await this.mongo.db!.admin().command({ ping: 1 });
    });
  }

  private async checkRedis(): Promise<boolean> {
    return this.withTimeout(async () => {
      const client = this.redisClient();
      if (client.status === 'wait') await client.connect();
      if ((await client.ping()) !== 'PONG') throw new Error('redis PING failed');
    });
  }

  private redisClient(): IORedis {
    if (!this.redis || this.redis.status === 'end') {
      this.redis = new IORedis({
        host: this.config.get<string>('redis.host', 'localhost'),
        port: this.config.get<number>('redis.port', 6379),
        password: this.config.get<string>('redis.password'),
        lazyConnect: true,
        connectTimeout: TIMEOUT_MS,
        maxRetriesPerRequest: 0,
        retryStrategy: () => null,
        enableReadyCheck: false,
      });
      this.redis.on('error', () => undefined);
    }

    return this.redis;
  }

  private async withTimeout(action: () => Promise<void>): Promise<boolean> {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      await Promise.race([
        action(),
        new Promise<never>((_, reject) => {
          timer = setTimeout(() => reject(new Error('health timeout')), TIMEOUT_MS);
        }),
      ]);

      return true;
    } catch {
      return false;
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  onModuleDestroy(): void {
    this.redis?.disconnect();
  }
}
