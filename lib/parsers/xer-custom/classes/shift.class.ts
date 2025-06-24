// Purpose: Contains the Shift class.

import { parse, format, differenceInHours, isWithinInterval, setHours, setMinutes } from "date-fns";


export class Shift {

    public durationHrs: number;
    public start: Date;
    public finish: Date;

    constructor(
        public startTime: string,
        public finishTime: string,
    ) {
        // Parse time strings to Date objects using today's date as base
        const baseDate = new Date();
        this.start = parse(startTime, 'HH:mm', baseDate);
        this.finish = parse(finishTime, 'HH:mm', baseDate);
        this.durationHrs = differenceInHours(this.finish, this.start);
    }

    /**
     * Determines if a given date falls within the shift's time window
     * @param date - A Date object to check
     * @returns {boolean} True if the time portion of the date falls between shift start and end times, false otherwise
     */
    inShift(date: Date): boolean {
        const hours = date.getHours();
        const minutes = date.getMinutes();
        const dateTime = setMinutes(setHours(this.start, hours), minutes);
        return isWithinInterval(dateTime, { start: this.start, end: this.finish });
    }

    shiftStart(date: Date): Date {
        const dateStr = format(date, 'yyyy-MM-dd');
        return parse(dateStr + ' ' + this.startTime, 'yyyy-MM-dd HH:mm', new Date());
    }

    shiftFinish(date: Date): Date {
        const dateStr = format(date, 'yyyy-MM-dd');
        return parse(dateStr + ' ' + this.finishTime, 'yyyy-MM-dd HH:mm', new Date());
    }

}