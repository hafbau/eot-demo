import { Calendar } from '@/types/analysis';
import { CalendarService } from './interface';

export class CalendarServiceImpl implements CalendarService {
  private readonly calendarCache = new Map<string, ProcessedCalendar>();

  addWorkingDays(startDate: Date, days: number, calendar: Calendar): Date {
    if (days === 0) return new Date(startDate);

    const processedCalendar = this.processCalendar(calendar);
    const direction = days > 0 ? 1 : -1;
    let remainingDays = Math.abs(days);
    let currentDate = new Date(startDate);

    while (remainingDays > 0) {
      currentDate = this.addDays(currentDate, direction);
      if (this.isWorkingDayInternal(currentDate, processedCalendar)) {
        remainingDays--;
      }
    }

    return currentDate;
  }

  getWorkingDaysBetween(startDate: Date, endDate: Date, calendar: Calendar): number {
    const processedCalendar = this.processCalendar(calendar);
    const start = new Date(startDate);
    const end = new Date(endDate);
    
    // Ensure start is before end
    if (start > end) {
      return -this.getWorkingDaysBetween(end, start, calendar);
    }

    let workingDays = 0;
    const current = new Date(start);

    while (current <= end) {
      if (this.isWorkingDayInternal(current, processedCalendar)) {
        workingDays++;
      }
      current.setDate(current.getDate() + 1);
    }

    return workingDays;
  }

  isWorkingDay(date: Date, calendar: Calendar): boolean {
    const processedCalendar = this.processCalendar(calendar);
    return this.isWorkingDayInternal(date, processedCalendar);
  }

  getNextWorkingDay(date: Date, calendar: Calendar): Date {
    const processedCalendar = this.processCalendar(calendar);
    let nextDate = new Date(date);
    
    do {
      nextDate = this.addDays(nextDate, 1);
    } while (!this.isWorkingDayInternal(nextDate, processedCalendar));

    return nextDate;
  }

  getPreviousWorkingDay(date: Date, calendar: Calendar): Date {
    const processedCalendar = this.processCalendar(calendar);
    let prevDate = new Date(date);
    
    do {
      prevDate = this.addDays(prevDate, -1);
    } while (!this.isWorkingDayInternal(prevDate, processedCalendar));

    return prevDate;
  }

  private processCalendar(calendar: Calendar): ProcessedCalendar {
    const cacheKey = calendar.id;
    if (this.calendarCache.has(cacheKey)) {
      return this.calendarCache.get(cacheKey)!;
    }

    const processed: ProcessedCalendar = {
      workingDays: new Set(calendar.workingDays),
      holidays: new Set(calendar.holidays.map(h => this.dateToString(h))),
      exceptions: new Map(
        calendar.exceptions.map(e => [this.dateToString(e.date), e])
      )
    };

    this.calendarCache.set(cacheKey, processed);
    return processed;
  }

  private isWorkingDayInternal(date: Date, calendar: ProcessedCalendar): boolean {
    const dateStr = this.dateToString(date);
    
    // Check exceptions first (highest priority)
    if (calendar.exceptions.has(dateStr)) {
      return calendar.exceptions.get(dateStr)!.isWorking;
    }

    // Check if it's a holiday
    if (calendar.holidays.has(dateStr)) {
      return false;
    }

    // Check if it's a regular working day
    const dayOfWeek = date.getDay();
    return calendar.workingDays.has(dayOfWeek);
  }

  private addDays(date: Date, days: number): Date {
    const result = new Date(date);
    result.setDate(result.getDate() + days);
    return result;
  }

  private dateToString(date: Date): string {
    // Use ISO date format (YYYY-MM-DD) for consistent comparison
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }
}

interface ProcessedCalendar {
  workingDays: Set<number>;
  holidays: Set<string>;
  exceptions: Map<string, { isWorking: boolean; workingHours?: number }>;
}

// Export a singleton instance
export const calendarService = new CalendarServiceImpl();