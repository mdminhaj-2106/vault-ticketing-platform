import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';

@Injectable()
export class RedisService implements OnModuleInit, OnModuleDestroy {
  private client: Redis;

  constructor(private configService: ConfigService) {}

  onModuleInit() {
    const redisUrl = this.configService.get<string>('REDIS_URL');
    if (!redisUrl) {
      throw new Error('REDIS_URL is not defined in the configuration');
    }
    this.client = new Redis(redisUrl);
  }

  onModuleDestroy() {
    this.client.disconnect();
  }

  getClient(): Redis {
    return this.client;
  }

  // Atomic decrement check (Layer 1)
  async decrCapacity(tierId: string, qty: number): Promise<number> {
    const key = `event:capacity:${tierId}`;
    return this.client.decrby(key, qty);
  }

  // Rollback capacity decrement on transaction failure
  async incrCapacity(tierId: string, qty: number): Promise<number> {
    const key = `event:capacity:${tierId}`;
    return this.client.incrby(key, qty);
  }

  // Redlock distributed locking helper (Layer 2)
  async acquireLock(
    resource: string,
    ttl: number = 3000,
  ): Promise<string | null> {
    const value = Math.random().toString(36).substring(2);
    const key = `lock:${resource}`;
    const result = await this.client.set(key, value, 'PX', ttl, 'NX');
    return result === 'OK' ? value : null;
  }

  async releaseLock(resource: string, token: string): Promise<boolean> {
    const key = `lock:${resource}`;
    const script = `
      if redis.call("get", KEYS[1]) == ARGV[1] then
        return redis.call("del", KEYS[1])
      else
        return 0
      end
    `;
    const result = await this.client.eval(script, 1, key, token);
    return result === 1;
  }
}
