import { AuditEntry, CalculationAudit, AnalysisAudit, IntegrityCheckResult } from '@/types/analysis';

export interface AuditTrail {
  /**
   * Start a new calculation audit trail
   */
  startCalculation(type: string, scheduleId: string): AuditEntry;

  /**
   * Record a complete analysis
   */
  recordAnalysis(analysis: AnalysisAudit): void;

  /**
   * Verify integrity of audit records
   */
  verifyIntegrity(analysisId: string): Promise<IntegrityCheckResult>;
}

export interface AuditRepository {
  save(record: any): Promise<void>;
  findByAnalysisId(analysisId: string): Promise<any[]>;
}