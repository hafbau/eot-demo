import { ExtractedDelayData, ImpactAnalysis, ScheduleSummary } from "@/types/analysis";
import { aiService as aiServiceInstance, AIService } from "../ai-service";

export const analyzeDelayImpact = async (
  extractedData: ExtractedDelayData,
  scheduleSummary: ScheduleSummary,
  aiService: AIService = aiServiceInstance
): Promise<ImpactAnalysis> => {
  // TODO: This indirection feels weird, but it's to allow for easier testing
  const result = await aiService.analyzeDelayImpact(
    extractedData,
    scheduleSummary
  );
  return result;
};