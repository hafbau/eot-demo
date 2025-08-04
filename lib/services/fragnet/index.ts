import { 
  Activity, 
  DelayEvent, 
  DelayFragnet, 
  Schedule, 
  Relationship,
  RelationshipType,
  Constraint
} from '@/types/analysis';
import { FragnetBuilder, FragnetValidationResult, FragnetOptions } from './interface';
import { Logger } from '../observability/interface';
import { CalendarService } from '../calendar/interface';

export class FragnetBuilderImpl implements FragnetBuilder {
  private readonly defaultOptions: FragnetOptions = {
    linkingStrategy: 'PARALLEL',
    createMilestones: true,
    activityPrefix: 'DELAY_',
    defaultCalendarId: 'default'
  };

  constructor(
    private readonly logger: Logger,
    private readonly calendarService: CalendarService,
    private readonly options?: Partial<FragnetOptions>
  ) {
    if (options) {
      this.defaultOptions = { ...this.defaultOptions, ...options };
    }
  }

  async buildFragnet(delayEvent: DelayEvent, schedule: Schedule): Promise<DelayFragnet> {
    this.logger.info('Building fragnet for delay event', {
      delayEventId: delayEvent.id,
      impactedActivities: delayEvent.impactedActivityIds.length,
      delayDuration: this.calculateDelayDuration(delayEvent)
    });

    try {
      // Analyze impacted activities
      const impactedActivities = this.getImpactedActivities(
        delayEvent.impactedActivityIds, 
        schedule
      );

      if (impactedActivities.length === 0) {
        throw new Error('No valid impacted activities found in schedule');
      }

      // Determine fragnet structure based on delay characteristics
      const fragnetStructure = this.determineFragnetStructure(
        delayEvent,
        impactedActivities,
        schedule
      );

      // Create delay activities
      const delayActivities = this.createDelayActivities(
        delayEvent,
        fragnetStructure,
        schedule
      );

      // Create relationships within fragnet and to existing activities
      const relationships = this.createFragnetRelationships(
        delayActivities,
        impactedActivities,
        fragnetStructure,
        schedule
      );

      // Determine insertion point
      const insertionPoint = this.findBestInsertionPoint(
        impactedActivities,
        schedule
      );

      const fragnet: DelayFragnet = {
        id: `FRAGNET_${delayEvent.id}`,
        activities: delayActivities,
        relationships,
        insertionPoint
      };

      // Validate the fragnet before returning
      const validation = this.validateFragnet(fragnet, schedule);
      if (!validation.isValid) {
        throw new Error(`Invalid fragnet: ${validation.errors.join(', ')}`);
      }

      if (validation.warnings.length > 0) {
        this.logger.warn('Fragnet validation warnings', {
          warnings: validation.warnings
        });
      }

      return fragnet;

    } catch (error) {
      this.logger.error('Failed to build fragnet', error, {
        delayEventId: delayEvent.id
      });
      throw error;
    }
  }

  validateFragnet(fragnet: DelayFragnet, schedule: Schedule): FragnetValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];

    // Check for duplicate activity IDs
    const existingIds = new Set(schedule.activities.keys());
    for (const activity of fragnet.activities) {
      if (existingIds.has(activity.id)) {
        errors.push(`Activity ID ${activity.id} already exists in schedule`);
      }
    }

    // Validate relationships
    const fragnetActivityIds = new Set(fragnet.activities.map(a => a.id));
    for (const rel of fragnet.relationships) {
      // Check if relationship references valid activities
      const predInFragnet = fragnetActivityIds.has(rel.predecessorId);
      const predInSchedule = schedule.activities.has(rel.predecessorId);
      const succInFragnet = fragnetActivityIds.has(rel.successorId);
      const succInSchedule = schedule.activities.has(rel.successorId);

      if (!predInFragnet && !predInSchedule) {
        errors.push(`Relationship predecessor ${rel.predecessorId} not found`);
      }
      if (!succInFragnet && !succInSchedule) {
        errors.push(`Relationship successor ${rel.successorId} not found`);
      }

      // At least one end of the relationship should be in the fragnet
      if (!predInFragnet && !succInFragnet) {
        warnings.push(`Relationship ${rel.id} does not connect to fragnet activities`);
      }
    }

    // Validate insertion point
    if (!schedule.activities.has(fragnet.insertionPoint)) {
      errors.push(`Insertion point activity ${fragnet.insertionPoint} not found in schedule`);
    }

    // Check for circular dependencies
    if (this.wouldCreateCircularDependency(fragnet, schedule)) {
      errors.push('Fragnet would create circular dependencies in schedule');
    }

    // Validate dates
    for (const activity of fragnet.activities) {
      if (activity.plannedStart && activity.plannedFinish) {
        if (activity.plannedStart > activity.plannedFinish) {
          errors.push(`Activity ${activity.id} has start date after finish date`);
        }
      }

      // Check against data date
      if (activity.plannedStart && activity.plannedStart < schedule.dataDate) {
        warnings.push(`Activity ${activity.id} starts before data date`);
      }
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings
    };
  }

  private calculateDelayDuration(delayEvent: DelayEvent): number {
    const start = new Date(delayEvent.startDate);
    const end = new Date(delayEvent.endDate);
    const diffTime = Math.abs(end.getTime() - start.getTime());
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays + 1; // Include both start and end dates
  }

  private getImpactedActivities(
    activityIds: string[], 
    schedule: Schedule
  ): Activity[] {
    const activities: Activity[] = [];
    
    for (const id of activityIds) {
      const activity = schedule.activities.get(id);
      if (activity) {
        activities.push(activity);
      } else {
        this.logger.warn('Impacted activity not found in schedule', { activityId: id });
      }
    }

    return activities;
  }

  private determineFragnetStructure(
    delayEvent: DelayEvent,
    impactedActivities: Activity[],
    schedule: Schedule
  ): FragnetStructure {
    // Analyze the relationship between impacted activities
    const areParallel = this.areActivitiesParallel(impactedActivities, schedule);
    const areSequential = this.areActivitiesSequential(impactedActivities, schedule);

    let strategy: 'PARALLEL' | 'SEQUENTIAL' | 'MIXED';
    
    if (areParallel && !areSequential) {
      strategy = 'PARALLEL';
    } else if (!areParallel && areSequential) {
      strategy = 'SEQUENTIAL';
    } else {
      strategy = 'MIXED';
    }

    // Determine if we need start/finish milestones
    const needsStartMilestone = impactedActivities.length > 1 && strategy !== 'SEQUENTIAL';
    const needsFinishMilestone = impactedActivities.length > 1;

    return {
      strategy,
      needsStartMilestone,
      needsFinishMilestone,
      delayDuration: this.calculateDelayDuration(delayEvent)
    };
  }

  private createDelayActivities(
    delayEvent: DelayEvent,
    structure: FragnetStructure,
    schedule: Schedule
  ): Activity[] {
    const activities: Activity[] = [];
    const calendar = schedule.calendars.get(this.defaultOptions.defaultCalendarId) || 
                    this.getDefaultCalendar();

    // Create start milestone if needed
    if (structure.needsStartMilestone) {
      activities.push(this.createMilestoneActivity(
        `${this.defaultOptions.activityPrefix}START_${delayEvent.id}`,
        `Delay Start - ${delayEvent.description}`,
        delayEvent.startDate
      ));
    }

    // Create main delay activity(ies)
    if (structure.strategy === 'PARALLEL') {
      // Single delay activity for all impacted work
      const delayActivity = this.createDelayActivity(
        `${this.defaultOptions.activityPrefix}${delayEvent.id}`,
        delayEvent.description,
        delayEvent.startDate,
        structure.delayDuration,
        calendar.id
      );
      activities.push(delayActivity);
    } else {
      // Multiple delay activities for different impacted areas
      delayEvent.impactedActivityIds.forEach((actId, index) => {
        const delayActivity = this.createDelayActivity(
          `${this.defaultOptions.activityPrefix}${delayEvent.id}_${index + 1}`,
          `${delayEvent.description} - Part ${index + 1}`,
          delayEvent.startDate,
          structure.delayDuration,
          calendar.id
        );
        activities.push(delayActivity);
      });
    }

    // Create finish milestone if needed
    if (structure.needsFinishMilestone) {
      const finishDate = this.calendarService.addWorkingDays(
        delayEvent.startDate,
        structure.delayDuration - 1,
        calendar
      );
      
      activities.push(this.createMilestoneActivity(
        `${this.defaultOptions.activityPrefix}FINISH_${delayEvent.id}`,
        `Delay Complete - ${delayEvent.description}`,
        finishDate
      ));
    }

    return activities;
  }

  private createDelayActivity(
    id: string,
    name: string,
    startDate: Date,
    duration: number,
    calendarId: string
  ): Activity {
    const endDate = new Date(startDate);
    endDate.setDate(endDate.getDate() + duration - 1);

    return {
      id,
      taskCode: id,
      name,
      startDate,
      endDate,
      plannedStart: startDate,
      plannedFinish: endDate,
      duration,
      originalDuration: duration,
      remainingDuration: duration,
      totalFloat: 0,
      isCritical: true, // Assume delay is critical
      calendarId,
      wbsCode: 'DELAY',
      activityCodes: {
        responsibility: 'DELAY',
        phase: 'IMPACT'
      }
    };
  }

  private createMilestoneActivity(
    id: string,
    name: string,
    date: Date
  ): Activity {
    return {
      id,
      taskCode: id,
      name,
      startDate: date,
      endDate: date,
      plannedStart: date,
      plannedFinish: date,
      duration: 0,
      originalDuration: 0,
      remainingDuration: 0,
      totalFloat: 0,
      isCritical: true,
      calendarId: this.defaultOptions.defaultCalendarId,
      wbsCode: 'MILESTONE'
    };
  }

  private createFragnetRelationships(
    delayActivities: Activity[],
    impactedActivities: Activity[],
    structure: FragnetStructure,
    schedule: Schedule
  ): Relationship[] {
    const relationships: Relationship[] = [];
    let relId = 0;

    // Internal fragnet relationships
    if (structure.needsStartMilestone && structure.needsFinishMilestone) {
      const startMilestone = delayActivities.find(a => a.name.includes('Delay Start'));
      const finishMilestone = delayActivities.find(a => a.name.includes('Delay Complete'));
      const mainActivities = delayActivities.filter(
        a => !a.name.includes('Delay Start') && !a.name.includes('Delay Complete')
      );

      // Connect start milestone to main activities
      mainActivities.forEach(activity => {
        relationships.push({
          id: `FRAG_REL_${relId++}`,
          predecessorId: startMilestone!.id,
          successorId: activity.id,
          type: RelationshipType.FINISH_TO_START,
          lag: 0
        });
      });

      // Connect main activities to finish milestone
      mainActivities.forEach(activity => {
        relationships.push({
          id: `FRAG_REL_${relId++}`,
          predecessorId: activity.id,
          successorId: finishMilestone!.id,
          type: RelationshipType.FINISH_TO_START,
          lag: 0
        });
      });
    }

    // External relationships to impacted activities
    impactedActivities.forEach((impactedActivity, index) => {
      // Find the corresponding delay activity
      let delayActivity: Activity | undefined;
      
      if (structure.strategy === 'PARALLEL') {
        delayActivity = delayActivities.find(a => 
          !a.name.includes('Delay Start') && !a.name.includes('Delay Complete')
        );
      } else {
        delayActivity = delayActivities[index + (structure.needsStartMilestone ? 1 : 0)];
      }

      if (delayActivity) {
        // Create relationship from delay to impacted activity
        relationships.push({
          id: `FRAG_REL_${relId++}`,
          predecessorId: delayActivity.id,
          successorId: impactedActivity.id,
          type: RelationshipType.FINISH_TO_START,
          lag: 0
        });

        // Find predecessors of impacted activity and redirect them to delay
        const predecessors = this.getPredecessorsOfActivity(impactedActivity.id, schedule);
        predecessors.forEach(pred => {
          relationships.push({
            id: `FRAG_REL_${relId++}`,
            predecessorId: pred.predecessorId,
            successorId: delayActivity.id,
            type: pred.type,
            lag: pred.lag
          });
        });
      }
    });

    return relationships;
  }

  private findBestInsertionPoint(
    impactedActivities: Activity[],
    schedule: Schedule
  ): string {
    // Find the earliest impacted activity as the insertion point
    let earliestActivity = impactedActivities[0];
    let earliestDate = earliestActivity.plannedStart || earliestActivity.startDate;

    impactedActivities.forEach(activity => {
      const activityStart = activity.plannedStart || activity.startDate;
      if (activityStart < earliestDate) {
        earliestDate = activityStart;
        earliestActivity = activity;
      }
    });

    return earliestActivity.id;
  }

  private areActivitiesParallel(activities: Activity[], schedule: Schedule): boolean {
    // Check if activities can run in parallel (no dependencies between them)
    for (let i = 0; i < activities.length; i++) {
      for (let j = i + 1; j < activities.length; j++) {
        if (this.hasPathBetween(activities[i].id, activities[j].id, schedule) ||
            this.hasPathBetween(activities[j].id, activities[i].id, schedule)) {
          return false;
        }
      }
    }
    return true;
  }

  private areActivitiesSequential(activities: Activity[], schedule: Schedule): boolean {
    // Check if all activities are in a single chain
    let sequentialCount = 0;
    
    for (let i = 0; i < activities.length; i++) {
      for (let j = 0; j < activities.length; j++) {
        if (i !== j && this.hasPathBetween(activities[i].id, activities[j].id, schedule)) {
          sequentialCount++;
        }
      }
    }

    // If sequential, there should be n-1 connections for n activities
    return sequentialCount === activities.length - 1;
  }

  private hasPathBetween(fromId: string, toId: string, schedule: Schedule): boolean {
    // BFS to check if there's a path between two activities
    const visited = new Set<string>();
    const queue = [fromId];

    while (queue.length > 0) {
      const current = queue.shift()!;
      
      if (current === toId) {
        return true;
      }

      if (visited.has(current)) {
        continue;
      }

      visited.add(current);

      // Get successors
      const successors = schedule.relationships
        .filter(rel => rel.predecessorId === current)
        .map(rel => rel.successorId);

      queue.push(...successors);
    }

    return false;
  }

  private getPredecessorsOfActivity(activityId: string, schedule: Schedule): Relationship[] {
    return schedule.relationships.filter(rel => rel.successorId === activityId);
  }

  private wouldCreateCircularDependency(fragnet: DelayFragnet, schedule: Schedule): boolean {
    // Create a temporary schedule with fragnet inserted
    const tempActivities = new Map(schedule.activities);
    fragnet.activities.forEach(act => tempActivities.set(act.id, act));

    const tempRelationships = [...schedule.relationships, ...fragnet.relationships];

    // Check for cycles using DFS
    const visited = new Set<string>();
    const recursionStack = new Set<string>();

    const hasCycle = (activityId: string): boolean => {
      visited.add(activityId);
      recursionStack.add(activityId);

      const successors = tempRelationships
        .filter(rel => rel.predecessorId === activityId)
        .map(rel => rel.successorId);

      for (const successor of successors) {
        if (!visited.has(successor)) {
          if (hasCycle(successor)) {
            return true;
          }
        } else if (recursionStack.has(successor)) {
          return true;
        }
      }

      recursionStack.delete(activityId);
      return false;
    };

    // Check all activities
    for (const activityId of tempActivities.keys()) {
      if (!visited.has(activityId)) {
        if (hasCycle(activityId)) {
          return true;
        }
      }
    }

    return false;
  }

  private getDefaultCalendar() {
    return {
      id: 'default',
      name: 'Default Calendar',
      workingDays: [1, 2, 3, 4, 5],
      holidays: [],
      exceptions: []
    };
  }
}

interface FragnetStructure {
  strategy: 'PARALLEL' | 'SEQUENTIAL' | 'MIXED';
  needsStartMilestone: boolean;
  needsFinishMilestone: boolean;
  delayDuration: number;
}