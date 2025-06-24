import { XER, Task } from '@/lib/parsers/xer-custom';
import { Activity, ScheduleSummary } from '@/types/analysis';
import { debugXERContent } from '@/lib/parsers/debug-xer';
import { createModuleLogger } from '@/lib/logger';

const log = createModuleLogger('xer-parser');

export async function parseXER(buffer: Uint8Array): Promise<ScheduleSummary> {
  const startTime = Date.now();
  
  try {
    // Validate input
    if (!buffer || buffer.length === 0) {
      throw new Error('Empty or invalid file buffer');
    }

    log.info('Starting XER file parsing', { 
      fileSize: buffer.length,
      fileSizeMB: Math.round(buffer.length / (1024 * 1024) * 100) / 100
    });

    // Use web worker for large files to avoid blocking
    // Note: Worker currently requires XER parser to be bundled for worker context
    // For now, we'll process larger files in the main thread with a higher threshold
    if (buffer.length > 50 * 1024 * 1024) { // 50MB - increased threshold
      log.warn('Large XER file detected, attempting worker processing', {
        fileSize: buffer.length,
        threshold: 50 * 1024 * 1024
      });
      
      // Attempt worker, but fall back to main thread if it fails
      try {
        return await parseInWorker(buffer);
      } catch (workerError) {
        log.warn('Worker processing failed, falling back to main thread', {
          error: workerError,
          fallbackReason: 'worker-failed'
        });
        // Continue with main thread processing
      }
    }

    const text = new TextDecoder().decode(buffer);
    
    // Validate text content
    if (!text || text.trim().length === 0) {
      throw new Error('XER file appears to be empty after decoding');
    }
    
    // Debug XER content
    const debugInfo = debugXERContent(text);
    if (!debugInfo.isValid) {
      log.error('XER content validation failed', new Error('Invalid format'), {
        issues: debugInfo.issues,
        stats: debugInfo.stats
      });
      throw new Error(`Invalid XER file format: ${debugInfo.issues.join('; ')}`);
    }
    
    log.debug('XER content validation passed', debugInfo.stats);
    
    // Check XER version before attempting to parse
    const versionInfo = extractXERVersion(text);
    if (versionInfo.error) {
      log.warn('XER version check warning', {
        warning: versionInfo.error,
        version: versionInfo.version
      });
      // Continue parsing anyway - many XER versions work despite not being officially supported
    }

    let xer: XER;
    try {
      log.info('XER file validated successfully, starting parse');
      xer = new XER(text);
    } catch (parseError) {
      log.error('XER parsing failed during structure parse', parseError, {
        stats: {
          size: debugInfo.stats.size,
          lines: debugInfo.stats.lines,
          hasERMHDR: debugInfo.stats.hasERMHDR,
          hasTables: debugInfo.stats.hasTables,
          lineEndings: debugInfo.stats.lineEndings
        }
      });
      throw new Error(`Failed to parse XER structure: ${parseError instanceof Error ? parseError.message : 'Unknown parsing error'}`);
    }

    // Validate XER data
    if (!xer.projects || xer.projects.length === 0) {
      throw new Error('No projects found in XER file. The file may be corrupted or incomplete.');
    }

    // Get the first project (most XER files have one project)
    const project = xer.projects[0];
    if (!project) {
      throw new Error('No valid project data found in XER file');
    }

    // Validate tasks exist
    if (!xer.tasks || xer.tasks.length === 0) {
      throw new Error('No activities found in the project. The schedule appears to be empty.');
    }

    // Transform tasks to our Activity format with validation
    const activities: Activity[] = xer.tasks
      .filter((task: Task) => {
        // Filter out invalid tasks
        if (!task.taskCode || !task.taskName) {
          console.warn(`Skipping task without code or name: ${task.taskId}`);
          return false;
        }
        // Skip summary tasks if needed (they typically have taskType === 'TT_WBS')
        return true;
      })
      .map((task: Task) => {
        try {
          // Calculate successors from all tasks' predecessors
          const successors = xer.tasks
            .filter(t => t.taskPredecessors.some(p => p.predTaskId === task.taskId))
            .map(t => t.taskCode);

          return {
            id: generateActivityId(), // Generate internal UUID
            taskCode: task.taskCode, // Preserve original task code
            name: task.taskName || 'Unnamed Activity',
            startDate: task.earlyStartDate || new Date(),
            endDate: task.earlyEndDate || new Date(),
            isCritical: (task.totalFloat?.hours || 0) <= 0,
            totalFloat: task.totalFloat?.hours || 0,
            // Additional properties for compatibility
            duration: task.targetDrtn?.hours || task.remainDrtn?.hours || 0,
            wbs: task.wbs?.wbsName || '',
            predecessors: task.taskPredecessors?.map(p => {
              const predTask = xer.tasks.find(t => t.taskId === p.predTaskId);
              return predTask?.taskCode || p.predTaskId.toString();
            }) || [],
            successors,
            // Add more useful properties
            actualStart: task.actStartDate,
            actualEnd: task.actEndDate,
            percentComplete: task.physCompletePct || 0,
            status: task.statusCode || 'TK_NotStart',
          };
        } catch (error) {
          log.warn(`Error transforming task, using fallback`, {
            error: error instanceof Error ? error.message : String(error),
            taskCode: task.taskCode,
            taskId: task.taskId
          });
          // Return a minimal valid activity
          return {
            id: generateActivityId(),
            taskCode: task.taskCode || 'UNKNOWN',
            name: task.taskName || 'Unknown Activity',
            startDate: new Date(),
            endDate: new Date(),
            isCritical: false,
            totalFloat: 0,
            duration: 0,
            wbs: '',
            predecessors: [],
            successors: [],
          };
        }
      });

    // Calculate critical path using task codes (not internal IDs)
    // Sort by start date to show path progression
    const criticalPath = activities
      .filter(a => a.isCritical)
      .sort((a, b) => a.startDate.getTime() - b.startDate.getTime())
      .map(a => a.taskCode);

    const wbsNodes = xer.projWBS.map(wbs => ({
      id: wbs.wbsId.toString(),
      code: wbs.wbsShortName,
      name: wbs.wbsName,
      level: wbs.seqNum,
      activities: activities.map(a => a.taskCode),
      parent: wbs.parentWbsId?.toString()
    }));

    const summary: ScheduleSummary = {
      projectName: project.projShortName || `Project ${project.projId}` || 'Unnamed Project',
      startDate: project.planStartDate || new Date(),
      endDate: project.planEndDate || project.scdEndDate || new Date(),
      activities,
      criticalPath,
      wbsNodes,
      // Additional properties for UI
      totalActivities: activities.length,
      criticalActivities: criticalPath.length,
      // Add more project metadata
      projectId: String(project.projId || ''),
      dataDate: project.lastRecalcDate || new Date(),
      calendarName: project.calendar?.clndrName || 'Default',
    };

    // Validate the summary
    if (summary.activities.length === 0) {
      throw new Error('No valid activities found after parsing');
    }

    const duration = Date.now() - startTime;
    log.info('XER parsing completed successfully', {
      projectName: summary.projectName,
      totalActivities: summary.totalActivities,
      criticalActivities: summary.criticalActivities,
      duration,
      performance: {
        activitiesPerSecond: Math.round((summary.totalActivities || 0) / (duration / 1000))
      }
    });

    return summary;
  } catch (error) {
    const duration = Date.now() - startTime;
    log.error('XER parsing failed', error, {
      duration,
      fileSize: buffer.length
    });
    
    // Provide more specific error messages
    if (error instanceof Error) {
      if (error.message.includes('ERMHDR')) {
        throw new Error('Invalid XER file format. Please ensure this is a valid Primavera P6 XER export file.');
      }
      if (error.message.includes('No projects')) {
        throw new Error('No projects found in the XER file. The file may be empty or corrupted.');
      }
      if (error.message.includes('No activities')) {
        throw new Error('No activities found in the project schedule.');
      }
      throw error; // Re-throw with original message
    }
    
    throw new Error('Failed to parse XER file: Unknown error occurred');
  }
}

function extractXERVersion(text: string): { version?: number; error?: string } {
  const lines = text.split('\n');
  
  // First, check if this looks like an XER file at all
  if (!text.includes('ERMHDR') && !text.includes('%T\t')) {
    return { error: 'This does not appear to be a valid XER file format.' };
  }
  
  for (const line of lines.slice(0, 50)) { // Check first 50 lines for ERMHDR
    const columns = line.split('\t');
    if (columns[0] === 'ERMHDR') {
      const version = parseFloat(columns[1]);
      
      if (isNaN(version)) {
        return { error: 'Invalid XER version format in ERMHDR line' };
      }
      
      // List of commonly supported XER versions
      // Most P6 versions from 15.x to 23.x use similar formats
      const minSupportedVersion = 15.0;
      const maxSupportedVersion = 25.0;
      
      if (version < minSupportedVersion || version > maxSupportedVersion) {
        return { 
          error: `XER version ${version} is outside the typical range (${minSupportedVersion}-${maxSupportedVersion}). Parsing may still work but could encounter issues.` 
        };
      }
      
      return { version };
    }
  }
  
  // If no ERMHDR found, it might still be a valid XER with different formatting
  return { error: 'No ERMHDR line found in first 50 lines. This may be an older or non-standard XER format.' };
}

function generateActivityId(): string {
  // Generate UUID v4 compatible string
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
    const r = Math.random() * 16 | 0;
    const v = c === 'x' ? r : (r & 0x3 | 0x8);
    return v.toString(16);
  });
}

async function parseInWorker(buffer: Uint8Array): Promise<ScheduleSummary> {
  return new Promise((resolve, reject) => {
    let worker: Worker | null = null;
    let timeoutId: NodeJS.Timeout | null = null;
    
    try {
      worker = new Worker('/workers/xer-parser.worker.js');
      
      worker.onmessage = (e) => {
        if (timeoutId) clearTimeout(timeoutId);
        
        if (e.data.error) {
          reject(new Error(e.data.error));
        } else {
          resolve(e.data.result);
        }
        worker?.terminate();
      };
      
      worker.onerror = (error) => {
        if (timeoutId) clearTimeout(timeoutId);
        log.error('Worker processing failed', error);
        reject(new Error('Failed to process large XER file in worker'));
        worker?.terminate();
      };
      
      // Send data to worker
      worker.postMessage({ buffer });
      
      // Timeout after 60 seconds for large files
      timeoutId = setTimeout(() => {
        worker?.terminate();
        reject(new Error('XER parsing timeout - file may be too large or complex'));
      }, 60000);
      
    } catch (error) {
      if (timeoutId) clearTimeout(timeoutId);
      worker?.terminate();
      reject(new Error('Failed to initialize parser worker: ' + (error instanceof Error ? error.message : 'Unknown error')));
    }
  });
}