// app/api/schedule/upload/route.ts

import { createClient } from '@supabase/supabase-js';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { parseXER } from '@/lib/parsers/xer-parser';
import { uploadToStorage } from '@/lib/storage';
import { redis } from '@/lib/redis';
import { ScheduleSummary } from '@/types/analysis';

const MAX_FILE_SIZE = 100 * 1024 * 1024; // 100MB

const uploadSchema = z.object({
  file: z.instanceof(File),
});

export async function POST(request: NextRequest) {
  const startTime = Date.now();
  
  try {
    // 1. Parse multipart form data
    const formData = await request.formData();
    const file = formData.get('file') as File;
    
    if (!file) {
      return NextResponse.json(
        { error: 'No file provided' },
        { status: 400 }
      );
    }

    // 2. Validate file
    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { error: 'File size exceeds 100MB limit' },
        { status: 400 }
      );
    }

    if (!file.name.toLowerCase().endsWith('.xer')) {
      return NextResponse.json(
        { error: 'Only .XER files are supported' },
        { status: 400 }
      );
    }

    // 3. Create session in database
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_KEY!
    );

    const { data: session, error: sessionError } = await supabase
      .from('analysis_sessions')
      .insert({
        schedule_file_name: file.name,
        schedule_file_size: file.size,
        schedule_file_url: '', // Will update after upload
      })
      .select()
      .single();

    if (sessionError) throw sessionError;

    // 4. Upload file to Supabase Storage
    const fileBuffer = await file.arrayBuffer();
    const filePath = `schedules/${session.id}/${file.name}`;
    
    const { data: uploadData, error: uploadError } = await supabase.storage
      .from('project-files')
      .upload(filePath, fileBuffer, {
        contentType: 'application/octet-stream',
        cacheControl: '3600',
      });

    if (uploadError) throw uploadError;

    // 5. Get public URL
    const { data: urlData } = supabase.storage
      .from('project-files')
      .getPublicUrl(filePath);

    // 6. Parse XER file (with caching)
    const cacheKey = `xer:${session.id}`;
    let parsedData = await redis.get(cacheKey);

    if (!parsedData) {
      parsedData = await parseXER(new Uint8Array(fileBuffer));
      
      // Cache for 1 hour
      await redis.setex(cacheKey, 3600, JSON.stringify(parsedData));
    } else {
      parsedData = JSON.parse(parsedData as string);
    }

    // 7. Extract critical path
    const criticalPath = extractCriticalPath(parsedData);

    // 8. Update session with parsed data
    const { error: updateError } = await supabase
      .from('analysis_sessions')
      .update({
        schedule_file_url: urlData.publicUrl,
        schedule_summary: parsedData.summary,
        critical_path_cache: criticalPath,
        parse_duration_ms: Date.now() - startTime,
        current_step: 'delay_input',
      })
      .eq('id', session.id);

    if (updateError) throw updateError;

    // 9. Return response
    return NextResponse.json({
      sessionId: session.id,
      summary: parsedData.summary,
      criticalPathCount: criticalPath.activities.length,
      parseTime: Date.now() - startTime,
    });

  } catch (error) {
    console.error('Schedule upload error:', error);
    return NextResponse.json(
      { error: 'Failed to process schedule file' },
      { status: 500 }
    );
  }
}

// Helper function to extract critical path
function extractCriticalPath(schedule: ScheduleSummary): any {
  const criticalActivities = schedule.activities.filter(a => a.totalFloat === 0);
  
  return {
    activities: criticalActivities,
    count: criticalActivities.length,
    originalCompletion: schedule.finishDate,
  };
}