import { NextRequest } from 'next/server';
import { DelayAnalysisRequestSchema } from '@/lib/validators/analysis';
import { createModuleLogger } from '@/lib/logger';
import { aiService } from '@/lib/services/ai-service';
import { analyzeDelayImpact } from '@/lib/services/analysis/impact-analyzer';
import { parseDelayForSchedule } from '@/lib/services/analysis/delay-parser';
import { ScheduleSummary } from '@/types/analysis';

const log = createModuleLogger('stream-delay-analysis');

export async function POST(request: NextRequest) {
  const startTime = Date.now();
  
  try {
    // 1. Validation
    const body = await request.json();
    const { sessionId, description, scheduleSummary } = DelayAnalysisRequestSchema.parse(body);

    log.info('Streaming delay analysis requested', { 
      sessionId, 
      descriptionLength: description.length,
      projectName: scheduleSummary.projectName
    });

    // 2. Normalize schedule summary dates
    const normalizedScheduleSummary = {
      ...scheduleSummary,
      startDate: scheduleSummary.startDate instanceof Date ? scheduleSummary.startDate : new Date(scheduleSummary.startDate),
      endDate: scheduleSummary.endDate instanceof Date ? scheduleSummary.endDate : new Date(scheduleSummary.endDate),
      activities: scheduleSummary.activities.map(activity => ({
        ...activity,
        startDate: activity.startDate instanceof Date ? activity.startDate : new Date(activity.startDate),
        endDate: activity.endDate instanceof Date ? activity.endDate : new Date(activity.endDate),
      }))
    };

    const analysisId = crypto.randomUUID();

    // 3. Perform the analysis using the AI service
    // For streaming, we'll do extraction and impact analysis sequentially
    let extractedData, impactAnalysis;
    
    try {
      extractedData = await parseDelayForSchedule(description, normalizedScheduleSummary as ScheduleSummary);
      impactAnalysis = await analyzeDelayImpact(extractedData, normalizedScheduleSummary as ScheduleSummary, aiService);

    } catch (aiError) {
      log.error('AI analysis failed', aiError);
      throw new Error('AI analysis failed: ' + (aiError instanceof Error ? aiError.message : 'Unknown error'));
    }

    // 4. Create a streaming response that simulates real-time updates
    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        try {
          // Send initial metadata
          controller.enqueue(encoder.encode(
            `data: ${JSON.stringify({ 
              type: 'metadata',
              analysisId,
              sessionId,
              timestamp: new Date().toISOString()
            })}\n\n`
          ));

          // Send extracted data first
          await new Promise(resolve => setTimeout(resolve, 500)); // Simulate processing time
          controller.enqueue(encoder.encode(
            `data: ${JSON.stringify({
              type: 'partial',
              data: {
                extractedData: extractedData
              }
            })}\n\n`
          ));

          // Send impact analysis second
          await new Promise(resolve => setTimeout(resolve, 500)); // Simulate processing time
          controller.enqueue(encoder.encode(
            `data: ${JSON.stringify({
              type: 'partial',
              data: {
                extractedData: extractedData,
                impactAnalysis: impactAnalysis
              }
            })}\n\n`
          ));

          // Send completion event
          const duration = Date.now() - startTime;
          controller.enqueue(encoder.encode(
            `data: ${JSON.stringify({ 
              type: 'complete',
              duration,
              analysisId
            })}\n\n`
          ));

          log.info('Streaming analysis completed', { analysisId, duration });
          controller.close();
        } catch (error) {
          log.error('Streaming error', error, { analysisId });
          controller.error(error);
        }
      }
    });

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
      },
    });

  } catch (error) {
    log.error('Streaming delay analysis failed', error, {
      duration: Date.now() - startTime
    });
    
    // For streaming endpoints, we need to return errors as SSE
    const errorStream = new ReadableStream({
      start(controller) {
        const encoder = new TextEncoder();
        const errorData = {
          type: 'error',
          error: error instanceof Error ? error.message : 'Unknown error',
          code: 'ANALYSIS_FAILED'
        };
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(errorData)}\n\n`));
        controller.close();
      }
    });

    return new Response(errorStream, {
      status: 200, // SSE requires 200 status
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
      },
    });
  }
}