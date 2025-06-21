import { redis } from '@/lib/redis';
import { NextRequest } from 'next/server';
import { createAPIError } from '@/lib/errors';

interface RateLimitOptions {
  windowMs: number;
  maxRequests: number;
  keyGenerator?: (request: NextRequest) => string;
}

interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetTime: Date;
}

export class RateLimiter {
  private windowMs: number;
  private maxRequests: number;
  private keyGenerator: (request: NextRequest) => string;

  constructor(options: RateLimitOptions) {
    this.windowMs = options.windowMs;
    this.maxRequests = options.maxRequests;
    this.keyGenerator = options.keyGenerator || this.defaultKeyGenerator;
  }

  private defaultKeyGenerator(request: NextRequest): string {
    // Get IP from various headers, fallback to localhost
    const forwarded = request.headers.get('x-forwarded-for');
    const realIp = request.headers.get('x-real-ip');
    const ip = forwarded?.split(',')[0] || realIp || '127.0.0.1';
    return `ratelimit:${ip}`;
  }

  async checkLimit(request: NextRequest): Promise<RateLimitResult> {
    const key = this.keyGenerator(request);
    const now = Date.now();
    const window = Math.floor(now / this.windowMs);
    const windowKey = `${key}:${window}`;

    try {
      // Get current request count for this window
      const count = await redis.incr(windowKey);
      
      // Set expiration on first request in window
      if (count === 1) {
        await redis.expire(windowKey, Math.ceil(this.windowMs / 1000));
      }

      const remaining = Math.max(0, this.maxRequests - count);
      const resetTime = new Date((window + 1) * this.windowMs);

      return {
        allowed: count <= this.maxRequests,
        limit: this.maxRequests,
        remaining,
        resetTime
      };
    } catch (error) {
      // If Redis is unavailable, allow the request (fail open)
      console.warn('Rate limiting unavailable:', error);
      return {
        allowed: true,
        limit: this.maxRequests,
        remaining: this.maxRequests - 1,
        resetTime: new Date(now + this.windowMs)
      };
    }
  }

  async enforceLimit(request: NextRequest) {
    const result = await this.checkLimit(request);
    
    if (!result.allowed) {
      return createAPIError(
        'RATE_LIMITED',
        'Too many requests',
        {
          limit: result.limit,
          remaining: result.remaining,
          resetTime: result.resetTime.toISOString()
        }
      );
    }

    return null; // No error, request is allowed
  }
}

// Pre-configured rate limiters for different use cases
export const apiRateLimiter = new RateLimiter({
  windowMs: 60 * 1000, // 1 minute
  maxRequests: 60, // 60 requests per minute
});

export const uploadRateLimiter = new RateLimiter({
  windowMs: 60 * 1000, // 1 minute  
  maxRequests: 5, // 5 uploads per minute
});

export const analysisRateLimiter = new RateLimiter({
  windowMs: 60 * 1000, // 1 minute
  maxRequests: 10, // 10 analyses per minute
});

// Utility function to add rate limit headers to responses
export function addRateLimitHeaders(
  response: Response, 
  result: RateLimitResult
): Response {
  const newResponse = new Response(response.body, response);
  
  newResponse.headers.set('X-RateLimit-Limit', result.limit.toString());
  newResponse.headers.set('X-RateLimit-Remaining', result.remaining.toString());
  newResponse.headers.set('X-RateLimit-Reset', result.resetTime.toISOString());
  
  return newResponse;
}