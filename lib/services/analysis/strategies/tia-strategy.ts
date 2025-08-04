import { 
  ExtractedDelayData, 
  ImpactAnalysis, 
  ScheduleSummary,
  Schedule,
  DelayEvent,
  Activity,
  Calendar,
  Relationship,
  RelationshipType
} from '@/types/analysis';
import { ImpactAnalysisStrategy, AnalysisOptions } from './interface';
import { TimeImpactAnalyzerImpl } from '../../time-impact-analyzer';
import { CPMEngineImpl } from '../../cpm';
import { FragnetBuilderImpl } from '../../fragnet';
import { CalendarServiceImpl } from '../../calendar';
import { SnapshotServiceImpl } from '../../snapshot';
import { AuditTrailImpl, InMemoryAuditRepository } from '../../audit';
import { ConsoleLogger, SimpleMetricsCollector } from '../../observability';

export class TIAImpactAnalysisStrategy implements ImpactAnalysisStrategy {
  name = 'Time Impact Analysis';
  
  private analyzer: TimeImpactAnalyzerImpl;

  constructor() {
    // Initialize TIA components
    const logger = new ConsoleLogger('TIA-Strategy');
    const calendarService = new CalendarServiceImpl();
    const auditRepository = new InMemoryAuditRepository();
    const auditTrail = new AuditTrailImpl(auditRepository);
    const metrics = new SimpleMetricsCollector();
    
    const cpmEngine = new CPMEngineImpl(logger, auditTrail, calendarService);
    const fragnetBuilder = new FragnetBuilderImpl(logger, calendarService);
    const snapshotService = new SnapshotServiceImpl();

    this.analyzer = new TimeImpactAnalyzerImpl(
      cpmEngine,
      fragnetBuilder,
      snapshotService,
      logger,
      auditTrail,
      metrics,
      calendarService
    );
  }

  isApplicable(
    extractedData: ExtractedDelayData,
    scheduleSummary: ScheduleSummary
  ): boolean {
    // TIA requires:
    // 1. At least one delay with specific dates
    // 2. Activities with durations
    // 3. Some indication of relationships (predecessors/successors)
    
    const hasDelaysWithDates = extractedData.delays.some(
      delay => delay.startDate && delay.endDate
    );
    
    const hasActivitiesWithDurations = scheduleSummary.activities.some(
      activity => activity.duration !== undefined && activity.duration > 0
    );
    
    const hasRelationships = scheduleSummary.activities.some(
      activity => (activity.predecessors && activity.predecessors.length > 0) ||
                  (activity.successors && activity.successors.length > 0)
    );
    
    return hasDelaysWithDates && hasActivitiesWithDurations && hasRelationships;
  }

  async analyze(
    extractedData: ExtractedDelayData,
    scheduleSummary: ScheduleSummary,
    options?: AnalysisOptions
  ): Promise<ImpactAnalysis> {
    try {
      // Convert ScheduleSummary to TIA Schedule format
      const schedule = this.convertToSchedule(scheduleSummary);
      
      // Use the first delay for analysis (in future, could analyze multiple)
      const primaryDelay = extractedData.delays[0];
      const delayEvent = this.convertToDelayEvent(primaryDelay, scheduleSummary);
      
      // Use provided status date or default to delay start date
      const statusDate = options?.statusDate || primaryDelay.startDate;
      
      // Configure analyzer with progress callback if provided
      if (options?.onProgress) {
        this.analyzer = new TimeImpactAnalyzerImpl(
          this.analyzer['cpmEngine'],
          this.analyzer['fragnetBuilder'],
          this.analyzer['snapshotService'],
          this.analyzer['logger'],
          this.analyzer['auditTrail'],
          this.analyzer['metrics'],
          this.analyzer['calendarService'],
          {
            analyzeConcurrentDelays: options.analyzeConcurrentDelays ?? true,
            detailedAudit: true,
            onProgress: (progress) => {
              options.onProgress!(
                progress.percentComplete,
                progress.stage
              );
            }
          }
        );
      }
      
      // Perform TIA
      const tiaResult = await this.analyzer.analyzeImpact(
        schedule, // baseline
        schedule, // update (same as baseline for now)
        delayEvent,
        statusDate
      );
      
      // Convert TIA result to ImpactAnalysis format
      return this.convertToImpactAnalysis(tiaResult, extractedData);
      
    } catch (error) {
      console.error('TIA analysis failed:', error);
      // Fall back to a simple analysis
      return this.createFallbackAnalysis(extractedData, scheduleSummary);
    }
  }

  private convertToSchedule(summary: ScheduleSummary): Schedule {
    const activities = new Map<string, Activity>();
    const relationships: Relationship[] = [];
    
    // Convert activities
    summary.activities.forEach(act => {
      activities.set(act.id, {
        ...act,
        plannedStart: act.startDate,
        plannedFinish: act.endDate,
        originalDuration: act.duration || 0,
        remainingDuration: act.duration || 0,
        calendarId: 'default',
        wbsCode: act.wbs || ''
      });
    });
    
    // Extract relationships from predecessor/successor data
    let relId = 0;
    summary.activities.forEach(activity => {
      if (activity.predecessors) {
        activity.predecessors.forEach(predId => {
          relationships.push({
            id: `rel_${relId++}`,
            predecessorId: predId,
            successorId: activity.id,
            type: RelationshipType.FINISH_TO_START,
            lag: 0
          });
        });
      }
    });
    
    // Create default calendar
    const defaultCalendar: Calendar = {
      id: 'default',
      name: 'Standard 5-Day Week',
      workingDays: [1, 2, 3, 4, 5],
      holidays: [],
      exceptions: []
    };
    
    return {
      id: `schedule_${Date.now()}`,
      projectName: summary.projectName,
      dataDate: summary.dataDate,
      activities,
      relationships,
      calendars: new Map([['default', defaultCalendar]]),
      metadata: {
        createdDate: new Date(),
        lastModifiedDate: new Date(),
        version: '1.0',
        source: 'P6'
      }
    };
  }
  
  private convertToDelayEvent(delay: any, summary: ScheduleSummary): DelayEvent {
    // Map affected activities
    const impactedActivityIds = delay.affectedActivities || [];
    
    // If no specific activities mentioned, analyze description for WBS/activity keywords
    if (impactedActivityIds.length === 0) {
      const delayDesc = delay.description.toLowerCase();
      summary.activities.forEach(activity => {
        if (delayDesc.includes(activity.name.toLowerCase()) ||
            (activity.wbs && delayDesc.includes(activity.wbs.toLowerCase()))) {
          impactedActivityIds.push(activity.id);
        }
      });
    }
    
    return {
      id: `delay_${Date.now()}`,
      description: delay.description,
      startDate: delay.startDate,
      endDate: delay.endDate,
      impactedActivityIds,
      responsibilityType: 'CLIENT', // Could be enhanced with better classification
      sourceDocuments: []
    };
  }
  
  private convertToImpactAnalysis(tiaResult: any, extractedData: ExtractedDelayData): ImpactAnalysis {
    // Calculate cost impact based on delay days and a default rate
    const dailyRate = 50000; // Default daily delay cost
    const costImpact = tiaResult.impactDays * dailyRate;
    
    // Generate recommendations based on the analysis
    const recommendations: string[] = [];
    
    if (tiaResult.impactDays > 0) {
      recommendations.push(
        `Submit Extension of Time claim for ${tiaResult.impactDays} days`,
        `Document all delay events between ${tiaResult.delayEventId.startDate} and ${tiaResult.delayEventId.endDate}`
      );
    }
    
    if (tiaResult.criticalPathChanges.length > 0) {
      recommendations.push(
        'Review and document critical path changes',
        'Consider mitigation measures for newly critical activities'
      );
    }
    
    if (tiaResult.concurrentDelays.length > 0) {
      recommendations.push(
        'Analyze concurrent delays for apportionment',
        'Document contractor vs client responsibility'
      );
    }
    
    // Build critical path impact description
    const criticalPathImpact = this.describeCriticalPathImpact(tiaResult);
    
    return {
      projectDelay: tiaResult.impactDays,
      criticalPathImpact,
      costImpact,
      recommendations
    };
  }
  
  private describeCriticalPathImpact(tiaResult: any): string {
    const impacts: string[] = [];
    
    impacts.push(`Project completion delayed by ${tiaResult.impactDays} days`);
    
    if (tiaResult.criticalPathChanges.length > 0) {
      const newCritical = tiaResult.criticalPathChanges
        .filter((c: any) => !c.preImpactCritical && c.postImpactCritical)
        .length;
      
      if (newCritical > 0) {
        impacts.push(`${newCritical} activities became critical`);
      }
    }
    
    const mostAffected = tiaResult.affectedActivities
      .sort((a: any, b: any) => b.dateShift - a.dateShift)
      .slice(0, 3);
    
    if (mostAffected.length > 0) {
      impacts.push(
        `Most affected activities: ${mostAffected
          .map((a: any) => `${a.activityName} (${a.dateShift} days)`)
          .join(', ')}`
      );
    }
    
    return impacts.join('. ') + '.';
  }
  
  private createFallbackAnalysis(
    extractedData: ExtractedDelayData,
    scheduleSummary: ScheduleSummary
  ): ImpactAnalysis {
    // Simple fallback calculation
    const totalDelayDays = extractedData.delays.reduce((sum, delay) => {
      const days = Math.ceil(
        (delay.endDate.getTime() - delay.startDate.getTime()) / (1000 * 60 * 60 * 24)
      );
      return sum + days;
    }, 0);
    
    return {
      projectDelay: totalDelayDays,
      criticalPathImpact: `Unable to perform detailed CPM analysis. Estimated ${totalDelayDays} days total delay.`,
      costImpact: totalDelayDays * 50000,
      recommendations: [
        'Manual review of critical path recommended',
        'Consider professional scheduling analysis',
        `Document all delays totaling ${totalDelayDays} days`
      ]
    };
  }
}