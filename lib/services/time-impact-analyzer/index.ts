import {
  Schedule,
  DelayEvent,
  ImpactResult,
  Activity,
  Relationship,
  CriticalPathChange,
  ConcurrentDelay,
  AffectedActivity,
  CalculationSnapshot,
  DelayFragnet
} from '@/types/analysis';
import { TimeImpactAnalyzer, AnalysisOptions, AnalysisProgress } from './interface';
import { CPMEngine } from '../cpm/interface';
import { FragnetBuilder } from '../fragnet/interface';
import { SnapshotService } from '../snapshot/interface';
import { Logger } from '../observability/interface';
import { AuditTrail } from '../audit/interface';
import { MetricsCollector } from '../observability/interface';
import { CalendarService } from '../calendar/interface';

export class TimeImpactAnalyzerImpl implements TimeImpactAnalyzer {
  private readonly defaultOptions: AnalysisOptions = {
    analyzeConcurrentDelays: true,
    detailedAudit: true
  };

  constructor(
    private readonly cpmEngine: CPMEngine,
    private readonly fragnetBuilder: FragnetBuilder,
    private readonly snapshotService: SnapshotService,
    private readonly logger: Logger,
    private readonly auditTrail: AuditTrail,
    private readonly metrics: MetricsCollector,
    private readonly calendarService: CalendarService,
    private readonly options?: Partial<AnalysisOptions>
  ) {
    if (options) {
      this.defaultOptions = { ...this.defaultOptions, ...options };
    }
  }

  async analyzeImpact(
    baselineSchedule: Schedule,
    updateSchedule: Schedule,
    delayEvent: DelayEvent,
    statusDate: Date
  ): Promise<ImpactResult> {
    const analysisId = this.generateAnalysisId();
    const span = this.metrics.startSpan('TimeImpactAnalysis', { analysisId });
    
    try {
      this.logger.info('Starting Time Impact Analysis', {
        analysisId,
        delayEventId: delayEvent.id,
        statusDate,
        baselineActivities: baselineSchedule.activities.size,
        updateActivities: updateSchedule.activities.size
      });

      this.reportProgress({
        stage: 'Initialization',
        percentComplete: 0
      });

      // Step 1: Create pre-impact snapshot
      const preImpactSchedule = await this.createPreImpactSchedule(
        baselineSchedule,
        updateSchedule,
        statusDate
      );
      
      this.reportProgress({
        stage: 'Creating pre-impact snapshot',
        percentComplete: 20
      });

      const preImpactSnapshot = await this.snapshotService.capture(
        preImpactSchedule,
        'PRE_IMPACT'
      );

      // Step 2: Calculate pre-impact completion
      const preImpactCalc = this.cpmEngine.calculateForwardPass(preImpactSchedule);
      const preImpactBackward = this.cpmEngine.calculateBackwardPass(preImpactSchedule);
      const preImpactCriticalPath = this.cpmEngine.identifyCriticalPath(preImpactSchedule);
      
      this.reportProgress({
        stage: 'Building delay fragnet',
        percentComplete: 40
      });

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

      this.reportProgress({
        stage: 'Calculating post-impact results',
        percentComplete: 60
      });

      // Step 4: Calculate post-impact completion
      const postImpactCalc = this.cpmEngine.calculateForwardPass(impactedSchedule);
      const postImpactBackward = this.cpmEngine.calculateBackwardPass(impactedSchedule);
      const postImpactCriticalPath = this.cpmEngine.identifyCriticalPath(impactedSchedule);
      
      const postImpactSnapshot = await this.snapshotService.capture(
        impactedSchedule,
        'POST_IMPACT'
      );

      this.reportProgress({
        stage: 'Analyzing results',
        percentComplete: 80
      });

      // Step 5: Analyze results
      const impactDays = this.calculateImpactDays(
        preImpactCalc.projectCompletion,
        postImpactCalc.projectCompletion
      );

      const criticalPathChanges = this.analyzeCriticalPathChanges(
        preImpactCriticalPath,
        postImpactCriticalPath,
        preImpactBackward.activities,
        postImpactBackward.activities
      );

      const concurrentDelays = this.defaultOptions.analyzeConcurrentDelays
        ? await this.identifyConcurrentDelays(impactedSchedule, delayEvent, statusDate)
        : [];

      const affectedActivities = this.identifyAffectedActivities(
        preImpactCalc.activities,
        postImpactCalc.activities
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
        affectedActivities,
        calculationSnapshots: [
          preImpactSnapshot,
          fragnetSnapshot,
          postImpactSnapshot
        ]
      };

      // Audit the complete analysis
      if (this.defaultOptions.detailedAudit) {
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
      }

      this.reportProgress({
        stage: 'Complete',
        percentComplete: 100
      });

      span.end({ status: 'success', impactDays });
      return result;

    } catch (error) {
      span.end({ status: 'error', error: (error as Error).message });
      this.logger.error('Time Impact Analysis failed', error, { analysisId });
      throw error;
    }
  }

  async verifyIntegrity(analysisId: string): Promise<boolean> {
    try {
      const result = await this.auditTrail.verifyIntegrity(analysisId);
      return result.valid;
    } catch (error) {
      this.logger.error('Integrity verification failed', error, { analysisId });
      return false;
    }
  }

  private async createPreImpactSchedule(
    baseline: Schedule,
    update: Schedule,
    statusDate: Date
  ): Promise<Schedule> {
    this.logger.info('Creating pre-impact schedule', {
      baselineId: baseline.id,
      updateId: update.id,
      statusDate
    });

    // Create a new schedule that represents the "but-for" state
    // This combines baseline with actual progress up to the status date
    const activities = new Map<string, Activity>();
    const relationships = [...baseline.relationships];

    // Process each baseline activity
    for (const [activityId, baselineActivity] of baseline.activities) {
      const updateActivity = update.activities.get(activityId);
      
      if (!updateActivity) {
        // Activity exists in baseline but not in update - use baseline
        activities.set(activityId, { ...baselineActivity });
        continue;
      }

      // Determine the state of the activity at status date
      const activity = this.mergeActivityProgress(
        baselineActivity,
        updateActivity,
        statusDate
      );

      activities.set(activityId, activity);
    }

    // Add any new activities from update that aren't in baseline
    for (const [activityId, updateActivity] of update.activities) {
      if (!baseline.activities.has(activityId)) {
        // Only include if it should have started by status date
        if (updateActivity.plannedStart && updateActivity.plannedStart <= statusDate) {
          activities.set(activityId, { ...updateActivity });
        }
      }
    }

    return {
      id: `${baseline.id}_PRE_IMPACT_${statusDate.toISOString()}`,
      projectName: `${baseline.projectName} - Pre-Impact`,
      dataDate: statusDate,
      activities,
      relationships,
      calendars: baseline.calendars,
      metadata: {
        ...baseline.metadata,
        createdDate: new Date(),
        lastModifiedDate: new Date()
      }
    };
  }

  private mergeActivityProgress(
    baseline: Activity,
    update: Activity,
    statusDate: Date
  ): Activity {
    const merged = { ...baseline };

    // If activity has actual dates in update, use them
    if (update.actualStart && update.actualStart <= statusDate) {
      merged.actualStart = update.actualStart;
      merged.earlyStart = update.actualStart;
    }

    if (update.actualEnd && update.actualEnd <= statusDate) {
      merged.actualEnd = update.actualEnd;
      merged.earlyFinish = update.actualEnd;
      merged.remainingDuration = 0;
    } else if (update.percentComplete !== undefined && update.percentComplete > 0) {
      // Activity is in progress
      const completedDuration = Math.floor(
        (baseline.duration || 0) * (update.percentComplete / 100)
      );
      merged.remainingDuration = (baseline.duration || 0) - completedDuration;
      merged.percentComplete = update.percentComplete;
    }

    // Update status if available
    if (update.status) {
      merged.status = update.status;
    }

    return merged;
  }

  private insertFragnet(
    schedule: Schedule,
    fragnet: DelayFragnet,
    delayEvent: DelayEvent
  ): Schedule {
    this.logger.info('Inserting fragnet into schedule', {
      scheduleId: schedule.id,
      fragnetId: fragnet.id,
      fragnetActivities: fragnet.activities.length,
      fragnetRelationships: fragnet.relationships.length
    });

    // Create new schedule with fragnet inserted
    const activities = new Map(schedule.activities);
    const relationships = [...schedule.relationships];

    // Add fragnet activities
    for (const activity of fragnet.activities) {
      activities.set(activity.id, activity);
    }

    // Remove relationships that will be replaced by fragnet
    const impactedPredecessors = new Set<string>();
    for (const activityId of delayEvent.impactedActivityIds) {
      const predsToRemove = relationships
        .filter(rel => rel.successorId === activityId)
        .map(rel => rel.predecessorId);
      predsToRemove.forEach(pred => impactedPredecessors.add(pred));
    }

    const filteredRelationships = relationships.filter(rel => {
      // Remove relationships where impacted activities are successors
      // and predecessors are in the impacted set
      if (delayEvent.impactedActivityIds.includes(rel.successorId) &&
          impactedPredecessors.has(rel.predecessorId)) {
        return false;
      }
      return true;
    });

    // Add fragnet relationships
    const updatedRelationships = [...filteredRelationships, ...fragnet.relationships];

    return {
      ...schedule,
      id: `${schedule.id}_WITH_FRAGNET_${fragnet.id}`,
      activities,
      relationships: updatedRelationships,
      metadata: {
        ...schedule.metadata,
        lastModifiedDate: new Date()
      }
    };
  }

  private calculateImpactDays(
    preImpactCompletion: Date,
    postImpactCompletion: Date
  ): number {
    // For TIA, we typically measure impact in calendar days
    // as it represents the actual delay to project completion
    const diffTime = postImpactCompletion.getTime() - preImpactCompletion.getTime();
    const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24));
    return diffDays;
  }

  private analyzeCriticalPathChanges(
    preImpactPath: string[],
    postImpactPath: string[],
    preImpactActivities: Map<string, Activity>,
    postImpactActivities: Map<string, Activity>
  ): CriticalPathChange[] {
    const changes: CriticalPathChange[] = [];
    const allActivityIds = new Set([
      ...preImpactPath,
      ...postImpactPath
    ]);

    for (const activityId of allActivityIds) {
      const wasOnCriticalPath = preImpactPath.includes(activityId);
      const isOnCriticalPath = postImpactPath.includes(activityId);

      if (wasOnCriticalPath !== isOnCriticalPath) {
        const preActivity = preImpactActivities.get(activityId);
        const postActivity = postImpactActivities.get(activityId);
        
        changes.push({
          activityId,
          preImpactCritical: wasOnCriticalPath,
          postImpactCritical: isOnCriticalPath,
          floatChange: (postActivity?.totalFloat || 0) - (preActivity?.totalFloat || 0)
        });
      }
    }

    return changes;
  }

  private async identifyConcurrentDelays(
    schedule: Schedule,
    primaryDelay: DelayEvent,
    statusDate: Date
  ): Promise<ConcurrentDelay[]> {
    // This is a simplified implementation
    // In practice, you would analyze other delay events in the same time period
    const concurrentDelays: ConcurrentDelay[] = [];

    // Check for activities that overlap with the delay period
    // but are not directly impacted
    const delayStart = primaryDelay.startDate;
    const delayEnd = primaryDelay.endDate;

    for (const [activityId, activity] of schedule.activities) {
      // Skip if this is an impacted activity
      if (primaryDelay.impactedActivityIds.includes(activityId)) {
        continue;
      }

      // Check for overlap
      const actStart = activity.plannedStart || activity.startDate;
      const actEnd = activity.plannedFinish || activity.endDate;

      if (actStart <= delayEnd && actEnd >= delayStart) {
        // Activity overlaps with delay period
        // Calculate overlap percentage
        const overlapStart = actStart > delayStart ? actStart : delayStart;
        const overlapEnd = actEnd < delayEnd ? actEnd : delayEnd;
        const overlapDays = Math.ceil(
          (overlapEnd.getTime() - overlapStart.getTime()) / (1000 * 60 * 60 * 24)
        );
        const delayDuration = Math.ceil(
          (delayEnd.getTime() - delayStart.getTime()) / (1000 * 60 * 60 * 24)
        );
        const overlapPercentage = (overlapDays / delayDuration) * 100;

        if (overlapPercentage > 20) { // Significant overlap
          concurrentDelays.push({
            delayEventId: `CONCURRENT_${activityId}`,
            overlapDays,
            impactPercentage: overlapPercentage
          });
        }
      }
    }

    return concurrentDelays;
  }

  private identifyAffectedActivities(
    preImpactActivities: Map<string, Activity>,
    postImpactActivities: Map<string, Activity>
  ): AffectedActivity[] {
    const affected: AffectedActivity[] = [];

    for (const [activityId, preActivity] of preImpactActivities) {
      const postActivity = postImpactActivities.get(activityId);
      if (!postActivity) continue;

      const preStart = preActivity.earlyStart || preActivity.startDate;
      const postStart = postActivity.earlyStart || postActivity.startDate;
      
      const dateShift = Math.ceil(
        (postStart.getTime() - preStart.getTime()) / (1000 * 60 * 60 * 24)
      );

      const floatConsumption = (preActivity.totalFloat || 0) - (postActivity.totalFloat || 0);

      if (dateShift !== 0 || floatConsumption > 0) {
        affected.push({
          activityId,
          activityName: preActivity.name,
          dateShift,
          floatConsumption
        });
      }
    }

    // Sort by date shift magnitude
    affected.sort((a, b) => Math.abs(b.dateShift) - Math.abs(a.dateShift));

    return affected;
  }

  private generateAnalysisId(): string {
    return `TIA_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  private reportProgress(progress: AnalysisProgress): void {
    if (this.defaultOptions.onProgress) {
      this.defaultOptions.onProgress(progress);
    }
    
    this.logger.info('Analysis progress', progress);
  }
}