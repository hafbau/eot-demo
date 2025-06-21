import { createClient, RedisClientType } from 'redis';

let client: RedisClientType | null = null;

function getRedisClient(): RedisClientType {
  if (!client) {
    client = createClient({
      url: process.env.REDIS_URL || 'redis://localhost:6379'
    });

    client.on('error', (err) => console.log('Redis Client Error', err));
  }

  return client;
}

export const redis = {
  async get(key: string) {
    const client = getRedisClient();
    if (!client.isOpen) await client.connect();
    return client.get(key);
  },

  async set(key: string, value: string) {
    const client = getRedisClient();
    if (!client.isOpen) await client.connect();
    return client.set(key, value);
  },

  async setex(key: string, seconds: number, value: string) {
    const client = getRedisClient();
    if (!client.isOpen) await client.connect();
    return client.setEx(key, seconds, value);
  },

  async del(key: string) {
    const client = getRedisClient();
    if (!client.isOpen) await client.connect();
    return client.del(key);
  },

  async incr(key: string) {
    const client = getRedisClient();
    if (!client.isOpen) await client.connect();
    return client.incr(key);
  },

  async expire(key: string, seconds: number) {
    const client = getRedisClient();
    if (!client.isOpen) await client.connect();
    return client.expire(key, seconds);
  },

  scanIterator(options: any) {
    const client = getRedisClient();
    return client.scanIterator(options);
  }
};

// Cache wrapper with automatic serialization
export class CacheManager {
  private prefix: string;
  private ttl: number;

  constructor(prefix: string, ttlSeconds: number = 3600) {
    this.prefix = prefix;
    this.ttl = ttlSeconds;
  }

  async get<T>(key: string): Promise<T | null> {
    const fullKey = `${this.prefix}:${key}`;
    const cached = await redis.get(fullKey);
    
    if (!cached) return null;
    
    try {
      return JSON.parse(cached as string) as T;
    } catch {
      return cached as T;
    }
  }

  async set<T>(key: string, value: T, ttl?: number): Promise<void> {
    const fullKey = `${this.prefix}:${key}`;
    const serialized = typeof value === 'string' ? value : JSON.stringify(value);
    
    await redis.setex(fullKey, ttl || this.ttl, serialized);
  }

  async invalidate(key: string): Promise<void> {
    const fullKey = `${this.prefix}:${key}`;
    await redis.del(fullKey);
  }

  async invalidatePattern(pattern: string): Promise<void> {
    // Use SCAN for better performance with large datasets
    const stream = redis.scanIterator({
      MATCH: `${this.prefix}:${pattern}*`,
      COUNT: 100
    });
    
    for await (const key of stream) {
      if (typeof key === 'string') {
        await redis.del(key);
      }
    }
  }
}

// Specialized caches
export const scheduleCache = new CacheManager('schedule', 3600); // 1 hour
export const analysisCache = new CacheManager('analysis', 1800); // 30 min
export const claimCache = new CacheManager('claim', 86400); // 24 hours