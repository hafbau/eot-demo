import { ExtractedDelayData, ScheduleSummary } from '@/types/analysis';
import { ImpactAnalysisStrategy, StrategySelector } from './interface';
import { AIService } from '../../ai-service';
import { generateObject } from 'ai';
import { openai } from '@ai-sdk/openai';
import { z } from 'zod';
import { createModuleLogger } from '@/lib/logger';

const log = createModuleLogger('ai-strategy-selector');

const StrategySelectionSchema = z.object({
  recommendedStrategy: z.string(),
  confidence: z.number().min(0).max(1),
  reasoning: z.string(),
  alternativeStrategies: z.array(z.object({
    name: z.string(),
    suitabilityScore: z.number().min(0).max(1),
    reasoning: z.string()
  }))
});

const STRATEGY_SELECTION_PROMPT = `You are an expert construction delay analyst helping to select the best analysis method for a delay impact assessment.

Available strategies and their characteristics:
1. Time Impact Analysis (TIA):
   - Uses Critical Path Method (CPM) calculations
   - Requires: activities with durations, predecessor/successor relationships, specific delay dates
   - Best for: Schedules with well-defined logic, when precise mathematical analysis is needed
   - Provides: Exact delay calculations, float consumption analysis, critical path changes

2. AI-Based Analysis:
   - Uses language models to analyze delay descriptions
   - Always available as fallback
   - Best for: Complex narratives, when schedule lacks detail, multiple concurrent delays
   - Provides: Intelligent interpretation, cost estimates, recommendations

Analyze the provided data and recommend the best strategy.`;

export class AIStrategySelector implements StrategySelector {
  private strategies: Map<string, ImpactAnalysisStrategy> = new Map();
  private fallbackSelector: StrategySelector | null = null;

  constructor(
    private readonly aiService: AIService
  ) {}

  setFallbackSelector(selector: StrategySelector): void {
    this.fallbackSelector = selector;
  }

  async selectStrategy(
    extractedData: ExtractedDelayData,
    scheduleSummary: ScheduleSummary,
    preferredStrategy?: string
  ): Promise<ImpactAnalysisStrategy> {
    try {
      // If a preferred strategy is specified and applicable, use it
      if (preferredStrategy) {
        const strategy = this.strategies.get(preferredStrategy);
        if (strategy && strategy.isApplicable(extractedData, scheduleSummary)) {
          log.info('Using preferred strategy', { strategy: preferredStrategy });
          return strategy;
        }
      }

      // Use AI to select the best strategy
      const selection = await this.getAIRecommendation(extractedData, scheduleSummary);
      
      const recommendedStrategy = this.strategies.get(selection.recommendedStrategy);
      if (recommendedStrategy && recommendedStrategy.isApplicable(extractedData, scheduleSummary)) {
        log.info('AI selected strategy', { 
          strategy: selection.recommendedStrategy,
          confidence: selection.confidence,
          reasoning: selection.reasoning
        });
        return recommendedStrategy;
      }

      // Fallback to default selector if AI recommendation doesn't work
      if (this.fallbackSelector) {
        log.warn('AI recommendation not applicable, using fallback selector');
        return this.fallbackSelector.selectStrategy(extractedData, scheduleSummary);
      }

      // Last resort: find any applicable strategy
      for (const strategy of this.strategies.values()) {
        if (strategy.isApplicable(extractedData, scheduleSummary)) {
          log.info('Using first applicable strategy', { strategy: strategy.name });
          return strategy;
        }
      }

      throw new Error('No applicable analysis strategy found');
    } catch (error) {
      log.error('Error in AI strategy selection', { error });
      
      // Use fallback selector on error
      if (this.fallbackSelector) {
        return this.fallbackSelector.selectStrategy(extractedData, scheduleSummary, preferredStrategy);
      }
      
      throw error;
    }
  }

  private async getAIRecommendation(
    extractedData: ExtractedDelayData,
    scheduleSummary: ScheduleSummary
  ): Promise<z.infer<typeof StrategySelectionSchema>> {
    const scheduleCharacteristics = {
      hasActivities: scheduleSummary.activities.length > 0,
      hasRelationships: scheduleSummary.activities.some(a => 
        (a.predecessors && a.predecessors.length > 0) || 
        (a.successors && a.successors.length > 0)
      ),
      hasDurations: scheduleSummary.activities.some(a => a.duration !== undefined),
      activityCount: scheduleSummary.activities.length,
      hasCriticalPath: scheduleSummary.criticalPath && scheduleSummary.criticalPath.length > 0
    };

    const delayCharacteristics = {
      delayCount: extractedData.delays.length,
      hasSpecificDates: extractedData.delays.every(d => d.startDate && d.endDate),
      hasAffectedActivities: extractedData.delays.some(d => d.affectedActivities && d.affectedActivities.length > 0),
      confidence: extractedData.confidence
    };

    const prompt = `${STRATEGY_SELECTION_PROMPT}

Schedule Characteristics:
${JSON.stringify(scheduleCharacteristics, null, 2)}

Delay Characteristics:
${JSON.stringify(delayCharacteristics, null, 2)}

Extracted Delays Summary:
${extractedData.delays.map(d => `- ${d.description} (${d.startDate} to ${d.endDate})`).join('\n')}

Select the most appropriate analysis strategy and explain your reasoning.`;

    const { object } = await generateObject({
      model: openai('gpt-4o'),
      prompt,
      schema: StrategySelectionSchema,
      temperature: 0.3,
      maxTokens: 1000,
    });

    return object;
  }

  getAvailableStrategies(): ImpactAnalysisStrategy[] {
    return Array.from(this.strategies.values());
  }

  registerStrategy(strategy: ImpactAnalysisStrategy): void {
    this.strategies.set(strategy.name, strategy);
  }
}