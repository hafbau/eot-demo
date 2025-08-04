import { DelayEvent, DelayFragnet, Schedule } from '@/types/analysis';

export interface FragnetBuilder {
  /**
   * Builds a delay fragnet based on the delay event and schedule context
   * @param delayEvent The delay event containing impacted activities and dates
   * @param schedule The schedule to analyze for fragnet insertion
   * @returns A delay fragnet ready for insertion into the schedule
   */
  buildFragnet(delayEvent: DelayEvent, schedule: Schedule): Promise<DelayFragnet>;

  /**
   * Validates that a fragnet can be inserted without breaking schedule integrity
   * @param fragnet The fragnet to validate
   * @param schedule The target schedule
   * @returns Validation result with any issues found
   */
  validateFragnet(fragnet: DelayFragnet, schedule: Schedule): FragnetValidationResult;
}

export interface FragnetValidationResult {
  isValid: boolean;
  errors: string[];
  warnings: string[];
}

export interface FragnetOptions {
  /**
   * Strategy for linking the fragnet to existing activities
   */
  linkingStrategy: 'PARALLEL' | 'SEQUENTIAL' | 'MIXED';
  
  /**
   * Whether to automatically create milestone activities
   */
  createMilestones: boolean;
  
  /**
   * Prefix for generated activity IDs
   */
  activityPrefix: string;
  
  /**
   * Default calendar to use for new activities
   */
  defaultCalendarId: string;
}