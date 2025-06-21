import { NextRequest, NextResponse } from 'next/server';
import { RateLimiter, addRateLimitHeaders } from './rate-limit';
import { authenticate, handleAPIError, createAPIError } from '@/lib/errors';

interface ApiHandlerOptions {
  rateLimiter?: RateLimiter;
  requireAuth?: boolean;
}

type ApiHandler = (
  request: NextRequest,
  context: { user?: any }
) => Promise<NextResponse>;

/**
 * Higher-order function that wraps API route handlers with common functionality
 * following CLAUDE.md patterns: rate limiting, authentication, error handling
 */
export function withApiHandler(
  handler: ApiHandler,
  options: ApiHandlerOptions = {}
) {
  return async function (request: NextRequest) {
    try {
      const context: { user?: any } = {};

      // 1. Rate limiting (if configured)
      if (options.rateLimiter) {
        const rateLimitError = await options.rateLimiter.enforceLimit(request);
        if (rateLimitError) {
          return rateLimitError;
        }
      }

      // 2. Authentication (if required)
      if (options.requireAuth !== false) {
        const user = await authenticate(request);
        if (!user) {
          return createAPIError('UNAUTHORIZED', 'Authentication required');
        }
        context.user = user;
      }

      // 3. Execute the handler
      const response = await handler(request, context);

      // 4. Add rate limit headers (if rate limiter is configured)
      if (options.rateLimiter) {
        const rateLimitResult = await options.rateLimiter.checkLimit(request);
        return addRateLimitHeaders(response, rateLimitResult);
      }

      return response;
    } catch (error) {
      return handleAPIError(error);
    }
  };
}

// Example usage patterns:
/*
// Basic authenticated API route
export const POST = withApiHandler(async (request, { user }) => {
  // Your handler logic here
  return NextResponse.json({ success: true });
});

// With custom rate limiting
export const POST = withApiHandler(async (request, { user }) => {
  // Your handler logic here
  return NextResponse.json({ success: true });
}, {
  rateLimiter: uploadRateLimiter,
  requireAuth: true
});

// Public endpoint with rate limiting
export const GET = withApiHandler(async (request) => {
  // Your handler logic here
  return NextResponse.json({ data: [] });
}, {
  rateLimiter: apiRateLimiter,
  requireAuth: false
});
*/