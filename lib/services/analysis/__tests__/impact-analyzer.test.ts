import { analyzeDelayImpact, getAvailableStrategies } from '../impact-analyzer';
import { ExtractedDelayData, ScheduleSummary } from '@/types/analysis';
import { AIService } from '../../ai-service';
import { generateObject } from 'ai';

// Mock the AI SDK
jest.mock('ai', () => ({
  generateObject: jest.fn()
}));

// Mock openai
jest.mock('@ai-sdk/openai', () => ({
  openai: jest.fn(() => 'mocked-model')
}));

// Mock logger to avoid crypto issues
jest.mock('@/lib/logger', () => ({
  createModuleLogger: () => ({
    info: jest.fn(),
    error: jest.fn(),
    warn: jest.fn(),
    debug: jest.fn()
  })
}));

// Mock the AI service singleton
jest.mock('../../ai-service', () => ({
  aiService: {
    analyzeDelayImpact: jest.fn().mockResolvedValue({
      projectDelay: 5,
      criticalPathImpact: 'Mock AI analysis result',
      costImpact: 250000,
      recommendations: ['Mock recommendation']
    })
  },
  AIService: jest.fn()
}));

// Create a mock AI service
const mockAIService: AIService = {
  analyzeDelayImpact: jest.fn().mockResolvedValue({
    projectDelay: 5,
    criticalPathImpact: 'Mock AI analysis result',
    costImpact: 250000,
    recommendations: ['Mock recommendation']
  }),
  extractDelayInformation: jest.fn(),
  preprocessDelayInfo: jest.fn(),
  generateStreamingResponse: jest.fn()
} as any;

describe('Impact Analyzer with Strategy Pattern', () => {
  const createTestSchedule = (): ScheduleSummary => ({
    projectName: 'Test Project',
    startDate: new Date('2024-01-01'),
    endDate: new Date('2024-06-30'),
    dataDate: new Date('2024-01-01'),
    activities: [
      {
        id: 'A1',
        taskCode: 'A1',
        name: 'Foundation',
        startDate: new Date('2024-01-01'),
        endDate: new Date('2024-01-15'),
        duration: 15,
        isCritical: true,
        totalFloat: 0,
        predecessors: [],
        successors: ['A2']
      },
      {
        id: 'A2',
        taskCode: 'A2',
        name: 'Structure',
        startDate: new Date('2024-01-16'),
        endDate: new Date('2024-02-15'),
        duration: 30,
        isCritical: true,
        totalFloat: 0,
        predecessors: ['A1'],
        successors: ['A3']
      },
      {
        id: 'A3',
        taskCode: 'A3',
        name: 'Finishing',
        startDate: new Date('2024-02-16'),
        endDate: new Date('2024-03-15'),
        duration: 28,
        isCritical: true,
        totalFloat: 0,
        predecessors: ['A2'],
        successors: []
      }
    ],
    wbsNodes: [],
    criticalPath: ['A1', 'A2', 'A3']
  });

  const createTestDelayData = (): ExtractedDelayData => ({
    delays: [
      {
        description: 'Equipment breakdown affecting foundation work',
        startDate: new Date('2024-01-10'),
        endDate: new Date('2024-01-12'),
        affectedActivities: ['A1']
      }
    ],
    confidence: 0.9,
    reasoning: 'Clear delay event with dates and affected activities'
  });

  describe('strategy selection', () => {
    it('should select TIA strategy when schedule has relationships and durations', async () => {
      const schedule = createTestSchedule();
      const delayData = createTestDelayData();

      const strategies = getAvailableStrategies(delayData, schedule, mockAIService);
      
      expect(strategies).toContain('Time Impact Analysis');
      // DefaultStrategySelector automatically registers AI strategy
      expect(strategies).toContain('AI-Based Analysis');
    });

    it('should fall back to AI strategy when TIA is not applicable', async () => {
      const schedule: ScheduleSummary = {
        ...createTestSchedule(),
        activities: [
          {
            id: 'A1',
            taskCode: 'A1',
            name: 'Task without relationships',
            startDate: new Date('2024-01-01'),
            endDate: new Date('2024-01-15'),
            isCritical: true,
            totalFloat: 0
            // No predecessors, successors, or duration
          }
        ]
      };

      const delayData = createTestDelayData();
      const strategies = getAvailableStrategies(delayData, schedule, mockAIService);
      
      // TIA should not be applicable without relationships
      // But AI strategy is always available as fallback
      expect(strategies).toContain('AI-Based Analysis');
      expect(strategies).not.toContain('Time Impact Analysis');
    });
  });

  describe('analyzeDelayImpact', () => {
    it('should analyze delay impact using the selected strategy', async () => {
      const schedule = createTestSchedule();
      const delayData = createTestDelayData();

      // Mock AI strategy selection
      (generateObject as jest.Mock).mockResolvedValueOnce({
        object: {
          recommendedStrategy: 'Time Impact Analysis',
          confidence: 0.9,
          reasoning: 'Schedule has clear relationships and durations',
          alternativeStrategies: []
        }
      });

      const result = await analyzeDelayImpact(delayData, schedule, mockAIService);

      expect(result).toBeDefined();
      expect(result.projectDelay).toBeGreaterThanOrEqual(0);
      expect(result.criticalPathImpact).toBeTruthy();
      expect(result.costImpact).toBeGreaterThanOrEqual(0);
      expect(result.recommendations).toBeInstanceOf(Array);
    });

    it('should use preferred strategy when specified', async () => {
      const schedule = createTestSchedule();
      const delayData = createTestDelayData();

      const result = await analyzeDelayImpact(delayData, schedule, mockAIService, {
        preferredStrategy: 'AI-Based Analysis'
      });

      expect(result).toBeDefined();
      // Result should have expected properties
      expect(result.projectDelay).toBeDefined();
      expect(result.criticalPathImpact).toBeDefined();
    });

    it('should support progress callbacks', async () => {
      const schedule = createTestSchedule();
      const delayData = createTestDelayData();
      const progressUpdates: Array<{ progress: number; message: string }> = [];

      await analyzeDelayImpact(delayData, schedule, mockAIService, {
        onProgress: (progress, message) => {
          progressUpdates.push({ progress, message });
        }
      });

      expect(progressUpdates.length).toBeGreaterThan(0);
      expect(progressUpdates[progressUpdates.length - 1].progress).toBe(100);
    });
  });

  describe('edge cases', () => {
    it('should handle delays without specific affected activities', async () => {
      const schedule = createTestSchedule();
      const delayData: ExtractedDelayData = {
        delays: [
          {
            description: 'Weather delay affecting foundation and structure work',
            startDate: new Date('2024-01-10'),
            endDate: new Date('2024-01-15'),
            affectedActivities: [] // No specific activities
          }
        ],
        confidence: 0.8,
        reasoning: 'Weather delay mentioned foundation'
      };

      // Mock AI strategy selection
      (generateObject as jest.Mock).mockResolvedValueOnce({
        object: {
          recommendedStrategy: 'AI-Based Analysis',
          confidence: 0.8,
          reasoning: 'No specific activities mentioned, using AI',
          alternativeStrategies: []
        }
      });

      const result = await analyzeDelayImpact(delayData, schedule, mockAIService);

      expect(result).toBeDefined();
      expect(result.projectDelay).toBeGreaterThanOrEqual(0);
    });

    it('should handle multiple delays', async () => {
      const schedule = createTestSchedule();
      const delayData: ExtractedDelayData = {
        delays: [
          {
            description: 'Equipment breakdown',
            startDate: new Date('2024-01-10'),
            endDate: new Date('2024-01-12'),
            affectedActivities: ['A1']
          },
          {
            description: 'Material shortage',
            startDate: new Date('2024-02-01'),
            endDate: new Date('2024-02-05'),
            affectedActivities: ['A2']
          }
        ],
        confidence: 0.9,
        reasoning: 'Multiple delays identified'
      };

      // Mock AI strategy selection
      (generateObject as jest.Mock).mockResolvedValueOnce({
        object: {
          recommendedStrategy: 'Time Impact Analysis',
          confidence: 0.9,
          reasoning: 'Multiple delays with specific activities',
          alternativeStrategies: []
        }
      });

      const result = await analyzeDelayImpact(delayData, schedule, mockAIService);

      expect(result).toBeDefined();
      // Should analyze at least the first delay
      expect(result.projectDelay).toBeGreaterThanOrEqual(0);
    });
  });
});