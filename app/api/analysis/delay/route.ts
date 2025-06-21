import { NextRequest, NextResponse } from 'next/server';
import { DelayAnalysisRequestSchema } from '@/lib/validators/analysis';
import { extractDelayInformation, analyzeDelayImpact } from '@/lib/services/openai';
import { createClient } from '@/lib/supabase/server';
import { authenticate, handleAPIError, createAPIError } from '@/lib/errors';
import { analysisRateLimiter, addRateLimitHeaders } from '@/lib/services/rate-limit';
import { redis } from '@/lib/redis';
import { ScheduleSummary } from '@/types/analysis';

export async function POST(request: NextRequest) {
  try {
    // 1. Rate limiting
    const rateLimitError = await analysisRateLimiter.enforceLimit(request);
    if (rateLimitError) {
      return rateLimitError;
    }

    // 2. Authentication
    const user = await authenticate(request);
    if (!user) {
      return createAPIError('UNAUTHORIZED', 'Authentication required');
    }

    // 3. Validation
    const body = await request.json();
    const { sessionId, description } = DelayAnalysisRequestSchema.parse(body);

    // 3. Get session data from cache or DB
    const supabase = await createClient();
    const cacheKey = `session:${sessionId}`;
    
    let sessionData = await redis.get(cacheKey);
    let parsedSessionData: any;

    if (!sessionData) {
      const { data, error } = await supabase
        .from('analysis_sessions')
        .select('*')
        .eq('id', sessionId)
        .single();

      if (error) {
        return createAPIError('NOT_FOUND', 'Session not found');
      }
      
      parsedSessionData = data;
      
      // Cache for 30 minutes
      await redis.setex(cacheKey, 1800, JSON.stringify(parsedSessionData));
    } else {
      parsedSessionData = JSON.parse(sessionData as string);
    }

    // 4. Extract delay information using AI service
    const scheduleSummary: ScheduleSummary = parsedSessionData.schedule_summary || parsedSessionData.scheduleSummary;
    
    if (!scheduleSummary) {
      return createAPIError('UNPROCESSABLE_ENTITY', 'Schedule summary not found in session');
    }

    const extractedData = await extractDelayInformation(description, scheduleSummary);
    
    // 5. Analyze impact using AI service
    const impactAnalysis = await analyzeDelayImpact(extractedData, scheduleSummary);

    // 6. Store analysis in database
    const { data: analysis, error: analysisError } = await supabase
      .from('delay_analyses')
      .insert({
        session_id: sessionId,
        delay_description: description,
        extracted_data: extractedData,
        confidence_score: extractedData.confidence,
        impact_analysis: impactAnalysis,
        eot_days: impactAnalysis.projectDelay,
        critical_impact: impactAnalysis.criticalPathImpact.includes('critical'),
      })
      .select()
      .single();

    if (analysisError) {
      return createAPIError('INTERNAL_ERROR', 'Failed to save analysis');
    }

    // 7. Update session step
    await supabase
      .from('analysis_sessions')
      .update({
        current_step: extractedData.confidence > 0.8 ? 'analysis-results' : 'describe-delay',
        updated_at: new Date().toISOString(),
      })
      .eq('id', sessionId);

    // 8. Return results with rate limit headers
    const rateLimitResult = await analysisRateLimiter.checkLimit(request);
    const response = NextResponse.json({
      analysisId: analysis.id,
      extracted: extractedData,
      impact: impactAnalysis,
      requiresConfirmation: extractedData.confidence <= 0.8,
    });

    return addRateLimitHeaders(response, rateLimitResult);

  } catch (error) {
    return handleAPIError(error);
  }
}