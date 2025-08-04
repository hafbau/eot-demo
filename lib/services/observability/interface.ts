export interface Logger {
  info(message: string, context?: any): void;
  error(message: string, error?: any, context?: any): void;
  warn(message: string, context?: any): void;
  debug(message: string, context?: any): void;
  startTrace(operation: string): Trace;
}

export interface Trace {
  end(): number;
  error(error: any): void;
}

export interface MetricsCollector {
  startSpan(operation: string, tags: Record<string, any>): Span;
  recordMetric(name: string, value: number, tags?: Record<string, any>): void;
}

export interface Span {
  end(metadata?: { status: string; [key: string]: any }): void;
  duration(): number;
}