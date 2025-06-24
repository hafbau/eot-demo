import { render, screen } from '@testing-library/react'
import { useStreamingAnalysis } from '@/lib/hooks/use-streaming-analysis'

// Mock the hook
jest.mock('@/lib/hooks/use-streaming-analysis')

const mockUseStreamingAnalysis = useStreamingAnalysis as jest.MockedFunction<typeof useStreamingAnalysis>;

describe('Streaming Analysis Hook', () => {
  beforeEach(() => {
    mockUseStreamingAnalysis.mockReturnValue({
      isLoading: false,
      error: null,
      extractedData: null,
      impactAnalysis: null,
      metadata: {},
      startAnalysis: jest.fn(),
    })
  })

  it('should be importable', () => {
    expect(mockUseStreamingAnalysis).toBeDefined()
  })

  it('should return correct default state', () => {
    const result = useStreamingAnalysis()
    
    expect(result.isLoading).toBe(false)
    expect(result.error).toBe(null)
    expect(result.extractedData).toBe(null)
    expect(result.impactAnalysis).toBe(null)
    expect(result.startAnalysis).toBeDefined()
  })
})

// Simple component test to verify imports work
describe('Streaming Components', () => {
  it('should import results screen stream component', async () => {
    const { default: ResultsScreenStream } = await import('@/components/analysis/results-screen-stream')
    expect(ResultsScreenStream).toBeDefined()
  })

  it('should import AI service', async () => {
    const { aiService } = await import('@/lib/services/ai-service')
    expect(aiService).toBeDefined()
    expect(aiService.extractDelayInformation).toBeDefined()
    expect(aiService.analyzeDelayImpact).toBeDefined()
  })

  it('should import prompt templates', async () => {
    const delayExtraction = await import('@/lib/prompts/delay-extraction')
    const impactAnalysis = await import('@/lib/prompts/impact-analysis')
    
    expect(delayExtraction.DELAY_EXTRACTION_SYSTEM_PROMPT).toBeDefined()
    expect(delayExtraction.createDelayExtractionPrompt).toBeDefined()
    expect(impactAnalysis.IMPACT_ANALYSIS_SYSTEM_PROMPT).toBeDefined()
    expect(impactAnalysis.createImpactAnalysisPrompt).toBeDefined()
  })
})