import { ExtractedDelayData, ImpactAnalysis, ScheduleSummary } from '@/types/analysis';

export interface ImpactAnalysisStrategy {
  /**
   * The name of the strategy
   */
  name: string;

  /**
   * Whether this strategy is available for the given inputs
   */
  isApplicable(
    extractedData: ExtractedDelayData,
    scheduleSummary: ScheduleSummary
  ): boolean;

  /**
   * Analyze the delay impact using this strategy
   */
  analyze(
    extractedData: ExtractedDelayData,
    scheduleSummary: ScheduleSummary,
    options?: AnalysisOptions
  ): Promise<ImpactAnalysis>;
}

export interface AnalysisOptions {
  /**
   * For TIA: the status date for analysis
   */
  statusDate?: Date;
  
  /**
   * For TIA: whether to include concurrent delay analysis
   */
  analyzeConcurrentDelays?: boolean;
  
  /**
   * Progress callback
   */
  onProgress?: (progress: number, message: string) => void;
}

export interface StrategySelector {
  /**
   * Select the best strategy for the given inputs
   */
  selectStrategy(
    extractedData: ExtractedDelayData,
    scheduleSummary: ScheduleSummary,
    preferredStrategy?: string
  ): ImpactAnalysisStrategy | Promise<ImpactAnalysisStrategy>;
  
  /**
   * Get all available strategies
   */
  getAvailableStrategies(): ImpactAnalysisStrategy[];
  
  /**
   * Register a new strategy
   */
  registerStrategy(strategy: ImpactAnalysisStrategy): void;
}