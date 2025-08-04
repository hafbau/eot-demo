import { 
  Activity, 
  Schedule, 
  ScheduleCalculationResult, 
  FloatValues,
  Relationship,
  RelationshipType,
  AuditEntry,
  CalculationAudit
} from '@/types/analysis';
import { CPMEngine } from './interface';
import { CalendarService } from '../calendar/interface';
import { AuditTrail } from '../audit/interface';
import { Logger, Trace } from '../observability/interface';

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
        
        let earlyStart = activity.plannedStart || activity.startDate;
        
        // Calculate early start based on predecessors
        for (const pred of predecessors) {
          const predActivity = calculatedActivities.get(pred.predecessorId)!;
          if (!predActivity) continue;

          const relationshipDate = this.calculateRelationshipDate(
            predActivity,
            pred,
            schedule
          );

          // Handle different relationship types
          if (pred.type === RelationshipType.FINISH_TO_FINISH || 
              pred.type === RelationshipType.START_TO_FINISH) {
            // For FF and SF, we need to back-calculate the start date
            const duration = activity.remainingDuration || activity.duration || 0;
            const calendar = schedule.calendars.get(activity.calendarId || 'default') || this.getDefaultCalendar();
            const calculatedStart = this.calendarService.addWorkingDays(
              relationshipDate,
              -(duration - 1),
              calendar
            );
            if (calculatedStart > earlyStart) {
              earlyStart = calculatedStart;
            }
          } else {
            // For FS and SS, the relationship date is the start date
            if (relationshipDate > earlyStart) {
              earlyStart = relationshipDate;
            }
          }
        }

        // Calculate early finish
        const duration = activity.remainingDuration || activity.duration || 0;
        const calendar = schedule.calendars.get(activity.calendarId || 'default') || this.getDefaultCalendar();
        
        const earlyFinish = this.calendarService.addWorkingDays(
          earlyStart,
          duration - 1, // Duration includes start day
          calendar
        );

        const updatedActivity: Activity = {
          ...activity,
          earlyStart,
          earlyFinish
        };

        calculatedActivities.set(activityId, updatedActivity);
        
        // Audit each calculation
        const calcAudit: CalculationAudit = {
          activityId,
          calculation: 'EARLY_DATES',
          inputs: { 
            predecessors: predecessors.map(p => p.predecessorId), 
            duration,
            plannedStart: activity.plannedStart || activity.startDate
          },
          outputs: { earlyStart, earlyFinish },
          timestamp: new Date()
        };
        auditEntry.addCalculation(calcAudit);
      }

      const result: ScheduleCalculationResult = {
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

  calculateBackwardPass(schedule: Schedule): ScheduleCalculationResult {
    const trace = this.logger.startTrace('CPMEngine.calculateBackwardPass');
    const auditEntry = this.auditTrail.startCalculation('BACKWARD_PASS', schedule.id);

    try {
      // Reverse topological sort for backward pass
      const sortedActivities = this.topologicalSort(schedule).reverse();
      const calculatedActivities = new Map<string, Activity>(schedule.activities);
      
      // Find project completion date (latest early finish)
      const projectCompletion = this.findProjectCompletion(schedule.activities);

      // Initialize activities without successors
      for (const [activityId, activity] of schedule.activities) {
        const successors = this.getSuccessors(activityId, schedule);
        if (successors.length === 0) {
          const updatedActivity: Activity = {
            ...activity,
            lateFinish: projectCompletion,
            lateStart: this.calendarService.addWorkingDays(
              projectCompletion,
              -(activity.remainingDuration || activity.duration || 1) + 1,
              schedule.calendars.get(activity.calendarId || 'default') || this.getDefaultCalendar()
            )
          };
          calculatedActivities.set(activityId, updatedActivity);
        }
      }

      // Calculate late dates for remaining activities
      for (const activityId of sortedActivities) {
        const activity = calculatedActivities.get(activityId)!;
        const successors = this.getSuccessors(activityId, schedule);
        
        if (successors.length === 0) continue; // Already calculated
        
        let lateFinish = projectCompletion;
        
        // Calculate late finish based on successors
        for (const succ of successors) {
          const succActivity = calculatedActivities.get(succ.successorId)!;
          if (!succActivity || !succActivity.lateStart) continue;

          const relationshipDate = this.calculateReverseRelationshipDate(
            activity,
            succActivity,
            succ,
            schedule
          );

          if (relationshipDate < lateFinish) {
            lateFinish = relationshipDate;
          }
        }

        // Calculate late start
        const duration = activity.remainingDuration || activity.duration || 0;
        const calendar = schedule.calendars.get(activity.calendarId || 'default') || this.getDefaultCalendar();
        
        const lateStart = this.calendarService.addWorkingDays(
          lateFinish,
          -(duration - 1),
          calendar
        );

        const updatedActivity: Activity = {
          ...activity,
          lateStart,
          lateFinish,
          totalFloat: this.calculateTotalFloat(activity, lateStart, lateFinish)
        };

        calculatedActivities.set(activityId, updatedActivity);
        
        // Audit calculation
        const calcAudit: CalculationAudit = {
          activityId,
          calculation: 'LATE_DATES',
          inputs: { 
            successors: successors.map(s => s.successorId), 
            duration,
            projectCompletion
          },
          outputs: { lateStart, lateFinish, totalFloat: updatedActivity.totalFloat },
          timestamp: new Date()
        };
        auditEntry.addCalculation(calcAudit);
      }

      const result: ScheduleCalculationResult = {
        activities: calculatedActivities,
        projectCompletion,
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

  identifyCriticalPath(schedule: Schedule): string[] {
    // Create a new schedule with forward pass results
    const forwardPassResult = this.calculateForwardPass(schedule);
    const scheduleWithForward = {
      ...schedule,
      activities: forwardPassResult.activities
    };
    
    // Calculate backward pass on the schedule with forward pass results
    const backwardPassResult = this.calculateBackwardPass(scheduleWithForward);
    
    const criticalActivities: string[] = [];
    
    for (const [activityId, activity] of backwardPassResult.activities) {
      // An activity is critical if total float is 0
      if (activity.totalFloat === 0) {
        criticalActivities.push(activityId);
      }
    }

    // Sort critical activities by early start date
    criticalActivities.sort((a, b) => {
      const actA = backwardPassResult.activities.get(a)!;
      const actB = backwardPassResult.activities.get(b)!;
      return (actA.earlyStart?.getTime() || 0) - (actB.earlyStart?.getTime() || 0);
    });

    return criticalActivities;
  }

  calculateFloat(schedule: Schedule): Map<string, FloatValues> {
    const floatMap = new Map<string, FloatValues>();
    
    // First calculate forward pass
    const forwardPassResult = this.calculateForwardPass(schedule);
    const scheduleWithForward = {
      ...schedule,
      activities: forwardPassResult.activities
    };
    
    // Then calculate backward pass on the schedule with forward pass results
    const backwardPassResult = this.calculateBackwardPass(scheduleWithForward);
    
    for (const [activityId, activity] of backwardPassResult.activities) {
      const totalFloat = activity.totalFloat || 0;
      
      const freeFloat = this.calculateFreeFloat(
        activity,
        activityId,
        backwardPassResult.activities,
        schedule
      );
      
      const interferingFloat = totalFloat - freeFloat;
      
      floatMap.set(activityId, {
        totalFloat,
        freeFloat,
        interferingFloat: Math.max(0, interferingFloat)
      });
    }
    
    return floatMap;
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
      const predList = adjList.get(rel.predecessorId);
      if (predList) {
        predList.push(rel.successorId);
      }
      inDegree.set(rel.successorId, (inDegree.get(rel.successorId) || 0) + 1);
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
      
      const successors = adjList.get(current) || [];
      successors.forEach(successor => {
        const newDegree = (inDegree.get(successor) || 0) - 1;
        inDegree.set(successor, newDegree);
        if (newDegree === 0) {
          queue.push(successor);
        }
      });
    }

    if (sorted.length !== schedule.activities.size) {
      throw new Error('Schedule contains circular dependencies');
    }

    return sorted;
  }

  private getPredecessors(activityId: string, schedule: Schedule): Relationship[] {
    return schedule.relationships.filter(rel => rel.successorId === activityId);
  }

  private getSuccessors(activityId: string, schedule: Schedule): Relationship[] {
    return schedule.relationships.filter(rel => rel.predecessorId === activityId);
  }

  private calculateRelationshipDate(
    predecessor: Activity,
    relationship: Relationship,
    schedule: Schedule
  ): Date {
    const calendar = schedule.calendars.get(predecessor.calendarId || 'default') || this.getDefaultCalendar();
    
    let baseDate: Date;
    
    switch (relationship.type) {
      case RelationshipType.FINISH_TO_START:
        // Successor starts after predecessor finishes
        baseDate = predecessor.earlyFinish!;
        break;
      case RelationshipType.START_TO_START:
        // Successor starts when predecessor starts
        baseDate = predecessor.earlyStart!;
        break;
      case RelationshipType.FINISH_TO_FINISH:
        // This returns the date when successor should finish
        // We'll need to back-calculate the start date based on successor duration
        baseDate = predecessor.earlyFinish!;
        break;
      case RelationshipType.START_TO_FINISH:
        // Successor finishes when predecessor starts
        // We'll need to back-calculate the start date based on successor duration
        baseDate = predecessor.earlyStart!;
        break;
      default:
        baseDate = predecessor.earlyFinish!;
    }

    // Apply lag (positive or negative)
    if (relationship.lag !== 0) {
      baseDate = this.calendarService.addWorkingDays(baseDate, relationship.lag, calendar);
    }

    return baseDate;
  }

  private calculateReverseRelationshipDate(
    predecessor: Activity,
    successor: Activity,
    relationship: Relationship,
    schedule: Schedule
  ): Date {
    const calendar = schedule.calendars.get(successor.calendarId || 'default') || this.getDefaultCalendar();
    
    let baseDate: Date;
    
    switch (relationship.type) {
      case RelationshipType.FINISH_TO_START:
        baseDate = successor.lateStart!;
        break;
      case RelationshipType.START_TO_START:
        baseDate = successor.lateStart!;
        break;
      case RelationshipType.FINISH_TO_FINISH:
        baseDate = successor.lateFinish!;
        break;
      case RelationshipType.START_TO_FINISH:
        baseDate = successor.lateFinish!;
        break;
      default:
        baseDate = successor.lateStart!;
    }

    // Apply lag in reverse
    if (relationship.lag !== 0) {
      baseDate = this.calendarService.addWorkingDays(baseDate, -relationship.lag, calendar);
    }

    return baseDate;
  }

  private calculateTotalFloat(
    activity: Activity,
    lateStart: Date,
    lateFinish: Date
  ): number {
    if (!activity.earlyStart || !activity.earlyFinish) {
      return 0;
    }

    // Total float = Late Start - Early Start (in working days)
    const startDiff = Math.floor((lateStart.getTime() - activity.earlyStart.getTime()) / (1000 * 60 * 60 * 24));
    return Math.max(0, startDiff);
  }

  private calculateFreeFloat(
    activity: Activity,
    activityId: string,
    allActivities: Map<string, Activity>,
    schedule: Schedule
  ): number {
    const successors = this.getSuccessors(activityId, schedule);
    
    if (successors.length === 0) {
      // No successors means free float equals total float
      return activity.totalFloat || 0;
    }

    let minFloat = activity.totalFloat || 0;

    for (const succ of successors) {
      const successor = allActivities.get(succ.successorId);
      if (!successor || !successor.earlyStart || !activity.earlyFinish) continue;

      const slack = Math.floor(
        (successor.earlyStart.getTime() - activity.earlyFinish.getTime()) / (1000 * 60 * 60 * 24)
      );

      minFloat = Math.min(minFloat, Math.max(0, slack - succ.lag));
    }

    return minFloat;
  }

  private findProjectCompletion(activities: Map<string, Activity>): Date {
    let latestFinish = new Date(0);
    
    for (const activity of activities.values()) {
      const finish = activity.earlyFinish || activity.endDate;
      if (finish > latestFinish) {
        latestFinish = finish;
      }
    }
    
    return latestFinish;
  }

  private getDefaultCalendar() {
    // Default 5-day work week
    return {
      id: 'default',
      name: 'Default Calendar',
      workingDays: [1, 2, 3, 4, 5],
      holidays: [],
      exceptions: []
    };
  }
}