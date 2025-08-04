import { Calendar } from '@/types/analysis';
import { CalendarServiceImpl } from '../index';

describe('CalendarService', () => {
  let service: CalendarServiceImpl;
  let standardCalendar: Calendar;
  let customCalendar: Calendar;

  beforeEach(() => {
    service = new CalendarServiceImpl();
    
    // Standard 5-day work week calendar
    standardCalendar = {
      id: 'standard',
      name: 'Standard 5-Day Week',
      workingDays: [1, 2, 3, 4, 5], // Monday to Friday
      holidays: [
        new Date('2024-01-01'), // New Year's Day
        new Date('2024-12-25'), // Christmas
      ],
      exceptions: []
    };

    // Custom calendar with exceptions
    customCalendar = {
      id: 'custom',
      name: 'Custom Calendar',
      workingDays: [1, 2, 3, 4, 5, 6], // Monday to Saturday
      holidays: [
        new Date('2024-01-01'),
      ],
      exceptions: [
        {
          date: new Date('2024-01-06'), // Saturday exception - not working
          isWorking: false
        },
        {
          date: new Date('2024-01-07'), // Sunday exception - working
          isWorking: true,
          workingHours: 8
        }
      ]
    };
  });

  describe('isWorkingDay', () => {
    it('should correctly identify working days', () => {
      // Monday
      expect(service.isWorkingDay(new Date('2024-01-08'), standardCalendar)).toBe(true);
      // Friday
      expect(service.isWorkingDay(new Date('2024-01-12'), standardCalendar)).toBe(true);
      // Saturday
      expect(service.isWorkingDay(new Date('2024-01-13'), standardCalendar)).toBe(false);
      // Sunday
      expect(service.isWorkingDay(new Date('2024-01-14'), standardCalendar)).toBe(false);
    });

    it('should respect holidays', () => {
      // New Year's Day (Monday)
      expect(service.isWorkingDay(new Date('2024-01-01'), standardCalendar)).toBe(false);
      // Christmas (Wednesday)
      expect(service.isWorkingDay(new Date('2024-12-25'), standardCalendar)).toBe(false);
    });

    it('should respect calendar exceptions', () => {
      // Saturday exception - not working
      expect(service.isWorkingDay(new Date('2024-01-06'), customCalendar)).toBe(false);
      // Sunday exception - working
      expect(service.isWorkingDay(new Date('2024-01-07'), customCalendar)).toBe(true);
    });
  });

  describe('addWorkingDays', () => {
    it('should add positive working days correctly', () => {
      // Monday + 5 working days = Monday (next week)
      const start = new Date('2024-01-08'); // Monday
      const result = service.addWorkingDays(start, 5, standardCalendar);
      expect(result).toEqual(new Date('2024-01-15')); // Next Monday
    });

    it('should add negative working days correctly', () => {
      // Friday - 5 working days = Friday (previous week)
      const start = new Date('2024-01-12'); // Friday
      const result = service.addWorkingDays(start, -5, standardCalendar);
      expect(result).toEqual(new Date('2024-01-05')); // Previous Friday
    });

    it('should skip weekends when adding days', () => {
      // Friday + 1 working day = Monday
      const start = new Date('2024-01-12'); // Friday
      const result = service.addWorkingDays(start, 1, standardCalendar);
      expect(result).toEqual(new Date('2024-01-15')); // Monday
    });

    it('should skip holidays when adding days', () => {
      // December 24 + 1 working day = December 26 (skipping Christmas)
      const start = new Date('2024-12-24'); // Tuesday
      const result = service.addWorkingDays(start, 1, standardCalendar);
      expect(result).toEqual(new Date('2024-12-26')); // Thursday
    });

    it('should handle zero days', () => {
      const start = new Date('2024-01-08');
      const result = service.addWorkingDays(start, 0, standardCalendar);
      expect(result).toEqual(start);
    });
  });

  describe('getWorkingDaysBetween', () => {
    it('should calculate working days in a week correctly', () => {
      // Monday to Friday = 5 working days
      const start = new Date('2024-01-08'); // Monday
      const end = new Date('2024-01-12'); // Friday
      const days = service.getWorkingDaysBetween(start, end, standardCalendar);
      expect(days).toBe(5);
    });

    it('should exclude weekends from calculation', () => {
      // Friday to Monday = 2 working days (Friday and Monday)
      const start = new Date('2024-01-12'); // Friday
      const end = new Date('2024-01-15'); // Monday
      const days = service.getWorkingDaysBetween(start, end, standardCalendar);
      expect(days).toBe(2);
    });

    it('should exclude holidays from calculation', () => {
      // December 24 to December 26 = 2 working days (excluding Christmas)
      const start = new Date('2024-12-24'); // Tuesday
      const end = new Date('2024-12-26'); // Thursday
      const days = service.getWorkingDaysBetween(start, end, standardCalendar);
      expect(days).toBe(2);
    });

    it('should handle reversed dates', () => {
      const start = new Date('2024-01-12'); // Friday
      const end = new Date('2024-01-08'); // Monday
      const days = service.getWorkingDaysBetween(start, end, standardCalendar);
      expect(days).toBe(-5);
    });

    it('should handle same day', () => {
      const date = new Date('2024-01-08'); // Monday
      const days = service.getWorkingDaysBetween(date, date, standardCalendar);
      expect(days).toBe(1);
    });
  });

  describe('getNextWorkingDay', () => {
    it('should get next working day from weekday', () => {
      const monday = new Date('2024-01-08');
      const result = service.getNextWorkingDay(monday, standardCalendar);
      expect(result).toEqual(new Date('2024-01-09')); // Tuesday
    });

    it('should skip weekend', () => {
      const friday = new Date('2024-01-12');
      const result = service.getNextWorkingDay(friday, standardCalendar);
      expect(result).toEqual(new Date('2024-01-15')); // Monday
    });

    it('should skip holidays', () => {
      const dec24 = new Date('2024-12-24');
      const result = service.getNextWorkingDay(dec24, standardCalendar);
      expect(result).toEqual(new Date('2024-12-26')); // Thursday (skipping Christmas)
    });
  });

  describe('getPreviousWorkingDay', () => {
    it('should get previous working day from weekday', () => {
      const tuesday = new Date('2024-01-09');
      const result = service.getPreviousWorkingDay(tuesday, standardCalendar);
      expect(result).toEqual(new Date('2024-01-08')); // Monday
    });

    it('should skip weekend', () => {
      const monday = new Date('2024-01-15');
      const result = service.getPreviousWorkingDay(monday, standardCalendar);
      expect(result).toEqual(new Date('2024-01-12')); // Friday
    });

    it('should skip holidays', () => {
      const jan2 = new Date('2024-01-02');
      const result = service.getPreviousWorkingDay(jan2, standardCalendar);
      expect(result).toEqual(new Date('2023-12-29')); // Friday (skipping New Year)
    });
  });

  describe('caching', () => {
    it('should cache processed calendars', () => {
      // Call multiple times with same calendar
      const date = new Date('2024-01-08');
      
      // These calls should use cached calendar
      service.isWorkingDay(date, standardCalendar);
      service.isWorkingDay(date, standardCalendar);
      service.addWorkingDays(date, 5, standardCalendar);
      
      // Different calendar should create new cache entry
      service.isWorkingDay(date, customCalendar);
    });
  });

  describe('edge cases', () => {
    it('should handle calendars with no working days gracefully', () => {
      const noWorkDays: Calendar = {
        id: 'none',
        name: 'No Work Days',
        workingDays: [],
        holidays: [],
        exceptions: []
      };

      const date = new Date('2024-01-08');
      expect(service.isWorkingDay(date, noWorkDays)).toBe(false);
    });

    it('should handle calendars with all days as working days', () => {
      const allWorkDays: Calendar = {
        id: 'all',
        name: 'All Work Days',
        workingDays: [0, 1, 2, 3, 4, 5, 6], // All days
        holidays: [],
        exceptions: []
      };

      const date = new Date('2024-01-13'); // Saturday
      expect(service.isWorkingDay(date, allWorkDays)).toBe(true);
    });
  });
});