import { currentEdition } from '#lib/config/edition.ts';
import type { Data } from './db.ts';
import type { PickupPoint, ShuttleSeat, ShuttleSettings, ShuttleTrip } from '#lib/shuttle/types.ts';

/** Demo data so the site works out of the box. Replace with real data when ticketing is wired in. */
export function seed(): Data {
	const now = new Date().toISOString();
	const e = currentEdition.id;

	return {
		attendees: [
			{ id: 'att_demo_1', name: 'Selam Tesfaye', email: 'selam@example.com', createdAt: now },
			{ id: 'att_demo_2', name: 'Dawit Bekele', email: 'dawit@example.com', createdAt: now }
		],
		accommodationOptions: [
			{
				id: 'lakeside-room',
				editionId: e,
				kind: 'room',
				name: 'Lakeside Room',
				tagline: 'Wake up to the lake. Real bed, real shower.',
				capacity: 2,
				pricePerNight: 6500,
				totalUnits: 20,
				emoji: '🌅'
			},
			{
				id: 'garden-bungalow',
				editionId: e,
				kind: 'room',
				name: 'Garden Bungalow',
				tagline: 'Room for the whole crew under the acacias.',
				capacity: 4,
				pricePerNight: 9800,
				totalUnits: 10,
				emoji: '🌿'
			},
			{
				id: 'pitched-tent',
				editionId: e,
				kind: 'tent',
				name: 'Pre-pitched Tent',
				tagline: 'We set it up, you fall into it at sunrise.',
				capacity: 2,
				pricePerNight: 2200,
				totalUnits: 60,
				emoji: '⛺'
			},
			{
				id: 'bell-tent',
				editionId: e,
				kind: 'tent',
				name: 'Glamping Bell Tent',
				tagline: 'Mattresses, fairy lights and a rug. Fancy camping.',
				capacity: 4,
				pricePerNight: 4800,
				totalUnits: 15,
				emoji: '✨'
			},
			{
				id: 'byo-pitch',
				editionId: e,
				kind: 'tent',
				name: 'Bring-your-own Pitch',
				tagline: 'Your tent, our shore. Classic Eclipse.',
				capacity: 3,
				pricePerNight: 900,
				totalUnits: 120,
				emoji: '🏕️'
			}
		],
		accommodationBookings: [
			{
				ref: 'ECL-LAKE1',
				attendeeId: 'att_demo_1',
				editionId: e,
				optionId: 'lakeside-room',
				checkIn: '2026-12-30',
				checkOut: '2027-01-02',
				guests: 2,
				status: 'confirmed',
				total: 6500 * 3,
				amountPaid: 6500 * 3,
				createdAt: now,
				updatedAt: now,
				history: [{ at: now, action: 'created', detail: 'Lakeside Room, 3 nights, 2 guests' }]
			},
			{
				ref: 'ECL-TENT2',
				attendeeId: 'att_demo_2',
				editionId: e,
				optionId: 'pitched-tent',
				checkIn: '2026-12-31',
				checkOut: '2027-01-02',
				guests: 1,
				status: 'confirmed',
				total: 2200 * 2,
				amountPaid: 2200 * 2,
				createdAt: now,
				updatedAt: now,
				history: [{ at: now, action: 'created', detail: 'Pre-pitched Tent, 2 nights, 1 guest' }]
			}
		],
		...shuttleSeed()
	};
}

/** Default pickup point, buses and lunch stop for the shuttle. */
export function shuttleSeed(): {
	pickupPoints: PickupPoint[];
	shuttleTrips: ShuttleTrip[];
	shuttleSeats: ShuttleSeat[];
	shuttleSettings: ShuttleSettings;
} {
	const now = new Date().toISOString();
	const e = currentEdition.id;
	const bus = (id: string, busName: string, departsAt: string): ShuttleTrip => ({
		id,
		editionId: e,
		busName,
		pickupPointId: 'atmosphere',
		departsAt,
		seats: 30,
		status: 'scheduled',
		progress: 0,
		note: '',
		updatedAt: now
	});
	return {
		pickupPoints: [
			{
				id: 'atmosphere',
				name: 'Atmosphere',
				details: 'Atmosphere on Zimbabwe Street, Bole. The bus waits out front.',
				lat: 8.989318,
				lng: 38.783937
			}
		],
		// Everyone leaves together. Add more buses at the same time if one fills up.
		shuttleTrips: [bus('eclipse-bus', 'The Eclipse bus', `${currentEdition.startDate}T08:00:00+03:00`)],
		shuttleSeats: [],
		shuttleSettings: { lunchPlace: 'Ziway town', lunchMinutes: 60 }
	};
}
