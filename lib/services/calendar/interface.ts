import { Calendar } from '@/types/analysis';

export interface CalendarService {
  /**
   * Adds working days to a date, considering weekends and holidays
   * @param startDate The starting date
   * @param days Number of working days to add (can be negative)
   * @param calendar The calendar to use for working day calculation
   * @returns The resulting date after adding working days
   */
  addWorkingDays(startDate: Date, days: number, calendar: Calendar): Date;

  /**
   * Calculates the number of working days between two dates
   * @param startDate The start date
   * @param endDate The end date
   * @param calendar The calendar to use for working day calculation
   * @returns Number of working days between the dates
   */
  getWorkingDaysBetween(startDate: Date, endDate: Date, calendar: Calendar): number;

  /**
   * Checks if a specific date is a working day
   * @param date The date to check
   * @param calendar The calendar to use
   * @returns True if the date is a working day
   */
  isWorkingDay(date: Date, calendar: Calendar): boolean;

  /**
   * Gets the next working day from a given date
   * @param date The starting date
   * @param calendar The calendar to use
   * @returns The next working day
   */
  getNextWorkingDay(date: Date, calendar: Calendar): Date;

  /**
   * Gets the previous working day from a given date
   * @param date The starting date
   * @param calendar The calendar to use
   * @returns The previous working day
   */
  getPreviousWorkingDay(date: Date, calendar: Calendar): Date;
}