import { ExtractedDelayData, ImpactAnalysis, ScheduleSummary } from '@/types/analysis';
import { ImpactAnalysisStrategy, AnalysisOptions } from './interface';
import { aiService, AIService } from '../../ai-service';

export class AIImpactAnalysisStrategy implements ImpactAnalysisStrategy {
  name = 'AI-Based Analysis';

  constructor(
    private readonly aiServiceInstance: AIService = aiService
  ) {}

  isApplicable(
    extractedData: ExtractedDelayData,
    scheduleSummary: ScheduleSummary
  ): boolean {
    // AI analysis is always applicable as a fallback
    return true;
  }

  async analyze(
    extractedData: ExtractedDelayData,
    scheduleSummary: ScheduleSummary,
    options?: AnalysisOptions
  ): Promise<ImpactAnalysis> {
    // Report progress if callback provided
    if (options?.onProgress) {
      options.onProgress(0, 'Starting AI-based delay impact analysis');
    }

    const result = await this.aiServiceInstance.analyzeDelayImpact(
      extractedData,
      scheduleSummary
    );

    if (options?.onProgress) {
      options.onProgress(100, 'AI analysis complete');
    }

    return result;
  }
}