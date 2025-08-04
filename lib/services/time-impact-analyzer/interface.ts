import { Schedule, DelayEvent, ImpactResult } from '@/types/analysis';

export interface TimeImpactAnalyzer {
  /**
   * Analyzes the time impact of a delay event on the schedule
   * @param baselineSchedule The original baseline schedule
   * @param updateSchedule The updated schedule with progress
   * @param delayEvent The delay event to analyze
   * @param statusDate The date at which to perform the analysis
   * @returns The impact analysis result
   */
  analyzeImpact(
    baselineSchedule: Schedule,
    updateSchedule: Schedule,
    delayEvent: DelayEvent,
    statusDate: Date
  ): Promise<ImpactResult>;

  /**
   * Verifies the integrity of an analysis
   * @param analysisId The ID of the analysis to verify
   * @returns Whether the analysis is valid and complete
   */
  verifyIntegrity(analysisId: string): Promise<boolean>;
}

export interface AnalysisOptions {
  /**
   * Whether to include concurrent delay analysis
   */
  analyzeConcurrentDelays: boolean;

  /**
   * Whether to generate detailed audit trail
   */
  detailedAudit: boolean;

  /**
   * Progress callback for long-running analyses
   */
  onProgress?: (progress: AnalysisProgress) => void;
}

export interface AnalysisProgress {
  stage: string;
  percentComplete: number;
  currentActivity?: string;
  estimatedTimeRemaining?: number;
}