# Time Impact Analysis Module - Low Level Design

You are implementing a Time Impact Analysis module for existing eot intelligence platform (this project). The system must be:
1. **Mathematically Accurate**: CPM calculations must be precise
2. **Fully Auditable**: Every calculation must be tracked
3. **Observable**: Comprehensive logging and metrics
4. **Testable**: High test coverage with property-based tests

It is important to:
- Leverage existing code. Like the xer-parser etc
- Do not reinvent the wheel in the codebase, extend if you need to.
- Remember your instructions in @CLAUDE.md as well.

## Implementation Order

1. **Start with Domain Models**
   - Extend existing (`types/anaylsis`) or add new to cover all interfaces listed in the `interfaces` snippets
   - These are pure data structures, no logic

2. **Implement Calendar Service**
   - Working days calculation
   - Holiday handling
   - This is critical for accurate date arithmetic

3. **Implement CPM Engine**
   - Start with topological sort
   - Then forward pass calculation
   - Test extensively with known examples
   - Use the audit trail for every calculation step

4. **Implement Fragnet Builder**
   - Creates delay activities
   - Links to impacted activities
   - Must preserve schedule integrity

5. **Implement Time Impact Analyzer**
   - Orchestrates the entire analysis
   - Heavy use of observability
   - Comprehensive error handling

## Critical Implementation Details

### CPM Calculations
- Never use floating-point for durations (use integers representing days)
- Always check for circular dependencies before calculation
- Handle all four relationship types (FS, SS, FF, SF)
- Consider calendar exceptions in all date calculations

### Audit Trail
- Use write-ahead logging for audit entries
- Include checksums for integrity verification
- Never modify audit records after creation
- Include enough detail to recreate any calculation

### Testing
- Start with unit tests for each component
- Add integration tests for complete workflows
- Include property-based tests for CPM engine
- Test with real P6 schedule data

### Performance Considerations
- Topological sort is O(V + E), optimize for large schedules
- Cache calendar calculations
- Use database transactions for audit writes
- Implement progress callbacks for long operations

## Example Test Schedule

Use this for initial testing:
```
Activities:
- A: 5 days (Start milestone)
- B: 10 days (depends on A)
- C: 7 days (depends on A)  
- D: 3 days (depends on B and C)

Expected Results:
- Critical Path: A -> B -> D
- Total Duration: 18 days
- Activity C has 3 days float
```

Remember: Correctness is paramount. It's better to be slow and accurate than fast and wrong.


## Architecture Overview

```typescript
// Core architecture follows Clean Architecture principles
src/
├── app/      // Use cases & orchestration
├── lib/services/           // Business logic & entities
└── lib/shared/          // Cross-cutting concerns
├── lib/   // External implementations
├── types/       // API contracts
```

## 1. Domain Models

### Schedule Entities

```typescript
// interfaces > Activity
export interface Activity {
  id: string;
  name: string;
  originalDuration: number;
  remainingDuration: number;
  actualStart?: Date;
  actualFinish?: Date;
  plannedStart: Date;
  plannedFinish: Date;
  earlyStart?: Date;
  earlyFinish?: Date;
  lateStart?: Date;
  lateFinish?: Date;
  totalFloat?: number;
  freeFloat?: number;
  isCritical?: boolean;
  calendarId: string;
  wbsCode: string;
  resourceIds: string[];
  constraints: Constraint[];
}

// interfaces > Relationship
export enum RelationshipType {
  FINISH_TO_START = 'FS',
  START_TO_START = 'SS',
  FINISH_TO_FINISH = 'FF',
  START_TO_FINISH = 'SF'
}

export interface Relationship {
  id: string;
  predecessorId: string;
  successorId: string;
  type: RelationshipType;
  lag: number; // in days, can be negative
}

// interfaces > Schedule
export interface Schedule {
  id: string;
  projectName: string;
  dataDate: Date;
  activities: Map<string, Activity>;
  relationships: Relationship[];
  calendars: Map<string, Calendar>;
  metadata: ScheduleMetadata;
}

// interfaces > DelayEvent
export interface DelayEvent {
  id: string;
  description: string;
  startDate: Date;
  endDate: Date;
  impactedActivityIds: string[];
  responsibilityType: 'CLIENT' | 'CONTRACTOR' | 'NEUTRAL' | 'CONCURRENT';
  sourceDocuments: Document[];
  fragnet?: DelayFragnet;
}

// interfaces > Calendar
export interface Calendar {
  id: string;
  name: string;
  workingDays: number[]; // 0-6, where 0 is Sunday
  holidays: Date[];
  exceptions: CalendarException[];
}
```

### Impact Analysis Models

```typescript
// types/value-objects.ts > ImpactResult
export interface ImpactResult {
  id: string;
  analysisDate: Date;
  delayEventId: string;
  preImpactCompletion: Date;
  postImpactCompletion: Date;
  impactDays: number;
  criticalPathChanges: CriticalPathChange[];
  concurrentDelays: ConcurrentDelay[];
  affectedActivities: AffectedActivity[];
  calculationSnapshots: CalculationSnapshot[];
}

// types/value-objects.ts > CalculationSnapshot
export interface CalculationSnapshot {
  timestamp: Date;
  stage: 'PRE_IMPACT' | 'FRAGNET_INSERTED' | 'POST_IMPACT';
  scheduleState: ScheduleState;
  criticalPath: string[]; // Activity IDs
  completionDate: Date;
  checksum: string; // For integrity verification
}
```

## 2. Core Services

### CPM Engine

```typescript
// lib/services/cpm/interface.ts
export interface CPMEngine {
  calculateForwardPass(schedule: Schedule): ScheduleCalculationResult;
  calculateBackwardPass(schedule: Schedule): ScheduleCalculationResult;
  identifyCriticalPath(schedule: Schedule): string[];
  calculateFloat(schedule: Schedule): Map<string, FloatValues>;
}

// lib/services/cpm/index.ts
export class CPMEngineImpl implements CPMEngine {
  constructor(
    private readonly logger: Logger,
    private readonly auditTrail: AuditTrail,
    private readonly calendarService: CalendarService
  ) {}

  calculateForwardPass(schedule: Schedule): ScheduleCalculationResult {
    const trace = this.logger.startTrace('CPMEngine.calculateForwardPass');
    const auditEntry = this.auditTrail.startCalculation('FORWARD_PASS', schedule.id);

    try {
      // Topological sort to ensure proper calculation order
      const sortedActivities = this.topologicalSort(schedule);
      const calculatedActivities = new Map<string, Activity>();

      for (const activityId of sortedActivities) {
        const activity = schedule.activities.get(activityId)!;
        const predecessors = this.getPredecessors(activity.id, schedule);
        
        let earlyStart = activity.plannedStart;
        
        // Calculate early start based on predecessors
        for (const pred of predecessors) {
          const predActivity = calculatedActivities.get(pred.predecessorId)!;
          const predFinish = predActivity.earlyFinish!;
          
          const lagDays = this.calendarService.addWorkingDays(
            predFinish,
            pred.lag,
            schedule.calendars.get(activity.calendarId)!
          );

          const relationshipDate = this.calculateRelationshipDate(
            predActivity,
            pred.type,
            lagDays
          );

          if (relationshipDate > earlyStart) {
            earlyStart = relationshipDate;
          }
        }

        // Calculate early finish
        const earlyFinish = this.calendarService.addWorkingDays(
          earlyStart,
          activity.remainingDuration,
          schedule.calendars.get(activity.calendarId)!
        );

        const updatedActivity = {
          ...activity,
          earlyStart,
          earlyFinish
        };

        calculatedActivities.set(activityId, updatedActivity);
        
        // Audit each calculation
        auditEntry.addCalculation({
          activityId,
          calculation: 'EARLY_DATES',
          inputs: { predecessors: pred.map(p => p.predecessorId), duration: activity.remainingDuration },
          outputs: { earlyStart, earlyFinish },
          timestamp: new Date()
        });
      }

      const result = {
        activities: calculatedActivities,
        projectCompletion: this.findProjectCompletion(calculatedActivities),
        calculationTime: trace.end()
      };

      auditEntry.complete(result);
      return result;

    } catch (error) {
      auditEntry.fail(error);
      trace.error(error);
      throw error;
    }
  }

  private topologicalSort(schedule: Schedule): string[] {
    // Kahn's algorithm implementation
    const inDegree = new Map<string, number>();
    const adjList = new Map<string, string[]>();
    
    // Initialize
    schedule.activities.forEach((_, id) => {
      inDegree.set(id, 0);
      adjList.set(id, []);
    });

    // Build adjacency list
    schedule.relationships.forEach(rel => {
      adjList.get(rel.predecessorId)!.push(rel.successorId);
      inDegree.set(rel.successorId, inDegree.get(rel.successorId)! + 1);
    });

    // Find starting nodes
    const queue: string[] = [];
    inDegree.forEach((degree, id) => {
      if (degree === 0) queue.push(id);
    });

    const sorted: string[] = [];
    
    while (queue.length > 0) {
      const current = queue.shift()!;
      sorted.push(current);
      
      adjList.get(current)!.forEach(successor => {
        inDegree.set(successor, inDegree.get(successor)! - 1);
        if (inDegree.get(successor) === 0) {
          queue.push(successor);
        }
      });
    }

    if (sorted.length !== schedule.activities.size) {
      throw new Error('Schedule contains circular dependencies');
    }

    return sorted;
  }
}
```

### Time Impact Analyzer

```typescript
// lib/services/time-impact-analyzer/interface.ts
export interface TimeImpactAnalyzer {
  analyzeImpact(
    baselineSchedule: Schedule,
    updateSchedule: Schedule,
    delayEvent: DelayEvent,
    statusDate: Date
  ): Promise<ImpactResult>;
}

// src/application/services/time-impact-analyzer/index.ts
export class TimeImpactAnalyzerImpl implements TimeImpactAnalyzer {
  constructor(
    private readonly cpmEngine: CPMEngine,
    private readonly fragnetBuilder: FragnetBuilder,
    private readonly snapshotService: SnapshotService,
    private readonly logger: Logger,
    private readonly auditTrail: AuditTrail,
    private readonly metrics: MetricsCollector
  ) {}

  async analyzeImpact(
    baselineSchedule: Schedule,
    updateSchedule: Schedule,
    delayEvent: DelayEvent,
    statusDate: Date
  ): Promise<ImpactResult> {
    const analysisId = generateId();
    const span = this.metrics.startSpan('TimeImpactAnalysis', { analysisId });
    
    try {
      this.logger.info('Starting Time Impact Analysis', {
        analysisId,
        delayEventId: delayEvent.id,
        statusDate
      });

      // Step 1: Create pre-impact snapshot
      const preImpactSchedule = await this.createPreImpactSchedule(
        baselineSchedule,
        updateSchedule,
        statusDate
      );
      
      const preImpactSnapshot = await this.snapshotService.capture(
        preImpactSchedule,
        'PRE_IMPACT'
      );

      // Step 2: Calculate pre-impact completion
      const preImpactCalc = this.cpmEngine.calculateForwardPass(preImpactSchedule);
      const preImpactCriticalPath = this.cpmEngine.identifyCriticalPath(preImpactSchedule);
      
      // Step 3: Build and insert delay fragnet
      const fragnet = await this.fragnetBuilder.buildFragnet(
        delayEvent,
        preImpactSchedule
      );
      
      const impactedSchedule = this.insertFragnet(
        preImpactSchedule,
        fragnet,
        delayEvent
      );
      
      const fragnetSnapshot = await this.snapshotService.capture(
        impactedSchedule,
        'FRAGNET_INSERTED'
      );

      // Step 4: Calculate post-impact completion
      const postImpactCalc = this.cpmEngine.calculateForwardPass(impactedSchedule);
      const postImpactCriticalPath = this.cpmEngine.identifyCriticalPath(impactedSchedule);
      
      const postImpactSnapshot = await this.snapshotService.capture(
        impactedSchedule,
        'POST_IMPACT'
      );

      // Step 5: Analyze results
      const impactDays = this.calculateImpactDays(
        preImpactCalc.projectCompletion,
        postImpactCalc.projectCompletion
      );

      const criticalPathChanges = this.analyzeCriticalPathChanges(
        preImpactCriticalPath,
        postImpactCriticalPath,
        preImpactSchedule,
        impactedSchedule
      );

      const concurrentDelays = await this.identifyConcurrentDelays(
        impactedSchedule,
        delayEvent,
        statusDate
      );

      const result: ImpactResult = {
        id: analysisId,
        analysisDate: new Date(),
        delayEventId: delayEvent.id,
        preImpactCompletion: preImpactCalc.projectCompletion,
        postImpactCompletion: postImpactCalc.projectCompletion,
        impactDays,
        criticalPathChanges,
        concurrentDelays,
        affectedActivities: this.identifyAffectedActivities(
          preImpactSchedule,
          impactedSchedule
        ),
        calculationSnapshots: [
          preImpactSnapshot,
          fragnetSnapshot,
          postImpactSnapshot
        ]
      };

      // Audit the complete analysis
      this.auditTrail.recordAnalysis({
        analysisId,
        type: 'TIME_IMPACT_ANALYSIS',
        inputs: {
          baselineScheduleId: baselineSchedule.id,
          updateScheduleId: updateSchedule.id,
          delayEventId: delayEvent.id,
          statusDate
        },
        outputs: result,
        duration: span.duration(),
        timestamp: new Date()
      });

      span.end({ status: 'success', impactDays });
      return result;

    } catch (error) {
      span.end({ status: 'error', error: error.message });
      this.logger.error('Time Impact Analysis failed', { analysisId, error });
      throw error;
    }
  }

  private async createPreImpactSchedule(
    baseline: Schedule,
    update: Schedule,
    statusDate: Date
  ): Promise<Schedule> {
    // Implementation: Update baseline with progress up to status date
    // This is a critical function that needs careful implementation
    // to ensure accuracy of the "but-for" analysis
  }
}
```

## 3. Infrastructure Layer

### Audit Trail Implementation

```typescript
// lib/audit/AuditTrailService.ts
export class AuditTrailService implements AuditTrail {
  constructor(
    private readonly repository: AuditRepository,
    private readonly encryption: EncryptionService
  ) {}

  startCalculation(type: string, scheduleId: string): AuditEntry {
    const entry = new AuditEntryImpl(generateId(), type, scheduleId);
    
    // Store immediately to prevent loss
    this.repository.save({
      id: entry.id,
      type,
      scheduleId,
      status: 'STARTED',
      startTime: new Date(),
      checksum: this.generateChecksum({ type, scheduleId })
    });

    return entry;
  }

  recordAnalysis(analysis: AnalysisAudit): void {
    // Create immutable record with cryptographic proof
    const record = {
      ...analysis,
      hash: this.encryption.hash(JSON.stringify(analysis)),
      signature: this.encryption.sign(analysis),
      timestamp: new Date()
    };

    this.repository.save(record);
  }

  async verifyIntegrity(analysisId: string): Promise<IntegrityCheckResult> {
    const records = await this.repository.findByAnalysisId(analysisId);
    
    for (const record of records) {
      const expectedHash = this.encryption.hash(
        JSON.stringify(omit(record, ['hash', 'signature']))
      );
      
      if (record.hash !== expectedHash) {
        return {
          valid: false,
          reason: 'Hash mismatch',
          recordId: record.id
        };
      }

      if (!this.encryption.verify(record.signature, record)) {
        return {
          valid: false,
          reason: 'Invalid signature',
          recordId: record.id
        };
      }
    }

    return { valid: true };
  }
}
```

### Observability

```typescript
// lib/observability/MetricsCollector.ts
export class PrometheusMetricsCollector implements MetricsCollector {
  private readonly registry: Registry;
  private readonly counters: Map<string, Counter>;
  private readonly histograms: Map<string, Histogram>;
  private readonly gauges: Map<string, Gauge>;

  constructor() {
    this.registry = new Registry();
    this.counters = new Map();
    this.histograms = new Map();
    this.gauges = new Map();

    this.initializeMetrics();
  }

  private initializeMetrics(): void {
    // Analysis metrics
    this.createCounter('tia_analysis_total', 'Total TIA analyses performed');
    this.createCounter('tia_analysis_errors', 'Failed TIA analyses');
    
    this.createHistogram(
      'tia_analysis_duration_seconds',
      'Time to complete TIA analysis',
      [0.1, 0.5, 1, 2, 5, 10, 30, 60]
    );

    this.createHistogram(
      'tia_impact_days',
      'Distribution of impact days calculated',
      [0, 1, 5, 10, 20, 30, 60, 90, 180]
    );

    // CPM metrics
    this.createHistogram(
      'cpm_calculation_duration_seconds',
      'Time to perform CPM calculations',
      [0.01, 0.05, 0.1, 0.5, 1, 5]
    );

    this.createGauge(
      'schedule_activity_count',
      'Number of activities in schedule'
    );
  }

  startSpan(operation: string, tags: Record<string, any>): Span {
    const span = new SpanImpl(operation, tags);
    
    span.on('end', (duration: number, status: string) => {
      this.recordSpanMetrics(operation, duration, status, tags);
    });

    return span;
  }

  private recordSpanMetrics(
    operation: string,
    duration: number,
    status: string,
    tags: Record<string, any>
  ): void {
    const histogram = this.histograms.get(`${operation}_duration_seconds`);
    if (histogram) {
      histogram.observe(tags, duration);
    }

    const counter = this.counters.get(`${operation}_total`);
    if (counter) {
      counter.inc({ ...tags, status });
    }
  }
}

// lib/observability/Logger.ts
export class StructuredLogger implements Logger {
  constructor(
    private readonly service: string,
    private readonly output: LogOutput
  ) {}

  info(message: string, context?: any): void {
    this.log('INFO', message, context);
  }

  error(message: string, error?: any, context?: any): void {
    this.log('ERROR', message, { ...context, error: this.serializeError(error) });
  }

  startTrace(operation: string): Trace {
    const traceId = generateTraceId();
    const trace = new TraceImpl(traceId, operation);

    this.log('TRACE_START', `Starting ${operation}`, { traceId, operation });

    trace.on('end', (duration: number) => {
      this.log('TRACE_END', `Completed ${operation}`, {
        traceId,
        operation,
        duration
      });
    });

    return trace;
  }

  private log(level: string, message: string, context?: any): void {
    const entry = {
      timestamp: new Date().toISOString(),
      level,
      service: this.service,
      message,
      ...context
    };

    this.output.write(entry);
  }
}
```

## 4. Testing Strategy

### Unit Tests

```typescript
// lib/__tests__/services/CPMEngine.test.ts
describe('CPMEngine', () => {
  let engine: CPMEngine;
  let mockLogger: jest.Mocked<Logger>;
  let mockAuditTrail: jest.Mocked<AuditTrail>;
  let mockCalendarService: jest.Mocked<CalendarService>;

  beforeEach(() => {
    mockLogger = createMockLogger();
    mockAuditTrail = createMockAuditTrail();
    mockCalendarService = createMockCalendarService();
    
    engine = new CPMEngineImpl(mockLogger, mockAuditTrail, mockCalendarService);
  });

  describe('calculateForwardPass', () => {
    it('should correctly calculate early dates for simple finish-to-start network', () => {
      // Arrange
      const schedule = createTestSchedule([
        { id: 'A', duration: 5, plannedStart: new Date('2024-01-01') },
        { id: 'B', duration: 3, plannedStart: new Date('2024-01-01') }
      ], [
        { predecessor: 'A', successor: 'B', type: 'FS', lag: 0 }
      ]);

      // Act
      const result = engine.calculateForwardPass(schedule);

      // Assert
      const activityA = result.activities.get('A')!;
      const activityB = result.activities.get('B')!;

      expect(activityA.earlyStart).toEqual(new Date('2024-01-01'));
      expect(activityA.earlyFinish).toEqual(new Date('2024-01-05'));
      expect(activityB.earlyStart).toEqual(new Date('2024-01-06'));
      expect(activityB.earlyFinish).toEqual(new Date('2024-01-08'));
    });

    it('should handle complex networks with multiple paths', () => {
      // Test with diamond network: A -> B,C -> D
      // Ensures critical path is correctly identified
    });

    it('should correctly apply lag values', () => {
      // Test positive and negative lags
    });

    it('should handle all relationship types', () => {
      // Test FS, SS, FF, SF relationships
    });

    it('should detect circular dependencies', () => {
      // Arrange
      const schedule = createTestSchedule([
        { id: 'A', duration: 5 },
        { id: 'B', duration: 3 }
      ], [
        { predecessor: 'A', successor: 'B', type: 'FS', lag: 0 },
        { predecessor: 'B', successor: 'A', type: 'FS', lag: 0 } // Circular!
      ]);

      // Act & Assert
      expect(() => engine.calculateForwardPass(schedule))
        .toThrow('Schedule contains circular dependencies');
    });
  });

  describe('identifyCriticalPath', () => {
    it('should identify activities with zero total float', () => {
      // Implementation
    });

    it('should handle multiple critical paths', () => {
      // Implementation
    });
  });
});
```

### Integration Tests

```typescript
// lib/__tests__/services/TimeImpactAnalyzer.integration.test.ts
describe('TimeImpactAnalyzer Integration', () => {
  let analyzer: TimeImpactAnalyzer;
  let testDb: TestDatabase;

  beforeAll(async () => {
    testDb = await TestDatabase.create();
    const container = createTestContainer(testDb);
    analyzer = container.get<TimeImpactAnalyzer>('TimeImpactAnalyzer');
  });

  afterAll(async () => {
    await testDb.cleanup();
  });

  it('should perform complete time impact analysis', async () => {
    // Arrange
    const baseline = await loadTestSchedule('p6-baseline.xer');
    const update = await loadTestSchedule('p6-update.xer');
    const delayEvent = createTestDelayEvent({
      description: 'Client design change',
      startDate: new Date('2024-02-15'),
      duration: 10,
      impactedActivities: ['A1030']
    });

    // Act
    const result = await analyzer.analyzeImpact(
      baseline,
      update,
      delayEvent,
      new Date('2024-02-14')
    );

    // Assert
    expect(result.impactDays).toBe(10);
    expect(result.calculationSnapshots).toHaveLength(3);
    expect(result.criticalPathChanges).toBeDefined();
    
    // Verify audit trail
    const auditRecords = await testDb.getAuditRecords(result.id);
    expect(auditRecords).toHaveLength(expectedAuditCount);
    
    // Verify all calculations are traceable
    const integrity = await analyzer.verifyIntegrity(result.id);
    expect(integrity.valid).toBe(true);
  });
});
```

### Property-Based Tests

```typescript
// lib/__tests__/services/CPMEngine.property.test.ts
import fc from 'fast-check';

describe('CPMEngine Property Tests', () => {
  it('forward pass should always produce valid dates', () => {
    fc.assert(
      fc.property(
        scheduleArbitrary(),
        (schedule) => {
          const result = engine.calculateForwardPass(schedule);
          
          // All activities should have early dates
          result.activities.forEach(activity => {
            expect(activity.earlyStart).toBeDefined();
            expect(activity.earlyFinish).toBeDefined();
            expect(activity.earlyFinish).toBeAfter(activity.earlyStart);
          });
          
          // Relationships should be respected
          schedule.relationships.forEach(rel => {
            const pred = result.activities.get(rel.predecessorId);
            const succ = result.activities.get(rel.successorId);
            expect(succ.earlyStart).toBeAfterOrEqual(pred.earlyFinish);
          });
        }
      )
    );
  });
});
```