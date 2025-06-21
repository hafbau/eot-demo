import { XER, Task } from 'xer-parser';
import { Activity, ScheduleSummary } from '@/types/analysis';

export async function parseXER(buffer: Uint8Array): Promise<ScheduleSummary> {
  try {
    // Use web worker for large files to avoid blocking
    if (buffer.length > 10 * 1024 * 1024) { // 10MB
      return await parseInWorker(buffer);
    }

    const text = new TextDecoder().decode(buffer);
    const xer = new XER(text);

    // Get the first project (most XER files have one project)
    const project = xer.projects[0];
    if (!project) {
      throw new Error('No project found in XER file');
    }

    // Transform tasks to our Activity format
    const activities: Activity[] = xer.tasks.map((task: Task) => ({
      id: generateActivityId(), // Generate internal UUID
      taskCode: task.taskCode, // Preserve original task code
      name: task.taskName,
      startDate: task.earlyStartDate.toDate(),
      endDate: task.earlyEndDate.toDate(),
      isCritical: task.totalFloat.hours === 0,
      totalFloat: task.totalFloat.hours,
      // Additional properties for compatibility
      duration: task.targetDrtn?.hours || task.remainDrtn?.hours || 0,
      wbs: task.wbs?.wbsName,
      predecessors: task.taskPredecessors.map(p => p.predTaskId.toString()),
      successors: [], // Will be calculated if needed
    }));

    // Calculate critical path using task codes (not internal IDs)
    const criticalPath = activities
      .filter(a => a.isCritical)
      .map(a => a.taskCode);

    return {
      projectName: project.projShortName || 'Unnamed Project',
      startDate: project.planStartDate.toDate(),
      endDate: project.planEndDate?.toDate() || project.scdEndDate?.toDate() || new Date(),
      activities,
      criticalPath,
      // Additional properties for UI
      totalActivities: activities.length,
      criticalActivities: criticalPath.length,
    };
  } catch (error) {
    console.error('XER parsing error:', error);
    throw new Error('Failed to parse XER file: ' + (error instanceof Error ? error.message : 'Unknown error'));
  }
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
    const worker = new Worker('/workers/xer-parser.worker.js');
    
    worker.postMessage({ buffer });
    
    worker.onmessage = (e) => {
      if (e.data.error) {
        reject(new Error(e.data.error));
      } else {
        resolve(e.data.result);
      }
      worker.terminate();
    };
    
    // Timeout after 30 seconds
    setTimeout(() => {
      worker.terminate();
      reject(new Error('Parser timeout'));
    }, 30000);
  });
}