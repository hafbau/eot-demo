import { Activity, Schedule, Relationship, RelationshipType, Calendar } from '@/types/analysis';

export interface TestActivity {
  id: string;
  duration: number;
  plannedStart?: Date;
}

export interface TestRelationship {
  predecessor: string;
  successor: string;
  type: string;
  lag: number;
}

export function createTestSchedule(
  activities: TestActivity[],
  relationships: TestRelationship[]
): Schedule {
  const activityMap = new Map<string, Activity>();
  
  activities.forEach(act => {
    const startDate = act.plannedStart || new Date('2024-01-01');
    const endDate = new Date(startDate);
    endDate.setDate(endDate.getDate() + act.duration - 1);
    
    activityMap.set(act.id, {
      id: act.id,
      taskCode: act.id,
      name: `Activity ${act.id}`,
      startDate,
      endDate,
      plannedStart: startDate,
      plannedFinish: endDate,
      duration: act.duration,
      remainingDuration: act.duration,
      totalFloat: 0,
      isCritical: false,
      calendarId: 'default'
    });
  });

  const scheduleRelationships: Relationship[] = relationships.map((rel, index) => ({
    id: `rel-${index}`,
    predecessorId: rel.predecessor,
    successorId: rel.successor,
    type: RelationshipType[rel.type as keyof typeof RelationshipType],
    lag: rel.lag
  }));

  const defaultCalendar: Calendar = {
    id: 'default',
    name: 'Default Calendar',
    workingDays: [1, 2, 3, 4, 5],
    holidays: [],
    exceptions: []
  };

  return {
    id: 'test-schedule',
    projectName: 'Test Project',
    dataDate: new Date('2024-01-01'),
    activities: activityMap,
    relationships: scheduleRelationships,
    calendars: new Map([['default', defaultCalendar]]),
    metadata: {
      createdDate: new Date(),
      lastModifiedDate: new Date(),
      version: '1.0',
      source: 'OTHER'
    }
  };
}

export function createDiamondSchedule(): Schedule {
  // Creates a diamond-shaped network: A -> B,C -> D
  return createTestSchedule([
    { id: 'A', duration: 5 },
    { id: 'B', duration: 10 },
    { id: 'C', duration: 7 },
    { id: 'D', duration: 3 }
  ], [
    { predecessor: 'A', successor: 'B', type: 'FINISH_TO_START', lag: 0 },
    { predecessor: 'A', successor: 'C', type: 'FINISH_TO_START', lag: 0 },
    { predecessor: 'B', successor: 'D', type: 'FINISH_TO_START', lag: 0 },
    { predecessor: 'C', successor: 'D', type: 'FINISH_TO_START', lag: 0 }
  ]);
}

export function createComplexSchedule(): Schedule {
  // Creates a more complex network with multiple paths and relationship types
  return createTestSchedule([
    { id: 'START', duration: 0 }, // Milestone
    { id: 'A', duration: 5 },
    { id: 'B', duration: 8 },
    { id: 'C', duration: 6 },
    { id: 'D', duration: 4 },
    { id: 'E', duration: 7 },
    { id: 'F', duration: 3 },
    { id: 'END', duration: 0 } // Milestone
  ], [
    { predecessor: 'START', successor: 'A', type: 'FINISH_TO_START', lag: 0 },
    { predecessor: 'START', successor: 'B', type: 'FINISH_TO_START', lag: 0 },
    { predecessor: 'A', successor: 'C', type: 'FINISH_TO_START', lag: 2 }, // Positive lag
    { predecessor: 'B', successor: 'C', type: 'START_TO_START', lag: 3 },
    { predecessor: 'B', successor: 'D', type: 'FINISH_TO_START', lag: -1 }, // Negative lag
    { predecessor: 'C', successor: 'E', type: 'FINISH_TO_FINISH', lag: 0 },
    { predecessor: 'D', successor: 'E', type: 'FINISH_TO_START', lag: 0 },
    { predecessor: 'C', successor: 'F', type: 'START_TO_FINISH', lag: 0 },
    { predecessor: 'E', successor: 'END', type: 'FINISH_TO_START', lag: 0 },
    { predecessor: 'F', successor: 'END', type: 'FINISH_TO_START', lag: 0 }
  ]);
}