import { Logger, Trace, MetricsCollector, Span } from './interface';

export class ConsoleLogger implements Logger {
  constructor(private readonly service: string) {}

  info(message: string, context?: any): void {
    console.log(`[${this.service}] INFO:`, message, context || '');
  }

  error(message: string, error?: any, context?: any): void {
    console.error(`[${this.service}] ERROR:`, message, error, context || '');
  }

  warn(message: string, context?: any): void {
    console.warn(`[${this.service}] WARN:`, message, context || '');
  }

  debug(message: string, context?: any): void {
    if (process.env.NODE_ENV === 'development') {
      console.debug(`[${this.service}] DEBUG:`, message, context || '');
    }
  }

  startTrace(operation: string): Trace {
    return new TraceImpl(operation, this);
  }
}

class TraceImpl implements Trace {
  private startTime: number;
  private ended = false;

  constructor(
    private readonly operation: string,
    private readonly logger: Logger
  ) {
    this.startTime = Date.now();
    this.logger.debug(`Trace started: ${operation}`);
  }

  end(): number {
    if (this.ended) {
      throw new Error('Trace already ended');
    }

    this.ended = true;
    const duration = Date.now() - this.startTime;
    this.logger.debug(`Trace completed: ${this.operation}`, { duration });
    return duration;
  }

  error(error: any): void {
    if (!this.ended) {
      this.ended = true;
      const duration = Date.now() - this.startTime;
      this.logger.error(`Trace failed: ${this.operation}`, error, { duration });
    }
  }
}

export class SimpleMetricsCollector implements MetricsCollector {
  private metrics: Map<string, any[]> = new Map();

  startSpan(operation: string, tags: Record<string, any>): Span {
    return new SpanImpl(operation, tags, this);
  }

  recordMetric(name: string, value: number, tags?: Record<string, any>): void {
    const key = this.generateKey(name, tags);
    
    if (!this.metrics.has(key)) {
      this.metrics.set(key, []);
    }
    
    this.metrics.get(key)!.push({
      value,
      timestamp: new Date(),
      tags
    });
  }

  getMetrics(name: string, tags?: Record<string, any>): any[] {
    const key = this.generateKey(name, tags);
    return this.metrics.get(key) || [];
  }

  private generateKey(name: string, tags?: Record<string, any>): string {
    if (!tags) return name;
    
    const tagString = Object.entries(tags)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([k, v]) => `${k}:${v}`)
      .join(',');
    
    return `${name}[${tagString}]`;
  }
}

class SpanImpl implements Span {
  private startTime: number;
  private ended = false;

  constructor(
    private readonly operation: string,
    private readonly tags: Record<string, any>,
    private readonly collector: MetricsCollector
  ) {
    this.startTime = Date.now();
  }

  end(metadata?: { status: string; [key: string]: any }): void {
    if (this.ended) {
      throw new Error('Span already ended');
    }

    this.ended = true;
    const duration = Date.now() - this.startTime;
    
    this.collector.recordMetric(
      `${this.operation}_duration_ms`,
      duration,
      { ...this.tags, ...metadata }
    );

    if (metadata?.status) {
      this.collector.recordMetric(
        `${this.operation}_count`,
        1,
        { ...this.tags, status: metadata.status }
      );
    }
  }

  duration(): number {
    return Date.now() - this.startTime;
  }
}