import { NextResponse } from 'next/server';
import { ZodError } from 'zod';
import { createModuleLogger } from '@/lib/logger';

export interface APIError {
  error: {
    code: string;
    message: string;
    details?: Record<string, any>;
  };
  timestamp: string;
  requestId: string;
}

export function createAPIError(
  code: string,
  message: string,
  details?: Record<string, any>
): NextResponse<APIError> {
  return NextResponse.json(
    {
      error: { code, message, details },
      timestamp: new Date().toISOString(),
      requestId: crypto.randomUUID()
    },
    { status: getStatusFromCode(code) }
  );
}

export function getStatusFromCode(code: string): number {
  const statusMap: Record<string, number> = {
    'VALIDATION_ERROR': 400,
    'UNAUTHORIZED': 401,
    'FORBIDDEN': 403,
    'NOT_FOUND': 404,
    'METHOD_NOT_ALLOWED': 405,
    'CONFLICT': 409,
    'UNPROCESSABLE_ENTITY': 422,
    'RATE_LIMITED': 429,
    'INTERNAL_ERROR': 500,
    'SERVICE_UNAVAILABLE': 503,
  };

  return statusMap[code] || 500;
}

const log = createModuleLogger('error-handler');

export function handleAPIError(error: unknown): NextResponse<APIError> {
  log.error('API Error occurred', error);

  if (error instanceof ZodError) {
    return createAPIError(
      'VALIDATION_ERROR',
      'Invalid input data',
      { validationErrors: error.errors }
    );
  }

  if (error instanceof Error) {
    // Don't expose internal error messages in production
    const message = process.env.NODE_ENV === 'development' 
      ? error.message 
      : 'An internal error occurred';
      
    return createAPIError('INTERNAL_ERROR', message);
  }

  return createAPIError('INTERNAL_ERROR', 'An unexpected error occurred');
}

export async function authenticate(request: Request) {
  const { createClient } = await import('@/lib/supabase/server');
  const supabase = await createClient();
  
  const { data: { user }, error } = await supabase.auth.getUser();
  
  if (error || !user) {
    return null;
  }
  
  return user;
}