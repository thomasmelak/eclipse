import { randomBytes } from 'node:crypto';
import { currentEdition } from '#lib/config/edition.ts';
import type { Attendee } from '#lib/types.ts';
import type {
	BusStatus,
	PickupPoint,
	ShuttleSeat,
	ShuttleSettings,
	ShuttleTrip
} from '#lib/shuttle/types.ts';
import { STATUSES } from '#lib/shuttle/types.ts';
import { read, update, type Data } from './db.ts';
import { shuttleSeed } from './seed.ts';

/** A friendly error to show riders or organizers as is. */
export class ShuttleError extends Error {}

export interface TripView extends ShuttleTrip {
	pickup: PickupPoint | null;
	seatsTaken: number;
	seatsLeft: number;
}

export interface ShuttleView {
	pickupPoints: PickupPoint[];
	trips: TripView[];
	settings: ShuttleSettings;
}

/** Older data files won't have the shuttle tables yet; fill them from the seed. */
function ensure(d: Data) {
	const s = shuttleSeed();
	d.pickupPoints ??= s.pickupPoints;
	d.shuttleTrips ??= s.shuttleTrips;
	d.shuttleSeats ??= s.shuttleSeats;
	d.shuttleSettings ??= s.shuttleSettings;
	return d as Required<Data>;
}

function taken(d: Required<Data>, tripId: string) {
	return d.shuttleSeats
		.filter((s) => s.tripId === tripId && s.status === 'confirmed')
		.reduce((n, s) => n + s.seats, 0);
}

function view(d: Required<Data>): ShuttleView {
	return {
		pickupPoints: d.pickupPoints,
		settings: d.shuttleSettings,
		trips: d.shuttleTrips
			.filter((t) => t.editionId === currentEdition.id)
			.map((t) => {
				const seatsTaken = taken(d, t.id);
				return {
					...t,
					pickup: d.pickupPoints.find((p) => p.id === t.pickupPointId) ?? null,
					seatsTaken,
					seatsLeft: Math.max(0, t.seats - seatsTaken)
				};
			})
			.sort((a, b) => a.departsAt.localeCompare(b.departsAt))
	};
}

export async function getShuttle(): Promise<ShuttleView> {
	return structuredClone(view(ensure(structuredClone(await read()))));
}

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function newCode() {
	return 'BUS-' + Array.from(randomBytes(5), (b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join('');
}

function slug(s: string) {
	return s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || randomBytes(3).toString('hex');
}

export const isBookable = (s: BusStatus) => s === 'scheduled' || s === 'boarding';

export interface SeatRequest {
	/** Leave empty to put the rider on the first bus with room. */
	tripId?: string;
	name: string;
	email: string;
	phone: string;
	seats: number;
}

/** Reserve seats, linking them to the attendee with this email (created if new). */
export function reserveSeats(req: SeatRequest) {
	return update((raw) => {
		const d = ensure(raw);
		const open = d.shuttleTrips
			.filter((t) => t.editionId === currentEdition.id && isBookable(t.status))
			.sort((a, b) => a.departsAt.localeCompare(b.departsAt));
		if (!open.length) throw new ShuttleError('The bus has already left. Ask the crew about getting a ride.');
		const trip = req.tripId
			? open.find((t) => t.id === req.tripId)
			: open.find((t) => t.seats - taken(d, t.id) >= req.seats);
		if (!trip) {
			const left = open.reduce((n, t) => n + Math.max(0, t.seats - taken(d, t.id)), 0);
			throw new ShuttleError(
				left > 0
					? `Only ${left} seat${left === 1 ? '' : 's'} left together. Try fewer seats.`
					: 'The bus is full. Message the crew and we’ll try to add another one.'
			);
		}
		const left = trip.seats - taken(d, trip.id);
		if (req.seats > left) throw new ShuttleError(`${trip.busName} has ${left} seat${left === 1 ? '' : 's'} left.`);

		const email = req.email.toLowerCase();
		let attendee: Attendee | undefined = d.attendees.find((a) => a.email.toLowerCase() === email);
		if (!attendee) {
			attendee = {
				id: `att_${randomBytes(6).toString('hex')}`,
				name: req.name,
				email: req.email,
				phone: req.phone,
				createdAt: new Date().toISOString()
			};
			d.attendees.push(attendee);
		} else if (!attendee.phone) {
			attendee.phone = req.phone;
		}

		const existing = d.shuttleSeats.find(
			(s) =>
				s.attendeeId === attendee.id &&
				s.status === 'confirmed' &&
				d.shuttleTrips.some((t) => t.id === s.tripId && t.editionId === currentEdition.id)
		);
		if (existing) throw new ShuttleError(`You already have a seat on the bus. Your code is ${existing.code}.`);

		let code = newCode();
		while (d.shuttleSeats.some((s) => s.code === code)) code = newCode();
		const seat: ShuttleSeat = {
			code,
			tripId: trip.id,
			attendeeId: attendee.id,
			seats: req.seats,
			status: 'confirmed',
			createdAt: new Date().toISOString()
		};
		d.shuttleSeats.push(seat);
		return seat;
	});
}

export async function getSeat(code: string) {
	const d = ensure(structuredClone(await read()));
	const seat = d.shuttleSeats.find((s) => s.code === code.toUpperCase());
	if (!seat) return null;
	const v = view(d);
	return {
		seat,
		attendee: d.attendees.find((a) => a.id === seat.attendeeId) ?? null,
		trip: v.trips.find((t) => t.id === seat.tripId) ?? null,
		settings: v.settings
	};
}

export function cancelSeats(code: string) {
	return update((raw) => {
		const d = ensure(raw);
		const seat = d.shuttleSeats.find((s) => s.code === code.toUpperCase());
		if (!seat || seat.status === 'cancelled') throw new ShuttleError('Those seats are already cancelled.');
		seat.status = 'cancelled';
		seat.cancelledAt = new Date().toISOString();
	});
}

/* ---------- Organizer actions ---------- */

export async function getPassengers(tripId: string) {
	const d = ensure(structuredClone(await read()));
	return d.shuttleSeats
		.filter((s) => s.tripId === tripId && s.status === 'confirmed')
		.map((s) => ({ ...s, attendee: d.attendees.find((a) => a.id === s.attendeeId) ?? null }));
}

export function setStatus(id: string, status: BusStatus, progress: number, note: string) {
	if (!STATUSES.includes(status)) throw new ShuttleError('Unknown status.');
	return update((raw) => {
		const trip = ensure(raw).shuttleTrips.find((t) => t.id === id);
		if (!trip) throw new ShuttleError('Unknown bus.');
		trip.status = status;
		trip.progress = Math.min(1, Math.max(0, progress));
		trip.note = note.slice(0, 200);
		trip.updatedAt = new Date().toISOString();
	});
}

export function saveTrip(t: { id?: string; busName: string; pickupPointId: string; departsAt: string; seats: number }) {
	return update((raw) => {
		const d = ensure(raw);
		if (!d.pickupPoints.some((p) => p.id === t.pickupPointId)) throw new ShuttleError('Pick a pickup point.');
		const now = new Date().toISOString();
		const existing = t.id ? d.shuttleTrips.find((x) => x.id === t.id) : undefined;
		if (existing) {
			if (t.seats < taken(d, existing.id))
				throw new ShuttleError(`${taken(d, existing.id)} seats are already booked on ${existing.busName}.`);
			Object.assign(existing, { busName: t.busName, pickupPointId: t.pickupPointId, departsAt: t.departsAt, seats: t.seats, updatedAt: now });
			return;
		}
		let id = slug(t.busName);
		while (d.shuttleTrips.some((x) => x.id === id)) id += '-2';
		d.shuttleTrips.push({
			id,
			editionId: currentEdition.id,
			busName: t.busName,
			pickupPointId: t.pickupPointId,
			departsAt: t.departsAt,
			seats: t.seats,
			status: 'scheduled',
			progress: 0,
			note: '',
			updatedAt: now
		});
	});
}

export function deleteTrip(id: string) {
	return update((raw) => {
		const d = ensure(raw);
		if (taken(d, id) > 0) throw new ShuttleError('People have seats on this bus. Cancel their seats first.');
		d.shuttleTrips = d.shuttleTrips.filter((t) => t.id !== id);
	});
}

export function savePickupPoint(p: Omit<PickupPoint, 'id'> & { id?: string }) {
	return update((raw) => {
		const d = ensure(raw);
		const existing = p.id ? d.pickupPoints.find((x) => x.id === p.id) : undefined;
		if (existing) {
			Object.assign(existing, { name: p.name, details: p.details, lat: p.lat, lng: p.lng });
			return;
		}
		let id = slug(p.name);
		while (d.pickupPoints.some((x) => x.id === id)) id += '-2';
		d.pickupPoints.push({ id, name: p.name, details: p.details, lat: p.lat, lng: p.lng });
	});
}

export function deletePickupPoint(id: string) {
	return update((raw) => {
		const d = ensure(raw);
		if (d.shuttleTrips.some((t) => t.pickupPointId === id))
			throw new ShuttleError('A bus still leaves from here. Move or delete that bus first.');
		d.pickupPoints = d.pickupPoints.filter((p) => p.id !== id);
	});
}

export function saveSettings(s: ShuttleSettings) {
	return update((raw) => {
		ensure(raw).shuttleSettings = s;
	});
}
