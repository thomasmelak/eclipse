// Content carried over from the current site: the record, partners, passes, merch and the field manual.
// Partner names are placeholders on the current site too.
export const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI', 'XVII'];

export interface Chapter {
	n: string;
	observed?: boolean;
	current?: boolean;
	place?: string;
	water?: string;
	pos?: string;
	dates?: string;
	note?: string;
	billed?: string;
	text?: string;
}
export interface Pass {
	id: string;
	name: string;
	line: string;
	price: number;
	popular?: boolean;
	includes: string[];
}
export interface MerchItem {
	id: string;
	name: string;
	kind: 'Apparel' | 'Accessories' | 'Print';
	price: number;
	edition?: string;
	sizes?: string[];
}

export const CHAPTERS: Chapter[] = [
	...ROMAN.slice(0, 14).map((n) => ({ n, observed: false })),
	{
		n: 'XV', observed: true, place: 'Pelican Paradise Resort, Bishoftu', water: 'Lake Babugaya', pos: '08.8°N 39.0°E', dates: 'Jun 2026',
		note: 'exact dates unconfirmed, recapped 19 June',
		text: 'Venture Addis posted it as "Moments from the 15th Edition". A crater-lake resort an hour southeast of Addis, sound going until the light came back.'
	},
	{
		n: 'XVI', observed: true, place: 'Lake Langano', water: 'Rift Valley', pos: '07.60°N 38.72°E', dates: '3 to 5 Jul 2026', billed: 'ORVA, GEE',
		text: 'Three nights on the shore, about three hours south of Addis. Tickets ran through Afromile and Pazimo.'
	},
	{ n: 'XVII', current: true, place: 'Lake Langano', water: 'Rift Valley', pos: '07.60°N 38.72°E', dates: '30 Dec 2026 to 2 Jan 2027', text: "New Year's on the shore. This is the one the bus is going to." }
];

export const PARTNERS: [string, string, string][] = [
	['Rift Valley Brewing', 'Beer', 'XI'],
	['Afrolink', 'Ticketing', 'IX'],
	['Terra Nomad', 'Outfitting', 'XIII'],
	['Highland Roasters', 'Coffee', 'XII'],
	['Meskel Sound', 'Rig and stage', 'VII'],
	['Bahir Water', 'Water', 'XIV'],
	['Solaris Field Power', 'Power', 'XV'],
	['Addis Film Union', 'Documentation', 'XV']
];

export const PASSES: Record<'once' | 'family', Pass[]> = {
	once: [
		{ id: 'saturday', name: 'Saturday only', line: 'One night, no camp', price: 1400, includes: ['Saturday night on the floor', 'No tent pitch, no bus'] },
		{ id: 'shore', name: 'Shore pass', line: 'Three nights, own tent', price: 2400, popular: true, includes: ['All three nights', 'Pitch your own tent anywhere on the shore', 'Water and fires'] },
		{ id: 'outfitted', name: 'Outfitted pass', line: 'Three nights, pitched for you', price: 4200, includes: ['All three nights', 'A numbered tent, pitched before you arrive', 'Mat and blanket'] },
		{ id: 'convoy', name: 'Convoy pass', line: 'Three nights, driven both ways', price: 6500, includes: ['Everything in Outfitted', 'A seat on the bus from Atmosphere and back', 'Lunch in Ziway'] }
	],
	family: [
		{ id: 'f-shore', name: 'Shore', line: "Every chapter, at today's price.", price: 900, includes: ['A Shore pass to every chapter', 'Price fixed while you stay in'] },
		{ id: 'f-umbra', name: 'Umbra', line: 'A pitch by the water and the rig at your back.', price: 2400, popular: true, includes: ['Outfitted at every chapter', 'Camp A by the shore'] },
		{ id: 'f-totality', name: 'Totality', line: 'Driven both ways, and on the platform.', price: 4800, includes: ['Convoy at every chapter', 'Access to the platform by the rig'] }
	]
};

export const MERCH: MerchItem[] = [
	{ id: 'tee', name: 'Edition tee', kind: 'Apparel', price: 1800, edition: 'XVII', sizes: ['S', 'M', 'L', 'XL'] },
	{ id: 'longsleeve', name: 'Long sleeve', kind: 'Apparel', price: 2400, edition: 'XVII', sizes: ['S', 'M', 'L', 'XL'] },
	{ id: 'hoodie', name: 'Camp hoodie', kind: 'Apparel', price: 4200, edition: 'XVII', sizes: ['M', 'L', 'XL'] },
	{ id: 'cap', name: 'Field cap', kind: 'Accessories', price: 1400 },
	{ id: 'tote', name: 'Shore tote', kind: 'Accessories', price: 900 },
	{ id: 'pin', name: 'Phase pin', kind: 'Accessories', price: 350 },
	{ id: 'bandana', name: 'Dust bandana', kind: 'Accessories', price: 600 },
	{ id: 'poster', name: 'Record poster', kind: 'Print', price: 1100 },
	{ id: 'stickers', name: 'Sticker set', kind: 'Print', price: 250 }
];

export const LEGS: [string, string, number, string, string][] = [
	['Addis Ababa', 'Mojo', 73, 'about 1 h 15', 'Expressway. Fast and paved.'],
	['Mojo', 'Meki', 59, 'about 1 h', 'Down into the Rift. Fuel here, not later.'],
	['Meki', 'Ziway', 32, 'about 30 min', 'Flat, straight, acacias. Lunch at the lake.'],
	['Ziway', 'Lake Langano', 48, 'about 45 min', 'The last stretch to camp is graded gravel. Slow after rain.']
];
export const BRING: [string, string][] = [
	['Tent and ground mat', 'Rentable on site. The ground is volcanic grit.'],
	['Warm layer', '28 °C at four in the afternoon, 11 °C at four in the morning.'],
	['Two litres of water', 'There is water on site. Carry your own for the walk in.'],
	['Cash, small notes', 'Card coverage at the lakes is unreliable.'],
	['Head torch', 'Not a phone. You will want both hands.'],
	['Closed shoes', 'Camp to the floor is further than it looks in daylight.'],
	['Something for the sun', 'There is no shade between the last set and the afternoon.']
];
export const NIGHT: [string, string, string][] = [
	['14:00', 'Gates', 'Camp opens. Pitch before dark.'],
	['18:30', 'First light down', 'Sound starts low. Most people are cooking.'],
	['21:00', 'The floor fills', 'It stays full until it does not.'],
	['03:00', 'The quiet hour', 'Fires, coffee, the lake.'],
	['06:10', 'Sunrise', 'Sound runs through it. Nobody announces it.'],
	['12:00', 'Strike', 'Take out everything you brought in.']
];
export const CAMP_KEY: [string, string][] = [
	['Core', 'Rig, floor, gate, medical. Staffed at all hours.'],
	['Water', 'Three drinking water points. The acacia one runs dry first.'],
	['Fires', 'Two circles. Nothing is lit anywhere else.'],
	['Camp', 'Unassigned on Shore. Numbered on Outfitted and up.']
];

/** Moon phase name and illumination for a date (good to about a day). */
export function moonPhase(d = new Date()): { name: string; lit: number } {
	const synodic = 29.530588853;
	const ref = Date.UTC(2000, 0, 6, 18, 14);
	const age = ((((d.getTime() - ref) / 86400000) % synodic) + synodic) % synodic;
	const lit = Math.round(((1 - Math.cos((2 * Math.PI * age) / synodic)) / 2) * 100);
	const names = ['New moon', 'Waxing crescent', 'First quarter', 'Waxing gibbous', 'Full moon', 'Waning gibbous', 'Last quarter', 'Waning crescent'];
	return { name: names[Math.round((age / synodic) * 8) % 8], lit };
}
