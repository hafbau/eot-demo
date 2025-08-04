import { Schedule, ScheduleCalculationResult, FloatValues } from '@/types/analysis';

export interface CPMEngine {
  /**
   * Performs forward pass calculation to determine early start and early finish dates
   */
  calculateForwardPass(schedule: Schedule): ScheduleCalculationResult;

  /**
   * Performs backward pass calculation to determine late start and late finish dates
   */
  calculateBackwardPass(schedule: Schedule): ScheduleCalculationResult;

  /**
   * Identifies the critical path(s) in the schedule
   */
  identifyCriticalPath(schedule: Schedule): string[];

  /**
   * Calculates float values (total, free, interfering) for all activities
   */
  calculateFloat(schedule: Schedule): Map<string, FloatValues>;
}