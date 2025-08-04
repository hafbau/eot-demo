import { ExtractedDelayData, ScheduleSummary } from '@/types/analysis';
import { ImpactAnalysisStrategy, StrategySelector } from './interface';
import { AIImpactAnalysisStrategy } from './ai-strategy';
import { TIAImpactAnalysisStrategy } from './tia-strategy';

export class DefaultStrategySelector implements StrategySelector {
  private strategies: Map<string, ImpactAnalysisStrategy> = new Map();

  constructor() {
    // Register default strategies
    this.registerStrategy(new TIAImpactAnalysisStrategy());
    this.registerStrategy(new AIImpactAnalysisStrategy());
  }

  selectStrategy(
    extractedData: ExtractedDelayData,
    scheduleSummary: ScheduleSummary,
    preferredStrategy?: string
  ): ImpactAnalysisStrategy {
    // If a preferred strategy is specified and applicable, use it
    if (preferredStrategy) {
      const strategy = this.strategies.get(preferredStrategy);
      if (strategy && strategy.isApplicable(extractedData, scheduleSummary)) {
        return strategy;
      }
    }

    // Otherwise, select the best applicable strategy
    // Prefer TIA if it's applicable (more accurate for scheduling)
    for (const strategy of this.strategies.values()) {
      if (strategy.name === 'Time Impact Analysis' && 
          strategy.isApplicable(extractedData, scheduleSummary)) {
        return strategy;
      }
    }

    // Fall back to AI strategy
    const aiStrategy = this.strategies.get('AI-Based Analysis');
    if (aiStrategy) {
      return aiStrategy;
    }

    throw new Error('No applicable analysis strategy found');
  }

  getAvailableStrategies(): ImpactAnalysisStrategy[] {
    return Array.from(this.strategies.values());
  }

  registerStrategy(strategy: ImpactAnalysisStrategy): void {
    this.strategies.set(strategy.name, strategy);
  }
}

// Export singleton instance
export const strategySelector = new DefaultStrategySelector();