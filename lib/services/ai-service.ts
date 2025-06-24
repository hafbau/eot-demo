import { openai } from '@ai-sdk/openai';
import { generateObject, generateText, streamObject, streamText } from 'ai';
import { z } from 'zod';
import { Activity, ExtractedDelayData, ImpactAnalysis, QuickDelayAnalysis, ScheduleSummary } from '@/types/analysis';
import { 
  DELAY_EXTRACTION_SYSTEM_PROMPT, 
  createDelayExtractionPrompt, 
  createPreprocessDelayInfoPrompt
} from '@/lib/prompts/delay-extraction';
import { 
  IMPACT_ANALYSIS_SYSTEM_PROMPT, 
  createImpactAnalysisPrompt 
} from '@/lib/prompts/impact-analysis';
import { createModuleLogger } from '@/lib/logger';

const log = createModuleLogger('ai-service');
// Zod schemas for structured outputs
const DelaySchema = z.object({
  description: z.string(),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  durationDays: z.number(),
  isOngoing: z.boolean(),
  delayType: z.enum(['client_approval', 'client_change', 'client_access', 'weather', 'authority', 'unforeseen', 'force_majeure', 'subcontractor']),
  primaryCause: z.string(),
  affectedActivities: z.array(z.string()),
  affectedWorkDescription: z.string(),
  wbsAreas: z.array(z.string()),
  category: z.enum(['Weather', 'Design', 'Material', 'Labor', 'Equipment', 'Regulatory', 'Other']).optional(),
  location: z.string(),
  confidenceScore: z.number().min(0).max(1),
  dateAssumptions: z.string().optional(),
  activityMatchingNotes: z.string().optional()
});

const ExtractedDelayDataSchema = z.object({
  delays: z.array(DelaySchema),
  confidence: z.number().min(0).max(1),
  reasoning: z.string(),
  dataQualityIssues: z.array(z.string()).optional()
});

const PreprocessedDelayInfoSchema = z.object({
  likelyStartDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  likelyEndDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  isDatesCertain: z.boolean(),
  dateAssumptions: z.string().optional(),
  dateValidationNotes: z.string().optional(),
  wbsLevel1: z.array(z.string()),
  keywords: z.array(z.string()),
  locationKeywords: z.array(z.string()),
  delayOngoing: z.boolean()
});

const ImpactAnalysisSchema = z.object({
  projectDelay: z.number(),
  criticalDelayDays: z.number(),
  nonCriticalDelayDays: z.number(),
  concurrentDelays: z.number(),
  criticalPathImpact: z.string(),
  costImpact: z.number(),
  costBreakdown: z.object({
    prolongationCosts: z.number(),
    disruptionCosts: z.number(),
    accelerationCosts: z.number(),
    otherCosts: z.number()
  }),
  recommendations: z.array(z.string()),
  mitigationOpportunities: z.array(z.string()),
  assumptionsAndLimitations: z.array(z.string())
});

export class AIService {
  private model = 'gpt-4o' as string;
  private fallbackModel = 'gpt-4o-mini' as string;

  /**
   * Preprocess delay information
   */
  async preprocessDelayInfo(
    description: string,
    wbsContext: string,
    scheduleSummary: ScheduleSummary,
    projectContext: {
      currentPhase: string;
      activeAreas: string[];
    }
  ): Promise<QuickDelayAnalysis> {
    const prompt = createPreprocessDelayInfoPrompt({
      description,
      projectStart: scheduleSummary.startDate,
      projectEnd: scheduleSummary.endDate,
      referenceDate: scheduleSummary.dataDate,
      wbsContext,
      projectPercentComplete: scheduleSummary.projectPercentComplete || 0,
      currentPhase: projectContext.currentPhase || '',
      activeAreas: projectContext.activeAreas || [],
    });

    const { object } = await generateObject<z.infer<typeof PreprocessedDelayInfoSchema>>({
      model: openai(this.model),
      prompt,
      schema: PreprocessedDelayInfoSchema,
      response_format: { type: 'json_object' },
      temperature: 0.2,
      maxTokens: 700,
    });

    return object;
  }
  /**
   * Extract structured delay information from unstructured text
   * Uses Vercel AI SDK's generateObject for type-safe structured outputs
   */
  async extractDelayInformation(
    description: string,
    scheduleSummary: ScheduleSummary,
    relevantActivities: Activity[],
    wbsGroups: Map<string, Activity[]>,
    quickAnalysis: QuickDelayAnalysis,
    analysisContext: 'historical' | 'current',
    options?: { stream?: boolean }
  ): Promise<ExtractedDelayData> {
    try {
      const prompt = createDelayExtractionPrompt(
        description, 
        scheduleSummary,
        relevantActivities,
        wbsGroups,
        quickAnalysis,
        analysisContext
      );

      if (options?.stream) {
        // For streaming responses (useful in API routes)
        const stream = await streamObject({
          model: openai(this.model),
          system: DELAY_EXTRACTION_SYSTEM_PROMPT,
          prompt,
          schema: ExtractedDelayDataSchema,
          temperature: 0.3,
          maxTokens: 2000,
        });

        // In a real implementation, you'd return the stream
        // For now, we'll collect it
        let result: any;
        for await (const chunk of stream.partialObjectStream) {
          result = chunk;
        }
        
        return this.transformExtractedData(result);
      }

      // Non-streaming response
      const { object } = await generateObject({
        model: openai(this.model),
        system: DELAY_EXTRACTION_SYSTEM_PROMPT,
        prompt,
        schema: ExtractedDelayDataSchema,
        temperature: 0.3,
        maxTokens: 2000,
      });

      log.info('Delay extraction completed', { 
        delayCount: object.delays.length,
        confidence: object.confidence 
      });

      return this.transformExtractedData(object);
    } catch (error) {
      log.error('Failed to extract delay information', { error });
      
      // Fallback to simpler model on error
      if (this.model !== this.fallbackModel) {
        log.info('Retrying with fallback model');
        this.model = this.fallbackModel;
        return this.extractDelayInformation(description, scheduleSummary, options);
      }
      
      throw error;
    }
  }

  /**
   * Analyze the impact of extracted delays on the project
   * Returns comprehensive impact analysis with cost breakdown
   */
  async analyzeDelayImpact(
    extractedData: ExtractedDelayData,
    scheduleSummary: ScheduleSummary,
    options?: { stream?: boolean }
  ): Promise<ImpactAnalysis> {
    try {
      const prompt = createImpactAnalysisPrompt(extractedData, scheduleSummary);

      if (options?.stream) {
        const stream = await streamObject({
          model: openai(this.model),
          system: IMPACT_ANALYSIS_SYSTEM_PROMPT,
          prompt,
          schema: ImpactAnalysisSchema,
          temperature: 0.2,
          maxTokens: 3000,
        });

        let result: any;
        for await (const chunk of stream.partialObjectStream) {
          result = chunk;
        }
        
        return result;
      }

      const { object } = await generateObject({
        model: openai(this.model),
        system: IMPACT_ANALYSIS_SYSTEM_PROMPT,
        prompt,
        schema: ImpactAnalysisSchema,
        temperature: 0.2,
        maxTokens: 3000,
      });

      log.info('Impact analysis completed', { 
        projectDelay: object.projectDelay,
        costImpact: object.costImpact 
      });

      return object;
    } catch (error) {
      log.error('Failed to analyze delay impact', { error });
      throw error;
    }
  }

  /**
   * Generate a streaming text response for general queries
   * Useful for chat-like interactions or explanations
   */
  async generateStreamingResponse(
    systemPrompt: string,
    userPrompt: string
  ) {
    return streamText({
      model: openai(this.model),
      system: systemPrompt,
      prompt: userPrompt,
      temperature: 0.7,
      maxTokens: 2000,
    });
  }

  /**
   * Transform the extracted data to ensure proper Date objects
   */
  private transformExtractedData(data: z.infer<typeof ExtractedDelayDataSchema>): ExtractedDelayData {
    return {
      ...data,
      delays: data.delays.map(delay => ({
        ...delay,
        startDate: new Date(delay.startDate),
        endDate: new Date(delay.endDate),
      }))
    };
  }
}

// Export singleton instance
export const aiService = new AIService();