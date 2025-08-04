import { 
  AuditEntry, 
  CalculationAudit, 
  AnalysisAudit, 
  IntegrityCheckResult 
} from '@/types/analysis';
import { AuditTrail, AuditRepository } from './interface';
import { createHash, createSign, createVerify } from 'crypto';

export class AuditTrailImpl implements AuditTrail {
  constructor(
    private readonly repository: AuditRepository
  ) {}

  startCalculation(type: string, scheduleId: string): AuditEntry {
    const entryId = this.generateId();
    const entry = new AuditEntryImpl(entryId, type, scheduleId, this.repository);
    
    // Store initial entry
    this.repository.save({
      id: entryId,
      type,
      scheduleId,
      status: 'STARTED',
      startTime: new Date(),
      checksum: this.generateChecksum({ type, scheduleId })
    });

    return entry;
  }

  recordAnalysis(analysis: AnalysisAudit): void {
    const record = {
      ...analysis,
      hash: this.hash(JSON.stringify(analysis)),
      timestamp: new Date()
    };

    this.repository.save(record);
  }

  async verifyIntegrity(analysisId: string): Promise<IntegrityCheckResult> {
    try {
      const records = await this.repository.findByAnalysisId(analysisId);
      
      for (const record of records) {
        const recordCopy = { ...record };
        delete recordCopy.hash;
        
        const expectedHash = this.hash(JSON.stringify(recordCopy));
        
        if (record.hash !== expectedHash) {
          return {
            valid: false,
            reason: 'Hash mismatch',
            recordId: record.id
          };
        }
      }

      return { valid: true };
    } catch (error) {
      return {
        valid: false,
        reason: `Verification error: ${(error as Error).message}`
      };
    }
  }

  private generateId(): string {
    return `AUDIT_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  private generateChecksum(data: any): string {
    return createHash('sha256').update(JSON.stringify(data)).digest('hex');
  }

  private hash(data: string): string {
    return createHash('sha256').update(data).digest('hex');
  }
}

class AuditEntryImpl implements AuditEntry {
  private calculations: CalculationAudit[] = [];
  private completed = false;

  constructor(
    public readonly id: string,
    private readonly type: string,
    private readonly scheduleId: string,
    private readonly repository: AuditRepository
  ) {}

  addCalculation(calc: CalculationAudit): void {
    if (this.completed) {
      throw new Error('Cannot add calculations to completed audit entry');
    }

    this.calculations.push(calc);
    
    // Store calculation immediately
    this.repository.save({
      id: `${this.id}_calc_${this.calculations.length}`,
      auditEntryId: this.id,
      type: 'CALCULATION',
      ...calc
    });
  }

  complete(result: any): void {
    if (this.completed) {
      throw new Error('Audit entry already completed');
    }

    this.completed = true;
    
    this.repository.save({
      id: this.id,
      type: this.type,
      scheduleId: this.scheduleId,
      status: 'COMPLETED',
      endTime: new Date(),
      result,
      calculationCount: this.calculations.length
    });
  }

  fail(error: any): void {
    if (this.completed) {
      throw new Error('Audit entry already completed');
    }

    this.completed = true;
    
    this.repository.save({
      id: this.id,
      type: this.type,
      scheduleId: this.scheduleId,
      status: 'FAILED',
      endTime: new Date(),
      error: error instanceof Error ? error.message : String(error),
      calculationCount: this.calculations.length
    });
  }
}

// Simple in-memory implementation for testing
export class InMemoryAuditRepository implements AuditRepository {
  private records: Map<string, any> = new Map();

  async save(record: any): Promise<void> {
    this.records.set(record.id || `record_${Date.now()}`, record);
  }

  async findByAnalysisId(analysisId: string): Promise<any[]> {
    const results: any[] = [];
    
    for (const record of this.records.values()) {
      if (record.analysisId === analysisId || 
          record.auditEntryId?.includes(analysisId)) {
        results.push(record);
      }
    }
    
    return results;
  }
}