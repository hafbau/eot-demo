import { ExtractedDelayData, ImpactAnalysis, ScheduleSummary } from "@/types/analysis";
import { DefaultStrategySelector } from "./strategies/strategy-selector";
import { AIStrategySelector } from "./strategies/ai-strategy-selector";
import { AnalysisOptions, StrategySelector } from "./strategies/interface";
import { AIService, aiService as defaultAIService } from "../ai-service";
import { AIImpactAnalysisStrategy } from "./strategies/ai-strategy";
import { TIAImpactAnalysisStrategy } from "./strategies/tia-strategy";

export interface AnalyzeDelayImpactOptions extends AnalysisOptions {
  /**
   * Preferred analysis strategy (e.g., "Time Impact Analysis", "AI-Based Analysis")
   * If not specified or not applicable, the best available strategy will be selected
   */
  preferredStrategy?: string;
}

// Create singleton strategy selector with AI capabilities
let strategySelectorInstance: StrategySelector | null = null;

function getStrategySelector(aiServiceInstance: AIService): StrategySelector {
  if (!strategySelectorInstance) {
    // Create default selector for now (AI selector can be enabled later)
    const defaultSelector = new DefaultStrategySelector();
    
    // Register strategies
    const tiaStrategy = new TIAImpactAnalysisStrategy();
    // const aiStrategy = new AIImpactAnalysisStrategy(aiServiceInstance);
    
    defaultSelector.registerStrategy(tiaStrategy);
    // defaultSelector.registerStrategy(aiStrategy);
    
    strategySelectorInstance = defaultSelector;
  }
  return strategySelectorInstance;
}

export const analyzeDelayImpact = async (
  extractedData: ExtractedDelayData,
  scheduleSummary: ScheduleSummary,
  aiServiceInstance: AIService = defaultAIService,
  options?: AnalyzeDelayImpactOptions
): Promise<ImpactAnalysis> => {
  // Get the strategy selector (with AI capabilities)
  const selector = getStrategySelector(aiServiceInstance);
  
  // Select the appropriate analysis strategy
  const strategy = await selector.selectStrategy(
    extractedData,
    scheduleSummary,
    options?.preferredStrategy
  );

  console.log(`Using ${strategy.name} for delay impact analysis`);

  // Perform the analysis using the selected strategy
  const result = await strategy.analyze(
    extractedData,
    scheduleSummary,
    options
  );

  return result;
};

/**
 * Get available analysis strategies for the given data
 */
export const getAvailableStrategies = (
  extractedData: ExtractedDelayData,
  scheduleSummary: ScheduleSummary,
  aiServiceInstance: AIService = defaultAIService
): string[] => {
  const selector = getStrategySelector(aiServiceInstance);
  return selector
    .getAvailableStrategies()
    .filter(strategy => strategy.isApplicable(extractedData, scheduleSummary))
    .map(strategy => strategy.name);
};