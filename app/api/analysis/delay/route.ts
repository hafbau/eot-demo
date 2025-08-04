import { NextRequest, NextResponse } from 'next/server';
import { DelayAnalysisRequestSchema } from '@/lib/validators/analysis';
import { createClient } from '@/lib/supabase/server';
import { authenticate, handleAPIError, createAPIError } from '@/lib/errors';
import { analysisRateLimiter, addRateLimitHeaders } from '@/lib/services/rate-limit';
import { redis } from '@/lib/redis';
import { ScheduleSummary } from '@/types/analysis';
import { createModuleLogger } from '@/lib/logger';
import { parseDelayForSchedule } from '@/lib/services/analysis/delay-parser';
import { analyzeDelayImpact } from '@/lib/services/analysis/impact-analyzer';
import { aiService } from '@/lib/services/ai-service';

const log = createModuleLogger('delay-analysis');

export async function POST(request: NextRequest) {
  const startTime = Date.now();
  
  try {
    // TODO: Enable rate limiting and auth for production
    // const rateLimitError = await analysisRateLimiter.enforceLimit(request);
    // if (rateLimitError) {
    //   return rateLimitError;
    // }

    // const user = await authenticate(request);
    // if (!user) {
    //   return createAPIError('UNAUTHORIZED', 'Authentication required');
    // }

    // 1. Validation
    const body = await request.json();
    const { sessionId, description, scheduleSummary } = DelayAnalysisRequestSchema.parse(body);

    log.info('Delay analysis requested', { 
      sessionId, 
      descriptionLength: description.length,
      projectName: scheduleSummary.projectName,
      totalActivities: scheduleSummary.totalActivities || scheduleSummary.activities.length
    });

    // The Zod schema should have already transformed the dates, but let's ensure they're Date objects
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

    // 3. Perform AI analysis
    let extractedData, impactAnalysis;
    
    try {
      log.info('Starting AI analysis', { 
        analysisId,
        projectName: normalizedScheduleSummary.projectName,
        totalActivities: normalizedScheduleSummary.totalActivities || normalizedScheduleSummary.activities.length
      });
      
      extractedData = await parseDelayForSchedule(description, normalizedScheduleSummary);
      impactAnalysis = await analyzeDelayImpact(extractedData, normalizedScheduleSummary, aiService);
      
      log.info('AI analysis completed successfully', {
        analysisId,
        confidence: extractedData.confidence,
        delaysExtracted: extractedData.delays.length,
        projectDelay: impactAnalysis.projectDelay
      });
    } catch (aiError) {
      log.error('AI analysis failed', aiError, { 
        analysisId,
        fallbackMode: true
      });
      
      // Return error instead of mock data for production readiness
      return createAPIError(
        'SERVICE_UNAVAILABLE',
        'AI analysis service is currently unavailable. Please try again later.',
        { 
          analysisId,
          retryAfter: '5 minutes'
        }
      );
    }

    // 4. Return results
    const duration = Date.now() - startTime;
    
    log.info('Delay analysis completed', {
      analysisId,
      duration,
      confidence: extractedData.confidence,
      requiresConfirmation: extractedData.confidence <= 0.8
    });

    const response = NextResponse.json({
      analysisId: analysisId,
      extracted: extractedData,
      impact: impactAnalysis,
      requiresConfirmation: extractedData.confidence <= 0.8,
      sessionId: sessionId,
      processingTime: duration
    });

    return response;

  } catch (error) {
    log.error('Delay analysis request failed', error, {
      duration: Date.now() - startTime
    });
    return handleAPIError(error);
  }
}