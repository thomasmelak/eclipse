// Booking rules. These are starting values; confirm them with the Eclipse team.

/** Changes close this many days before check-in. */
export const changeCutoffDays = 3;

/** Refund on cancellation, by days left before check-in. First matching tier wins. */
export const refundTiers: { minDaysBefore: number; percent: number }[] = [
	{ minDaysBefore: 14, percent: 100 },
	{ minDaysBefore: 3, percent: 50 },
	{ minDaysBefore: 0, percent: 0 }
];
