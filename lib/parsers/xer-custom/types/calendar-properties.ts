import { Shift } from "../classes/shift.class";

export type CalendarProperties = {
	weekdays: Array<Shift>[];
	exceptions: Array<{
		date: Date;
		shifts: Array<Shift> | null;
	}>;
};
