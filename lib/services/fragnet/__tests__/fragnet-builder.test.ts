import { FragnetBuilderImpl } from '../index';
import { DelayEvent, Schedule, Activity } from '@/types/analysis';
import { createMockLogger } from '../../cpm/__tests__/mocks';
import { CalendarServiceImpl } from '../../calendar';

describe('FragnetBuilder', () => {
  let builder: FragnetBuilderImpl;
  let mockLogger: ReturnType<typeof createMockLogger>;
  let calendarService: CalendarServiceImpl;

  beforeEach(() => {
    mockLogger = createMockLogger();
    calendarService = new CalendarServiceImpl();
    builder = new FragnetBuilderImpl(mockLogger, calendarService);
  });

  const createTestSchedule = (): Schedule => {
    const activities = new Map<string, Activity>();
    
    // Create a simple schedule: A -> B -> C, with D running in parallel
    activities.set('A', {
      id: 'A',
      taskCode: 'A',
      name: 'Activity A',
      startDate: new Date('2024-01-01'),
      endDate: new Date('2024-01-05'),
      plannedStart: new Date('2024-01-01'),
      plannedFinish: new Date('2024-01-05'),
      duration: 5,
      totalFloat: 0,
      isCritical: true,
      calendarId: 'default'
    });

    activities.set('B', {
      id: 'B',
      taskCode: 'B', 
      name: 'Activity B',
      startDate: new Date('2024-01-06'),
      endDate: new Date('2024-01-15'),
      plannedStart: new Date('2024-01-06'),
      plannedFinish: new Date('2024-01-15'),
      duration: 10,
      totalFloat: 0,
      isCritical: true,
      calendarId: 'default'
    });

    activities.set('C', {
      id: 'C',
      taskCode: 'C',
      name: 'Activity C',
      startDate: new Date('2024-01-16'),
      endDate: new Date('2024-01-20'),
      plannedStart: new Date('2024-01-16'),
      plannedFinish: new Date('2024-01-20'),
      duration: 5,
      totalFloat: 0,
      isCritical: true,
      calendarId: 'default'
    });

    activities.set('D', {
      id: 'D',
      taskCode: 'D',
      name: 'Activity D',
      startDate: new Date('2024-01-01'),
      endDate: new Date('2024-01-10'),
      plannedStart: new Date('2024-01-01'),
      plannedFinish: new Date('2024-01-10'),
      duration: 10,
      totalFloat: 5,
      isCritical: false,
      calendarId: 'default'
    });

    return {
      id: 'test-schedule',
      projectName: 'Test Project',
      dataDate: new Date('2024-01-01'),
      activities,
      relationships: [
        {
          id: 'rel1',
          predecessorId: 'A',
          successorId: 'B',
          type: 'FS' as any,
          lag: 0
        },
        {
          id: 'rel2',
          predecessorId: 'B',
          successorId: 'C',
          type: 'FS' as any,
          lag: 0
        }
      ],
      calendars: new Map([
        ['default', {
          id: 'default',
          name: 'Default Calendar',
          workingDays: [1, 2, 3, 4, 5],
          holidays: [],
          exceptions: []
        }]
      ]),
      metadata: {
        createdDate: new Date(),
        lastModifiedDate: new Date(),
        version: '1.0',
        source: 'OTHER'
      }
    };
  };

  describe('buildFragnet', () => {
    it('should build a simple fragnet for single activity delay', async () => {
      const schedule = createTestSchedule();
      const delayEvent: DelayEvent = {
        id: 'delay1',
        description: 'Equipment breakdown',
        startDate: new Date('2024-01-10'),
        endDate: new Date('2024-01-12'),
        impactedActivityIds: ['B'],
        responsibilityType: 'CONTRACTOR',
        sourceDocuments: []
      };

      const fragnet = await builder.buildFragnet(delayEvent, schedule);

      expect(fragnet).toBeDefined();
      expect(fragnet.activities.length).toBeGreaterThan(0);
      expect(fragnet.relationships.length).toBeGreaterThan(0);
      expect(fragnet.insertionPoint).toBe('B');

      // Should have at least one delay activity
      const delayActivity = fragnet.activities.find(a => a.id.includes('DELAY_'));
      expect(delayActivity).toBeDefined();
      expect(delayActivity!.duration).toBe(3); // 3 days delay
    });

    it('should build fragnet with milestones for multiple impacted activities', async () => {
      const schedule = createTestSchedule();
      const delayEvent: DelayEvent = {
        id: 'delay2',
        description: 'Client design change',
        startDate: new Date('2024-01-08'),
        endDate: new Date('2024-01-14'),
        impactedActivityIds: ['B', 'D'],
        responsibilityType: 'CLIENT',
        sourceDocuments: []
      };

      const fragnet = await builder.buildFragnet(delayEvent, schedule);

      // Should have start and finish milestones
      const startMilestone = fragnet.activities.find(a => a.name.includes('Delay Start'));
      const finishMilestone = fragnet.activities.find(a => a.name.includes('Delay Complete'));
      
      expect(startMilestone).toBeDefined();
      expect(finishMilestone).toBeDefined();
      expect(startMilestone!.duration).toBe(0); // Milestone
      expect(finishMilestone!.duration).toBe(0); // Milestone
    });

    it('should handle parallel activities correctly', async () => {
      const schedule = createTestSchedule();
      const delayEvent: DelayEvent = {
        id: 'delay3',
        description: 'Weather delay',
        startDate: new Date('2024-01-05'),
        endDate: new Date('2024-01-07'),
        impactedActivityIds: ['A', 'D'], // Parallel activities
        responsibilityType: 'NEUTRAL',
        sourceDocuments: []
      };

      const fragnet = await builder.buildFragnet(delayEvent, schedule);

      // Should recognize parallel structure
      expect(fragnet.activities.length).toBeGreaterThanOrEqual(3); // Start, delay, finish milestones
    });

    it('should handle sequential activities correctly', async () => {
      const schedule = createTestSchedule();
      const delayEvent: DelayEvent = {
        id: 'delay4',
        description: 'Permit delay',
        startDate: new Date('2024-01-10'),
        endDate: new Date('2024-01-15'),
        impactedActivityIds: ['B', 'C'], // Sequential activities
        responsibilityType: 'NEUTRAL',
        sourceDocuments: []
      };

      const fragnet = await builder.buildFragnet(delayEvent, schedule);

      expect(fragnet).toBeDefined();
      expect(fragnet.activities.length).toBeGreaterThan(0);
    });

    it('should throw error for non-existent impacted activities', async () => {
      const schedule = createTestSchedule();
      const delayEvent: DelayEvent = {
        id: 'delay5',
        description: 'Invalid delay',
        startDate: new Date('2024-01-10'),
        endDate: new Date('2024-01-12'),
        impactedActivityIds: ['X', 'Y'], // Non-existent
        responsibilityType: 'CONTRACTOR',
        sourceDocuments: []
      };

      await expect(builder.buildFragnet(delayEvent, schedule))
        .rejects.toThrow('No valid impacted activities found');
    });
  });

  describe('validateFragnet', () => {
    it('should validate a valid fragnet', () => {
      const schedule = createTestSchedule();
      const fragnet = {
        id: 'test-fragnet',
        activities: [{
          id: 'DELAY_1',
          taskCode: 'DELAY_1',
          name: 'Test Delay',
          startDate: new Date('2024-01-10'),
          endDate: new Date('2024-01-12'),
          plannedStart: new Date('2024-01-10'),
          plannedFinish: new Date('2024-01-12'),
          duration: 3,
          totalFloat: 0,
          isCritical: true
        }],
        relationships: [{
          id: 'rel_delay_1',
          predecessorId: 'A',
          successorId: 'DELAY_1',
          type: 'FS' as any,
          lag: 0
        }],
        insertionPoint: 'B'
      };

      const result = builder.validateFragnet(fragnet, schedule);

      expect(result.isValid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('should detect duplicate activity IDs', () => {
      const schedule = createTestSchedule();
      const fragnet = {
        id: 'test-fragnet',
        activities: [{
          id: 'A', // Duplicate!
          taskCode: 'A',
          name: 'Duplicate Activity',
          startDate: new Date('2024-01-10'),
          endDate: new Date('2024-01-12'),
          duration: 3,
          totalFloat: 0,
          isCritical: true
        }],
        relationships: [],
        insertionPoint: 'B'
      };

      const result = builder.validateFragnet(fragnet, schedule);

      expect(result.isValid).toBe(false);
      expect(result.errors).toContain('Activity ID A already exists in schedule');
    });

    it('should detect invalid relationships', () => {
      const schedule = createTestSchedule();
      const fragnet = {
        id: 'test-fragnet',
        activities: [{
          id: 'DELAY_1',
          taskCode: 'DELAY_1',
          name: 'Test Delay',
          startDate: new Date('2024-01-10'),
          endDate: new Date('2024-01-12'),
          duration: 3,
          totalFloat: 0,
          isCritical: true
        }],
        relationships: [{
          id: 'rel_invalid',
          predecessorId: 'INVALID_ID',
          successorId: 'DELAY_1',
          type: 'FS' as any,
          lag: 0
        }],
        insertionPoint: 'B'
      };

      const result = builder.validateFragnet(fragnet, schedule);

      expect(result.isValid).toBe(false);
      expect(result.errors).toContain('Relationship predecessor INVALID_ID not found');
    });

    it('should detect circular dependencies', () => {
      const schedule = createTestSchedule();
      const fragnet = {
        id: 'test-fragnet',
        activities: [{
          id: 'DELAY_1',
          taskCode: 'DELAY_1',
          name: 'Test Delay',
          startDate: new Date('2024-01-10'),
          endDate: new Date('2024-01-12'),
          duration: 3,
          totalFloat: 0,
          isCritical: true
        }],
        relationships: [
          {
            id: 'rel1',
            predecessorId: 'C',
            successorId: 'DELAY_1',
            type: 'FS' as any,
            lag: 0
          },
          {
            id: 'rel2',
            predecessorId: 'DELAY_1',
            successorId: 'A', // Creates cycle: A->B->C->DELAY_1->A
            type: 'FS' as any,
            lag: 0
          }
        ],
        insertionPoint: 'B'
      };

      const result = builder.validateFragnet(fragnet, schedule);

      expect(result.isValid).toBe(false);
      expect(result.errors).toContain('Fragnet would create circular dependencies in schedule');
    });

    it('should warn about activities before data date', () => {
      const schedule = createTestSchedule();
      const fragnet = {
        id: 'test-fragnet',
        activities: [{
          id: 'DELAY_1',
          taskCode: 'DELAY_1',
          name: 'Test Delay',
          startDate: new Date('2023-12-15'), // Before data date
          endDate: new Date('2023-12-20'),
          plannedStart: new Date('2023-12-15'),
          plannedFinish: new Date('2023-12-20'),
          duration: 6,
          totalFloat: 0,
          isCritical: true
        }],
        relationships: [],
        insertionPoint: 'A'
      };

      const result = builder.validateFragnet(fragnet, schedule);

      expect(result.isValid).toBe(true); // Warning, not error
      expect(result.warnings).toContain('Activity DELAY_1 starts before data date');
    });
  });

  describe('fragnet structure determination', () => {
    it('should create appropriate structure for concurrent delays', async () => {
      const schedule = createTestSchedule();
      const delayEvent: DelayEvent = {
        id: 'concurrent1',
        description: 'Concurrent delay affecting multiple paths',
        startDate: new Date('2024-01-08'),
        endDate: new Date('2024-01-12'),
        impactedActivityIds: ['B', 'D'], // Different paths
        responsibilityType: 'CONCURRENT',
        sourceDocuments: []
      };

      const fragnet = await builder.buildFragnet(delayEvent, schedule);

      // Should handle concurrent delays appropriately
      expect(fragnet.activities.length).toBeGreaterThan(0);
      expect(fragnet.relationships.length).toBeGreaterThan(0);
    });
  });
});