import type { Edition } from '#lib/types.ts';

// TODO: the posters still say "DEC [DATE] 2026"; update once the dates are final.
export const currentEdition: Edition = {
	id: 'langano-2026-nye',
	name: 'New Years Edition',
	location: 'Lake Langano',
	startDate: '2026-12-30',
	endDate: '2027-01-02'
};

export interface RouteStop {
	id: string;
	name: string;
	/** Distance along the 3D route, 0 (Addis) to 1 (Langano). */
	at: number;
	line: string;
	blurb: string;
}

/** The road trip every attendee takes: Addis Ababa to Lake Langano. */
export const routeStops: RouteStop[] = [
	{
		id: 'addis',
		name: 'Addis Ababa',
		at: 0,
		line: 'Load the van.',
		blurb: 'Bags on the roof rack, playlist on shuffle, city in the mirror.'
	},
	{
		id: 'mojo',
		name: 'Mojo',
		at: 0.28,
		line: 'Windows down.',
		blurb: 'The highway opens up and the bass starts doing its thing.'
	},
	{
		id: 'meki',
		name: 'Meki',
		at: 0.52,
		line: 'Acacia country.',
		blurb: 'Flat-top trees, rift valley light and a van full of strangers becoming friends.'
	},
	{
		id: 'ziway',
		name: 'Ziway',
		at: 0.74,
		line: 'Lunch break.',
		blurb: 'Stretch, eat, refuel. The lake is close now.'
	},
	{
		id: 'langano',
		name: 'Lake Langano',
		at: 1,
		line: 'Dance till the sun comes back.',
		blurb: 'Camping, campfires and Afro house from the last light of the day to the first.'
	}
];
