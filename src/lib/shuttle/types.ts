import type { ISODateTime } from '#lib/types.ts';

export type BusStatus =
	| 'scheduled'
	| 'boarding'
	| 'departed'
	| 'en_route'
	| 'lunch_break'
	| 'arrived'
	| 'delayed';

/** A common meeting spot where attendees get picked up. */
export interface PickupPoint {
	id: string;
	name: string;
	/** How to find the exact spot, shown to riders. */
	details: string;
	lat: number;
	lng: number;
}

/** One bus run from a pickup point to Langano. */
export interface ShuttleTrip {
	id: string;
	editionId: string;
	busName: string;
	pickupPointId: string;
	departsAt: ISODateTime;
	seats: number;
	status: BusStatus;
	/** Position on the road, on the same 0 (Addis) to 1 (Langano) scale as the 3D route and routeStops. */
	progress: number;
	/** Short note from the crew, shown on the status page. */
	note: string;
	updatedAt: ISODateTime;
}

/** Seats an attendee holds on a trip. */
export interface ShuttleSeat {
	code: string;
	tripId: string;
	attendeeId: string;
	seats: number;
	status: 'confirmed' | 'cancelled';
	createdAt: ISODateTime;
	cancelledAt?: ISODateTime;
}

export interface ShuttleSettings {
	/** Where in Ziway the buses stop for lunch. */
	lunchPlace: string;
	/** How long the lunch break lasts, in minutes. */
	lunchMinutes: number;
}

export const STATUSES: BusStatus[] = [
	'scheduled',
	'boarding',
	'departed',
	'en_route',
	'lunch_break',
	'arrived',
	'delayed'
];

export const STATUS_LABEL: Record<BusStatus, string> = {
	scheduled: 'Not left yet',
	boarding: 'Boarding now',
	departed: 'Just left',
	en_route: 'On the road',
	lunch_break: 'Lunch break',
	arrived: 'Arrived at Langano',
	delayed: 'Running late'
};

/** What riders see when the crew hasn't written a note. */
export const STATUS_LINE: Record<BusStatus, string> = {
	scheduled: 'The bus is parked and waiting. Pack light, bring a jacket for the night.',
	boarding: 'Doors are open. Show your seat code to the crew and grab a window.',
	departed: 'Wheels are rolling. Say bye to the city.',
	en_route: 'Cruising down the Rift Valley with the windows down.',
	lunch_break: 'Stopped in Ziway to eat and stretch. Back on the road soon.',
	arrived: 'Lake in sight. Find your tent, the sound system is warming up.',
	delayed: 'Small hiccup on the road. The crew will post an update here.'
};

export const STATUS_EMOJI: Record<BusStatus, string> = {
	scheduled: '🅿️',
	boarding: '🎒',
	departed: '🚌',
	en_route: '🛣️',
	lunch_break: '🍲',
	arrived: '🏕️',
	delayed: '🔧'
};
