import { ConfigService } from '@nestjs/config';
import type { Cache } from 'cache-manager';
import { CacheService } from './cache.service';
import { createRedisConnection } from './utils/redis-connection.util';

jest.mock('./utils/redis-connection.util');

describe('Redis prefix', () => {
  it('uses the configured prefix for cache keys and scopes reset to that prefix', async () => {
    const cache = { get: jest.fn(), set: jest.fn() };
    const client = { scan: jest.fn().mockResolvedValue(['0', []]) };
    jest.mocked(createRedisConnection).mockReturnValue(client as never);
    const config = { get: jest.fn().mockReturnValue('my-app') };
    const service = new CacheService(cache as unknown as Cache, config as unknown as ConfigService);

    await service.set('token', 'value');
    await service.get('my-app:token');
    await service.reset();

    expect(cache.set).toHaveBeenCalledWith('my-app:token', 'value', undefined);
    expect(cache.get).toHaveBeenCalledWith('my-app:token');
    expect(client.scan).toHaveBeenNthCalledWith(1, '0', 'MATCH', 'my-app:*', 'COUNT', 100);
    expect(client.scan).toHaveBeenNthCalledWith(2, '0', 'MATCH', 'keyv:my-app:*', 'COUNT', 100);
  });

  it('rejects prefixes with Redis glob characters', () => {
    const config = { get: jest.fn().mockReturnValue('*') };
    expect(() => new CacheService({} as Cache, config as unknown as ConfigService)).toThrow('REDIS_PREFIX');
  });
});
