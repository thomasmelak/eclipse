import type { ISODate } from '#lib/types.ts';

const DAY = 86_400_000;

export function toUTC(d: ISODate) {
	return Date.parse(`${d}T00:00:00Z`);
}

export function addDays(d: ISODate, n: number): ISODate {
	return new Date(toUTC(d) + n * DAY).toISOString().slice(0, 10);
}

/** Every night from `from` up to (not including) `to`. */
export function nightsBetween(from: ISODate, to: ISODate): ISODate[] {
	const out: ISODate[] = [];
	for (let d = from; d < to; d = addDays(d, 1)) out.push(d);
	return out;
}

/** Whole days from `now` until the start of `d`. */
export function daysUntil(d: ISODate, now = new Date()) {
	const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
	return Math.round((toUTC(d) - today) / DAY);
}

const dayFmt = new Intl.DateTimeFormat('en-GB', {
	weekday: 'short',
	day: 'numeric',
	month: 'short',
	timeZone: 'UTC'
});

export function formatDay(d: ISODate) {
	return dayFmt.format(toUTC(d));
}

const birr = new Intl.NumberFormat('en-US');

export function formatBirr(n: number) {
	return `${birr.format(Math.round(n))} ETB`;
}

export function plural(n: number, one: string, many = `${one}s`) {
	return `${n} ${n === 1 ? one : many}`;
}
