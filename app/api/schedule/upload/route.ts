// app/api/schedule/upload/route.ts

import { NextRequest, NextResponse } from 'next/server';
import { parseXER } from '@/lib/parsers/xer-parser';
import { ScheduleSummary } from '@/types/analysis';
import { handleAPIError } from '@/lib/errors';
import { createModuleLogger } from '@/lib/logger';

const MAX_FILE_SIZE = 100 * 1024 * 1024; // 100MB
const log = createModuleLogger('schedule-upload');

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

    // Generate a session ID for tracking this upload
    const sessionId = crypto.randomUUID();
    const fileBuffer = await file.arrayBuffer();
    
    log.info('File upload initiated', {
      sessionId,
      fileName: file.name,
      fileSize: file.size,
      fileSizeMB: Math.round(file.size / (1024 * 1024) * 100) / 100
    });
    
    // 3. Parse XER file 
    let scheduleSummary: ScheduleSummary;
    
    try {
      log.info('Starting XER file parsing', { 
        fileName: file.name, 
        fileSize: file.size 
      });
      
      scheduleSummary = await parseXER(new Uint8Array(fileBuffer));
      
      log.info('XER parsing completed successfully', {
        fileName: file.name,
        projectName: scheduleSummary.projectName,
        totalActivities: scheduleSummary.totalActivities,
        criticalActivities: scheduleSummary.criticalActivities
      });
    } catch (parseError) {
      log.error('XER parsing failed', parseError, {
        fileName: file.name,
        fileSize: file.size
      });
      
      // Check if it's a version issue and provide specific guidance
      if (parseError instanceof Error && parseError.message.includes('Unsupported XER version')) {
        return NextResponse.json(
          { 
            error: parseError.message,
            helpText: "To use this XER file, please export it from Primavera P6 using a supported version format (15.0-25.0). In P6, go to File > Export and select XER format."
          },
          { status: 400 }
        );
      }
      
      // Return specific error instead of mock data
      return NextResponse.json(
        {
          error: parseError instanceof Error ? parseError.message : 'Failed to parse XER file',
          details: 'Please ensure the file is a valid Primavera P6 XER export and try again.',
          supportedFormats: ['XER files from Primavera P6 versions 15.0-25.0']
        },
        { status: 400 }
      );
    }

    // 4. Extract critical path
    const criticalPath = extractCriticalPath(scheduleSummary);

    // TODO: In production, store session data in Redis/Database for persistence
    // For now, return all data to client for local storage
    
    const parseTime = Date.now() - startTime;
    
    log.info('Schedule upload completed successfully', {
      sessionId,
      projectName: scheduleSummary.projectName,
      parseTime,
      criticalPathCount: criticalPath.activities.length
    });

    // 5. Return response
    return NextResponse.json({
      sessionId: sessionId,
      summary: scheduleSummary,
      criticalPathCount: criticalPath.activities.length,
      parseTime,
      fileName: file.name,
      fileSize: file.size
    });

  } catch (error) {
    log.error('Schedule upload failed', error, {
      duration: Date.now() - startTime
    });
    
    return handleAPIError(error);
  }
}

// Helper function to extract critical path
function extractCriticalPath(schedule: ScheduleSummary): any {
  const criticalActivities = schedule.activities.filter(a => a.totalFloat === 0);
  
  return {
    activities: criticalActivities,
    count: criticalActivities.length,
    originalCompletion: schedule.endDate,
  };
}