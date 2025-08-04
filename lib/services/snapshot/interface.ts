import { Schedule, CalculationSnapshot } from '@/types/analysis';

export interface SnapshotService {
  /**
   * Captures a snapshot of the current schedule state
   * @param schedule The schedule to snapshot
   * @param stage The stage of analysis
   * @returns A calculation snapshot
   */
  capture(
    schedule: Schedule, 
    stage: 'PRE_IMPACT' | 'FRAGNET_INSERTED' | 'POST_IMPACT'
  ): Promise<CalculationSnapshot>;

  /**
   * Compares two snapshots to identify differences
   * @param before The before snapshot
   * @param after The after snapshot
   * @returns Differences between snapshots
   */
  compare(
    before: CalculationSnapshot,
    after: CalculationSnapshot
  ): SnapshotComparison;
}

export interface SnapshotComparison {
  completionDateChange: number;
  criticalPathChanged: boolean;
  activitiesChanged: number;
  totalFloatChange: number;
}