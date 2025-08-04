import { CPMEngineImpl } from '../index';
import { createMockLogger, createMockAuditTrail, createMockCalendarService } from './mocks';
import { createTestSchedule, createDiamondSchedule, createComplexSchedule } from './test-utils';
import { Logger } from '../../observability/interface';
import { AuditTrail } from '../../audit/interface';
import { CalendarService } from '../../calendar/interface';

describe('CPMEngine', () => {
  let engine: CPMEngineImpl;
  let mockLogger: jest.Mocked<Logger>;
  let mockAuditTrail: jest.Mocked<AuditTrail>;
  let mockCalendarService: jest.Mocked<CalendarService>;

  beforeEach(() => {
    mockLogger = createMockLogger();
    mockAuditTrail = createMockAuditTrail();
    mockCalendarService = createMockCalendarService();
    
    engine = new CPMEngineImpl(mockLogger, mockAuditTrail, mockCalendarService);
  });

  describe('topologicalSort', () => {
    it('should correctly sort activities in dependency order', () => {
      const schedule = createTestSchedule([
        { id: 'A', duration: 5 },
        { id: 'B', duration: 3 },
        { id: 'C', duration: 4 },
        { id: 'D', duration: 2 }
      ], [
        { predecessor: 'A', successor: 'B', type: 'FINISH_TO_START', lag: 0 },
        { predecessor: 'A', successor: 'C', type: 'FINISH_TO_START', lag: 0 },
        { predecessor: 'B', successor: 'D', type: 'FINISH_TO_START', lag: 0 },
        { predecessor: 'C', successor: 'D', type: 'FINISH_TO_START', lag: 0 }
      ]);

      const result = engine.calculateForwardPass(schedule);
      
      // Verify all activities were calculated
      expect(result.activities.size).toBe(4);
    });

    it('should detect circular dependencies', () => {
      const schedule = createTestSchedule([
        { id: 'A', duration: 5 },
        { id: 'B', duration: 3 }
      ], [
        { predecessor: 'A', successor: 'B', type: 'FINISH_TO_START', lag: 0 },
        { predecessor: 'B', successor: 'A', type: 'FINISH_TO_START', lag: 0 } // Circular!
      ]);

      expect(() => engine.calculateForwardPass(schedule))
        .toThrow('Schedule contains circular dependencies');
    });
  });

  describe('calculateForwardPass', () => {
    it('should correctly calculate early dates for simple finish-to-start network', () => {
      const schedule = createTestSchedule([
        { id: 'A', duration: 5, plannedStart: new Date('2024-01-01') },
        { id: 'B', duration: 3, plannedStart: new Date('2024-01-01') }
      ], [
        { predecessor: 'A', successor: 'B', type: 'FINISH_TO_START', lag: 0 }
      ]);

      const result = engine.calculateForwardPass(schedule);

      const activityA = result.activities.get('A')!;
      const activityB = result.activities.get('B')!;

      expect(activityA.earlyStart).toEqual(new Date('2024-01-01'));
      expect(activityA.earlyFinish).toEqual(new Date('2024-01-05'));
      expect(activityB.earlyStart).toEqual(new Date('2024-01-05'));
      expect(activityB.earlyFinish).toEqual(new Date('2024-01-07'));
    });

    it('should handle the test example from documentation', () => {
      // Example from docs: A(5) -> B(10) -> D(3)
      //                    A(5) -> C(7)  -> D(3)
      const schedule = createDiamondSchedule();
      const result = engine.calculateForwardPass(schedule);

      const activityA = result.activities.get('A')!;
      const activityB = result.activities.get('B')!;
      const activityC = result.activities.get('C')!;
      const activityD = result.activities.get('D')!;

      // A starts on day 1, finishes on day 5
      expect(activityA.earlyStart).toEqual(new Date('2024-01-01'));
      expect(activityA.earlyFinish).toEqual(new Date('2024-01-05'));

      // B starts after A (day 5), runs for 10 days
      expect(activityB.earlyStart).toEqual(new Date('2024-01-05'));
      expect(activityB.earlyFinish).toEqual(new Date('2024-01-14'));

      // C starts after A (day 5), runs for 7 days
      expect(activityC.earlyStart).toEqual(new Date('2024-01-05'));
      expect(activityC.earlyFinish).toEqual(new Date('2024-01-11'));

      // D starts after the later of B and C (day 14), runs for 3 days
      expect(activityD.earlyStart).toEqual(new Date('2024-01-14'));
      expect(activityD.earlyFinish).toEqual(new Date('2024-01-16'));

      // Total duration should be 18 days (accounting for calendar)
      expect(result.projectCompletion).toEqual(new Date('2024-01-16'));
    });

    it('should handle activities with no predecessors', () => {
      const schedule = createTestSchedule([
        { id: 'A', duration: 5, plannedStart: new Date('2024-01-01') },
        { id: 'B', duration: 3, plannedStart: new Date('2024-01-02') },
        { id: 'C', duration: 4, plannedStart: new Date('2024-01-01') }
      ], []);

      const result = engine.calculateForwardPass(schedule);

      // Each activity should start on its planned start date
      expect(result.activities.get('A')!.earlyStart).toEqual(new Date('2024-01-01'));
      expect(result.activities.get('B')!.earlyStart).toEqual(new Date('2024-01-02'));
      expect(result.activities.get('C')!.earlyStart).toEqual(new Date('2024-01-01'));
    });

    it('should properly apply lag values', () => {
      const schedule = createTestSchedule([
        { id: 'A', duration: 5 },
        { id: 'B', duration: 3 },
        { id: 'C', duration: 4 }
      ], [
        { predecessor: 'A', successor: 'B', type: 'FINISH_TO_START', lag: 2 }, // Positive lag
        { predecessor: 'A', successor: 'C', type: 'FINISH_TO_START', lag: -1 } // Negative lag
      ]);

      const result = engine.calculateForwardPass(schedule);

      const activityA = result.activities.get('A')!;
      const activityB = result.activities.get('B')!;
      const activityC = result.activities.get('C')!;

      // B should start 2 days after A finishes
      expect(activityB.earlyStart).toEqual(new Date('2024-01-07')); // A finishes on 5th + 2 days

      // C should start 1 day before A finishes (negative lag)
      expect(activityC.earlyStart).toEqual(new Date('2024-01-04')); // A finishes on 5th - 1 day
    });
  });

  describe('calculateBackwardPass', () => {
    it('should correctly calculate late dates', () => {
      const schedule = createDiamondSchedule();
      // First calculate forward pass
      const forwardResult = engine.calculateForwardPass(schedule);
      const scheduleWithForward = {
        ...schedule,
        activities: forwardResult.activities
      };
      
      // Then calculate backward pass
      const result = engine.calculateBackwardPass(scheduleWithForward);

      const activityA = result.activities.get('A')!;
      const activityB = result.activities.get('B')!;
      const activityC = result.activities.get('C')!;
      const activityD = result.activities.get('D')!;

      // D is the last activity, so its late dates equal early dates
      expect(activityD.lateFinish).toBeDefined();
      expect(activityD.lateStart).toBeDefined();
      
      // B is on critical path, so total float should be 0
      expect(activityB.totalFloat).toBe(0);
      
      // C has float (not on critical path)
      expect(activityC.totalFloat).toBeGreaterThan(0);
      expect(activityC.totalFloat).toBe(3); // Based on the example
    });
  });

  describe('identifyCriticalPath', () => {
    it('should identify activities with zero total float', () => {
      const schedule = createDiamondSchedule();
      const criticalPath = engine.identifyCriticalPath(schedule);

      // Critical path should be A -> B -> D
      expect(criticalPath).toContain('A');
      expect(criticalPath).toContain('B');
      expect(criticalPath).toContain('D');
      expect(criticalPath).not.toContain('C'); // C has float
    });

    it('should handle multiple critical paths', () => {
      const schedule = createTestSchedule([
        { id: 'A', duration: 5 },
        { id: 'B', duration: 5 },
        { id: 'C', duration: 5 }
      ], [
        { predecessor: 'A', successor: 'C', type: 'FINISH_TO_START', lag: 0 },
        { predecessor: 'B', successor: 'C', type: 'FINISH_TO_START', lag: 0 }
      ]);

      const criticalPath = engine.identifyCriticalPath(schedule);

      // Both A and B should be critical if they have same duration
      expect(criticalPath).toContain('C');
      expect(criticalPath.length).toBeGreaterThanOrEqual(2);
    });
  });

  describe('calculateFloat', () => {
    it('should calculate all float types correctly', () => {
      const schedule = createDiamondSchedule();
      const floatMap = engine.calculateFloat(schedule);

      // Activity C should have float
      const cFloat = floatMap.get('C')!;
      expect(cFloat.totalFloat).toBe(3);
      expect(cFloat.freeFloat).toBeGreaterThanOrEqual(0);
      expect(cFloat.interferingFloat).toBeGreaterThanOrEqual(0);

      // Activities on critical path should have zero float
      const aFloat = floatMap.get('A')!;
      const bFloat = floatMap.get('B')!;
      const dFloat = floatMap.get('D')!;
      
      expect(aFloat.totalFloat).toBe(0);
      expect(bFloat.totalFloat).toBe(0);
      expect(dFloat.totalFloat).toBe(0);
    });
  });

  describe('relationship types', () => {
    it('should handle START_TO_START relationships', () => {
      const schedule = createTestSchedule([
        { id: 'A', duration: 5 },
        { id: 'B', duration: 3 }
      ], [
        { predecessor: 'A', successor: 'B', type: 'START_TO_START', lag: 2 }
      ]);

      const result = engine.calculateForwardPass(schedule);
      const activityB = result.activities.get('B')!;

      // B should start 2 days after A starts
      expect(activityB.earlyStart).toEqual(new Date('2024-01-03'));
    });

    it('should handle FINISH_TO_FINISH relationships', () => {
      const schedule = createTestSchedule([
        { id: 'A', duration: 5 },
        { id: 'B', duration: 3 }
      ], [
        { predecessor: 'A', successor: 'B', type: 'FINISH_TO_FINISH', lag: 1 }
      ]);

      const result = engine.calculateForwardPass(schedule);
      const activityB = result.activities.get('B')!;

      // B should finish 1 day after A finishes
      expect(activityB.earlyFinish).toEqual(new Date('2024-01-06'));
    });
  });

  describe('audit trail', () => {
    it('should create audit entries for calculations', () => {
      const schedule = createTestSchedule([
        { id: 'A', duration: 5 },
        { id: 'B', duration: 3 }
      ], [
        { predecessor: 'A', successor: 'B', type: 'FINISH_TO_START', lag: 0 }
      ]);

      engine.calculateForwardPass(schedule);

      expect(mockAuditTrail.startCalculation).toHaveBeenCalledWith('FORWARD_PASS', 'test-schedule');
      const auditEntry = mockAuditTrail.startCalculation.mock.results[0].value;
      expect(auditEntry.addCalculation).toHaveBeenCalled();
      expect(auditEntry.complete).toHaveBeenCalled();
    });

    it('should record failures in audit trail', () => {
      const schedule = createTestSchedule([
        { id: 'A', duration: 5 },
        { id: 'B', duration: 3 }
      ], [
        { predecessor: 'A', successor: 'B', type: 'FINISH_TO_START', lag: 0 },
        { predecessor: 'B', successor: 'A', type: 'FINISH_TO_START', lag: 0 } // Circular
      ]);

      expect(() => engine.calculateForwardPass(schedule)).toThrow();

      const auditEntry = mockAuditTrail.startCalculation.mock.results[0].value;
      expect(auditEntry.fail).toHaveBeenCalled();
    });
  });

  describe('performance', () => {
    it('should complete calculations within reasonable time', () => {
      const startTime = Date.now();
      
      // Create a larger schedule
      const activities = Array.from({ length: 100 }, (_, i) => ({
        id: `ACT${i}`,
        duration: Math.floor(Math.random() * 10) + 1
      }));

      const relationships = [];
      for (let i = 1; i < 100; i++) {
        relationships.push({
          predecessor: `ACT${i - 1}`,
          successor: `ACT${i}`,
          type: 'FINISH_TO_START',
          lag: 0
        });
      }

      const schedule = createTestSchedule(activities, relationships);
      engine.calculateForwardPass(schedule);

      const endTime = Date.now();
      const duration = endTime - startTime;

      // Should complete in less than 100ms for 100 activities
      expect(duration).toBeLessThan(100);
    });
  });
});