import { Schedule, CalculationSnapshot, ScheduleState, ActivityState } from '@/types/analysis';
import { SnapshotService, SnapshotComparison } from './interface';
import { createHash } from 'crypto';

export class SnapshotServiceImpl implements SnapshotService {
  async capture(
    schedule: Schedule,
    stage: 'PRE_IMPACT' | 'FRAGNET_INSERTED' | 'POST_IMPACT'
  ): Promise<CalculationSnapshot> {
    // Extract schedule state
    const scheduleState = this.extractScheduleState(schedule);
    
    // Identify critical path
    const criticalPath = this.extractCriticalPath(schedule);
    
    // Find completion date
    const completionDate = this.findCompletionDate(schedule);
    
    // Generate checksum for integrity
    const checksum = this.generateChecksum({
      stage,
      scheduleState,
      criticalPath,
      completionDate
    });

    return {
      timestamp: new Date(),
      stage,
      scheduleState,
      criticalPath,
      completionDate,
      checksum
    };
  }

  compare(
    before: CalculationSnapshot,
    after: CalculationSnapshot
  ): SnapshotComparison {
    const completionDateChange = Math.ceil(
      (after.completionDate.getTime() - before.completionDate.getTime()) / 
      (1000 * 60 * 60 * 24)
    );

    const criticalPathChanged = !this.arraysEqual(
      before.criticalPath,
      after.criticalPath
    );

    const beforeActivities = Object.keys(before.scheduleState.activities).length;
    const afterActivities = Object.keys(after.scheduleState.activities).length;
    const activitiesChanged = afterActivities - beforeActivities;

    const totalFloatChange = after.scheduleState.totalFloat - before.scheduleState.totalFloat;

    return {
      completionDateChange,
      criticalPathChanged,
      activitiesChanged,
      totalFloatChange
    };
  }

  private extractScheduleState(schedule: Schedule): ScheduleState {
    const activities: Record<string, ActivityState> = {};
    let totalFloat = 0;
    let criticalPathLength = 0;

    for (const [activityId, activity] of schedule.activities) {
      activities[activityId] = {
        earlyStart: activity.earlyStart || activity.startDate,
        earlyFinish: activity.earlyFinish || activity.endDate,
        lateStart: activity.lateStart || activity.startDate,
        lateFinish: activity.lateFinish || activity.endDate,
        totalFloat: activity.totalFloat || 0,
        isCritical: activity.isCritical || activity.totalFloat === 0
      };

      totalFloat += activity.totalFloat || 0;
      
      if (activity.isCritical || activity.totalFloat === 0) {
        criticalPathLength += activity.duration || 0;
      }
    }

    return {
      activities,
      totalFloat,
      criticalPathLength
    };
  }

  private extractCriticalPath(schedule: Schedule): string[] {
    const criticalActivities: string[] = [];

    for (const [activityId, activity] of schedule.activities) {
      if (activity.isCritical || activity.totalFloat === 0) {
        criticalActivities.push(activityId);
      }
    }

    // Sort by early start date
    criticalActivities.sort((a, b) => {
      const actA = schedule.activities.get(a)!;
      const actB = schedule.activities.get(b)!;
      const startA = actA.earlyStart || actA.startDate;
      const startB = actB.earlyStart || actB.startDate;
      return startA.getTime() - startB.getTime();
    });

    return criticalActivities;
  }

  private findCompletionDate(schedule: Schedule): Date {
    let latestDate = new Date(0);

    for (const activity of schedule.activities.values()) {
      const finish = activity.earlyFinish || activity.endDate;
      if (finish > latestDate) {
        latestDate = finish;
      }
    }

    return latestDate;
  }

  private generateChecksum(data: any): string {
    const jsonString = JSON.stringify(data, this.replacer);
    return createHash('sha256').update(jsonString).digest('hex');
  }

  private replacer(key: string, value: any): any {
    // Convert dates to ISO strings for consistent hashing
    if (value instanceof Date) {
      return value.toISOString();
    }
    // Convert Maps to objects
    if (value instanceof Map) {
      return Object.fromEntries(value);
    }
    return value;
  }

  private arraysEqual(a: string[], b: string[]): boolean {
    if (a.length !== b.length) return false;
    
    const sortedA = [...a].sort();
    const sortedB = [...b].sort();
    
    for (let i = 0; i < sortedA.length; i++) {
      if (sortedA[i] !== sortedB[i]) return false;
    }
    
    return true;
  }
}