import { Logger, Trace } from '../../observability/interface';
import { AuditTrail, AuditEntry } from '../../audit/interface';
import { CalendarService } from '../../calendar/interface';
import { Calendar, CalculationAudit } from '@/types/analysis';

export function createMockLogger(): jest.Mocked<Logger> {
  const mockTrace: jest.Mocked<Trace> = {
    end: jest.fn().mockReturnValue(100),
    error: jest.fn()
  };

  return {
    info: jest.fn(),
    error: jest.fn(),
    warn: jest.fn(),
    debug: jest.fn(),
    startTrace: jest.fn().mockReturnValue(mockTrace)
  };
}

export function createMockAuditTrail(): jest.Mocked<AuditTrail> {
  const mockAuditEntry: jest.Mocked<AuditEntry> = {
    id: 'mock-audit-id',
    addCalculation: jest.fn(),
    complete: jest.fn(),
    fail: jest.fn()
  };

  return {
    startCalculation: jest.fn().mockReturnValue(mockAuditEntry),
    recordAnalysis: jest.fn(),
    verifyIntegrity: jest.fn().mockResolvedValue({ valid: true })
  };
}

export function createMockCalendarService(): jest.Mocked<CalendarService> {
  return {
    addWorkingDays: jest.fn().mockImplementation((startDate: Date, days: number) => {
      const result = new Date(startDate);
      result.setDate(result.getDate() + days);
      return result;
    }),
    getWorkingDaysBetween: jest.fn().mockImplementation((start: Date, end: Date) => {
      const diffTime = Math.abs(end.getTime() - start.getTime());
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
      return diffDays;
    }),
    isWorkingDay: jest.fn().mockReturnValue(true),
    getNextWorkingDay: jest.fn().mockImplementation((date: Date) => {
      const result = new Date(date);
      result.setDate(result.getDate() + 1);
      return result;
    }),
    getPreviousWorkingDay: jest.fn().mockImplementation((date: Date) => {
      const result = new Date(date);
      result.setDate(result.getDate() - 1);
      return result;
    })
  };
}