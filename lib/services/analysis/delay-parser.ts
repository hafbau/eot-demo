import { ScheduleSummary, Activity, ExtractedDelayData, QuickDelayAnalysis } from '@/types/analysis';
import { format } from 'date-fns';
import { aiService as aiServiceInstance, AIService } from '../ai-service';
import { ScheduleAnalyzer } from './schedule-analyzer';


export async function parseDelayForSchedule(
  description: string,
  schedule: ScheduleSummary,
  aiService: AIService = aiServiceInstance
): Promise<ExtractedDelayData> {
  const analyzer = new ScheduleAnalyzer(schedule, aiService);
  
  // Determine if this is historical or current analysis
  const isHistoricalAnalysis = schedule.dataDate >= schedule.endDate;
  const analysisContext = isHistoricalAnalysis ? 'historical' : 'current';
  
  console.log(`Analysis context: ${analysisContext} (Data Date: ${format(schedule.dataDate, 'yyyy-MM-dd')})`);
  
  // Step 1: Quick analysis to understand the delay
  console.log('Step 1: Analyzing delay type...');
  const quickAnalysis = await analyzer.analyzeDelayType(description);
  console.log('Quick analysis:', quickAnalysis);
  
  // Step 2: Filter to critical and near-critical activities
  const criticalActivities = schedule.activities.filter(
    a => a.totalFloat <= 5 // Include near-critical
  );
  console.log(`Found ${criticalActivities.length} critical/near-critical activities`);
  
  // Step 3: Select most relevant activities
  console.log('Step 3: Selecting relevant activities...');
  const relevantActivities = await analyzer.selectRelevantActivities(
    criticalActivities,
    description,
    quickAnalysis
  );
  console.log(`Selected ${relevantActivities.length} relevant activities`);
  
  // Step 4: Group remaining activities for context
  const otherActivities = criticalActivities.filter(
    a => !relevantActivities.find(r => r.id === a.id)
  );
  const wbsGroups = analyzer.groupActivitiesByWBS(otherActivities);
  
  
  // Step 6: Get detailed analysis from LLM
  console.log('Step 6: Getting detailed analysis...');
  const result = await aiService.extractDelayInformation(
    description,
    schedule,
    relevantActivities,
    wbsGroups,
    quickAnalysis,
    analysisContext
  );
  
  // Step 7: Enhance with schedule data
  return enhanceWithScheduleData(result, relevantActivities, analyzer);
}


function enhanceWithScheduleData(
  extractedData: ExtractedDelayData,
  relevantActivities: Activity[],
  analyzer: ScheduleAnalyzer
): ExtractedDelayData {
  // Enhance each delay with matched activity IDs
  const enhancedDelays = extractedData.delays.map(delay => {
    if (!delay.affectedActivities || delay.affectedActivities.length === 0) {
      return delay;
    }

    // Match affected activities to actual activity IDs
    const matchedActivities = delay.affectedActivities
      .map((activityRef: string) => {
        const activity = relevantActivities.find(a => 
          a.name.toLowerCase().includes(activityRef.toLowerCase()) ||
          a.id === activityRef ||
          (a.taskCode && a.taskCode === activityRef)
        );
        return activity?.id;
      })
      .filter(Boolean) as string[];

    return {
      ...delay,
      affectedActivities: matchedActivities.length > 0 ? matchedActivities : delay.affectedActivities
    };
  });
  
  return {
    ...extractedData,
    delays: enhancedDelays
  };
}
