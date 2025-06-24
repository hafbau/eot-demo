/**
 * Structured logging utility for the EOT Intelligence Platform
 * Provides consistent logging across the application with proper context
 */

export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

export interface LogContext {
  module?: string;
  function?: string;
  userId?: string;
  sessionId?: string;
  fileSize?: number;
  duration?: number;
  [key: string]: any;
}

export interface LogEntry {
  level: LogLevel;
  message: string;
  context?: LogContext;
  timestamp: string;
  requestId?: string;
}

class Logger {
  private isDevelopment = process.env.NODE_ENV === 'development';

  private formatMessage(level: LogLevel, message: string, context?: LogContext): LogEntry {
    return {
      level,
      message,
      context: this.sanitizeContext(context),
      timestamp: new Date().toISOString(),
      requestId: context?.requestId || crypto.randomUUID()
    };
  }

  private sanitizeContext(context?: LogContext): LogContext | undefined {
    if (!context) return undefined;

    // Remove sensitive information
    const sanitized = { ...context };
    
    // Remove or mask sensitive fields
    if (sanitized.password) delete sanitized.password;
    if (sanitized.apiKey) delete sanitized.apiKey;
    if (sanitized.token) delete sanitized.token;
    
    // Truncate large objects/strings
    Object.keys(sanitized).forEach(key => {
      if (typeof sanitized[key] === 'string' && sanitized[key].length > 1000) {
        sanitized[key] = sanitized[key].substring(0, 1000) + '... [truncated]';
      }
    });

    return sanitized;
  }

  private output(entry: LogEntry): void {
    if (this.isDevelopment) {
      // Development: Use console with pretty formatting
      const contextStr = entry.context ? ` ${JSON.stringify(entry.context, null, 2)}` : '';
      console[entry.level](`[${entry.level.toUpperCase()}] ${entry.message}${contextStr}`);
    } else {
      // Production: Structured JSON logging
      console.log(JSON.stringify(entry));
    }
  }

  debug(message: string, context?: LogContext): void {
    if (this.isDevelopment) {
      this.output(this.formatMessage('debug', message, context));
    }
  }

  info(message: string, context?: LogContext): void {
    this.output(this.formatMessage('info', message, context));
  }

  warn(message: string, context?: LogContext): void {
    this.output(this.formatMessage('warn', message, context));
  }

  error(message: string, error?: Error | unknown, context?: LogContext): void {
    const errorContext = {
      ...context,
      error: error instanceof Error ? {
        name: error.name,
        message: error.message,
        stack: this.isDevelopment ? error.stack : undefined
      } : error
    };

    this.output(this.formatMessage('error', message, errorContext));
  }

  // Specialized methods for common use cases
  
  apiRequest(method: string, path: string, context?: LogContext): void {
    this.info(`API ${method} ${path}`, {
      module: 'api',
      method,
      path,
      ...context
    });
  }

  apiError(method: string, path: string, error: Error | unknown, context?: LogContext): void {
    this.error(`API ${method} ${path} failed`, error, {
      module: 'api',
      method,
      path,
      ...context
    });
  }

  fileProcessing(operation: string, filename: string, context?: LogContext): void {
    this.info(`File ${operation}: ${filename}`, {
      module: 'file-processing',
      operation,
      filename,
      ...context
    });
  }

  parseError(parser: string, error: Error | unknown, context?: LogContext): void {
    this.error(`${parser} parsing failed`, error, {
      module: 'parser',
      parser,
      ...context
    });
  }

  performance(operation: string, duration: number, context?: LogContext): void {
    this.info(`Performance: ${operation} completed`, {
      module: 'performance',
      operation,
      duration,
      ...context
    });
  }
}

// Export singleton instance
export const logger = new Logger();

// Export convenient module-specific loggers
export const createModuleLogger = (module: string) => ({
  debug: (message: string, context?: LogContext) => 
    logger.debug(message, { module, ...context }),
  info: (message: string, context?: LogContext) => 
    logger.info(message, { module, ...context }),
  warn: (message: string, context?: LogContext) => 
    logger.warn(message, { module, ...context }),
  error: (message: string, error?: Error | unknown, context?: LogContext) => 
    logger.error(message, error, { module, ...context })
});