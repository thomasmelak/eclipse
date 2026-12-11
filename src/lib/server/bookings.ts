import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import type { Cookies } from '@sveltejs/kit';
import { currentEdition } from '#lib/config/edition.ts';
import { changeCutoffDays, refundTiers } from '#lib/config/policy.ts';
import { daysUntil, formatDay, nightsBetween, plural } from '#lib/dates.ts';
import type { AccommodationBooking, AccommodationOption, ISODate } from '#lib/types.ts';
import { read, update, type Data } from './db.ts';

export class BookingError extends Error {}

export const festivalNights = () => nightsBetween(currentEdition.startDate, currentEdition.endDate);

const normalizeRef = (ref: string) => ref.trim().toUpperCase();

export async function findBooking(ref: string) {
	const data = await read();
	const booking = data.accommodationBookings.find((b) => b.ref === normalizeRef(ref));
	if (!booking) return null;
	const attendee = data.attendees.find((a) => a.id === booking.attendeeId)!;
	const option = data.accommodationOptions.find((o) => o.id === booking.optionId)!;
	return { booking, attendee, option };
}

/** Finds a booking only when the email matches the attendee on it. */
export async function lookupBooking(ref: string, email: string) {
	const found = await findBooking(ref);
	if (!found) return null;
	return found.attendee.email.toLowerCase() === email.trim().toLowerCase() ? found : null;
}

/** Every booking held by the attendee with this email. On the live site this would email a sign-in link instead of opening straight away. */
export async function lookupByEmail(email: string) {
	const data = await read();
	const e = email.trim().toLowerCase();
	const ids = new Set(data.attendees.filter((a) => a.email.toLowerCase() === e).map((a) => a.id));
	return data.accommodationBookings.filter((b) => ids.has(b.attendeeId)).map((b) => b.ref);
}

/** Free units per option per festival night, ignoring the booking being changed. */
export function freeUnits(data: Data, excludeRef?: string) {
	const nights = festivalNights();
	const result: Record<string, Record<ISODate, number>> = {};
	for (const option of data.accommodationOptions) {
		const taken = data.accommodationBookings.filter(
			(b) => b.optionId === option.id && b.status === 'confirmed' && b.ref !== excludeRef
		);
		result[option.id] = Object.fromEntries(
			nights.map((night) => [
				night,
				option.totalUnits - taken.filter((b) => b.checkIn <= night && night < b.checkOut).length
			])
		);
	}
	return result;
}

export function canChange(booking: AccommodationBooking, now = new Date()) {
	return booking.status === 'confirmed' && daysUntil(booking.checkIn, now) >= changeCutoffDays;
}

export function refundFor(booking: AccommodationBooking, now = new Date()) {
	const days = daysUntil(booking.checkIn, now);
	const tier = refundTiers.find((t) => days >= t.minDaysBefore) ?? { percent: 0 };
	// Anything paid above the current price (after a downgrade) always comes back in full.
	const overpaid = Math.max(0, booking.amountPaid - booking.total);
	const paidForStay = Math.min(booking.total, booking.amountPaid);
	return {
		percent: tier.percent,
		amount: overpaid + Math.round((paidForStay * tier.percent) / 100)
	};
}

export interface ChangeRequest {
	optionId: string;
	checkIn: ISODate;
	checkOut: ISODate;
	guests: number;
}

export function validateChange(
	data: Data,
	booking: AccommodationBooking,
	req: ChangeRequest
): { option: AccommodationOption; total: number } {
	if (!canChange(booking)) {
		throw new BookingError(
			`Changes close ${plural(changeCutoffDays, 'day')} before check-in. Message the crew if you need help.`
		);
	}
	const option = data.accommodationOptions.find(
		(o) => o.id === req.optionId && o.editionId === booking.editionId
	);
	if (!option) throw new BookingError('Pick a room or tent from the list.');

	const nights = festivalNights();
	if (!nights.includes(req.checkIn) || req.checkOut <= req.checkIn || req.checkOut > currentEdition.endDate) {
		throw new BookingError(
			`Pick dates between ${formatDay(currentEdition.startDate)} and ${formatDay(currentEdition.endDate)}.`
		);
	}
	if (!Number.isInteger(req.guests) || req.guests < 1) {
		throw new BookingError('Add at least one guest.');
	}
	if (req.guests > option.capacity) {
		throw new BookingError(`${option.name} sleeps up to ${option.capacity}. Pick a bigger option or fewer guests.`);
	}

	const free = freeUnits(data, booking.ref)[option.id];
	const full = nightsBetween(req.checkIn, req.checkOut).filter((n) => free[n] < 1);
	if (full.length) {
		throw new BookingError(`${option.name} is full on ${full.map(formatDay).join(' and ')}. Try other nights or another option.`);
	}

	const total = option.pricePerNight * nightsBetween(req.checkIn, req.checkOut).length;
	return { option, total };
}

export async function changeBooking(ref: string, req: ChangeRequest) {
	return update((data) => {
		const booking = data.accommodationBookings.find((b) => b.ref === normalizeRef(ref));
		if (!booking) throw new BookingError('We couldn’t find that booking.');
		const { option, total } = validateChange(data, booking, req);

		const now = new Date().toISOString();
		const nights = nightsBetween(req.checkIn, req.checkOut).length;
		Object.assign(booking, {
			optionId: option.id,
			checkIn: req.checkIn,
			checkOut: req.checkOut,
			guests: req.guests,
			total,
			updatedAt: now
		});
		booking.history.push({
			at: now,
			action: 'changed',
			detail: `${option.name}, ${plural(nights, 'night')}, ${plural(req.guests, 'guest')}`
		});
		return booking;
	});
}

export async function cancelBooking(ref: string) {
	return update((data) => {
		const booking = data.accommodationBookings.find((b) => b.ref === normalizeRef(ref));
		if (!booking) throw new BookingError('We couldn’t find that booking.');
		if (booking.status === 'cancelled') throw new BookingError('This booking is already cancelled.');

		const now = new Date().toISOString();
		const refund = refundFor(booking);
		booking.status = 'cancelled';
		booking.cancelledAt = now;
		booking.updatedAt = now;
		booking.refundAmount = refund.amount;
		booking.history.push({ at: now, action: 'cancelled', detail: `Refund of ${refund.percent}%` });
		return booking;
	});
}

// --- Access -----------------------------------------------------------------
// Looking a booking up with its reference and email unlocks it for this browser
// through a signed cookie, so the reference alone can't open someone's booking.

const COOKIE = 'eclipse_bookings';
const secret = process.env.BOOKING_SECRET || randomBytes(32).toString('hex');

function sign(value: string) {
	return createHmac('sha256', secret).update(value).digest('base64url');
}

export function unlockedRefs(cookies: Cookies): string[] {
	const raw = cookies.get(COOKIE);
	if (!raw) return [];
	const [value, sig] = raw.split('.');
	if (!value || !sig) return [];
	const expected = Buffer.from(sign(value));
	const given = Buffer.from(sig);
	if (expected.length !== given.length || !timingSafeEqual(expected, given)) return [];
	return Buffer.from(value, 'base64url').toString().split(',').filter(Boolean);
}

export function unlock(cookies: Cookies, ref: string) {
	const refs = [...new Set([normalizeRef(ref), ...unlockedRefs(cookies)])].slice(0, 10);
	const value = Buffer.from(refs.join(',')).toString('base64url');
	cookies.set(COOKIE, `${value}.${sign(value)}`, {
		path: '/bookings',
		httpOnly: true,
		sameSite: 'lax',
		maxAge: 60 * 60 * 24 * 30
	});
}

export function lockAll(cookies: Cookies) {
	cookies.delete(COOKIE, { path: '/bookings' });
}
