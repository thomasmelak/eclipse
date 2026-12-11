import { routeStops } from '#lib/config/edition.ts';

/**
 * Real-world geography of the Addis Ababa to Lake Langano road, for the map.
 * The 3D scene uses a stylised curve; trip progress is stored on that scale
 * (routeStops[].at), so we translate it here stop by stop.
 */

/** Road path as [lat, lng]. */
export const ROAD: [number, number][] = [
	[8.9893, 38.7839], // Atmosphere, Bole
	[8.955, 38.83],
	[8.885, 38.895],
	[8.752, 38.985], // Bishoftu
	[8.66, 39.06],
	[8.587, 39.123], // Mojo
	[8.43, 39.0],
	[8.29, 38.9],
	[8.153, 38.822], // Meki
	[8.04, 38.77],
	[7.93, 38.716], // Ziway (Batu)
	[7.81, 38.72],
	[7.7, 38.72],
	[7.62, 38.71] // Langano shore
];

/** Where each route stop sits in the world. Keyed by routeStops id. */
export const STOP_COORDS: Record<string, [number, number]> = {
	addis: [8.9893, 38.7839],
	mojo: [8.587, 39.123],
	ziway: [7.93, 38.716],
	langano: [7.62, 38.71]
};

export const EXTRA_TOWNS: { name: string; lat: number; lng: number }[] = [
	{ name: 'Bishoftu', lat: 8.752, lng: 38.985 }
];

export const LAKES: { name: string; outline: [number, number][] }[] = [
	{
		name: 'Lake Ziway',
		outline: [
			[8.09, 38.82], [8.05, 38.9], [7.98, 38.95], [7.88, 38.92],
			[7.83, 38.86], [7.85, 38.78], [7.92, 38.76], [8.0, 38.77]
		]
	},
	{
		name: 'Lake Langano',
		outline: [
			[7.69, 38.7], [7.7, 38.8], [7.66, 38.86], [7.58, 38.85],
			[7.52, 38.78], [7.55, 38.7], [7.62, 38.67]
		]
	},
	{
		name: 'Lake Abijatta',
		outline: [[7.65, 38.55], [7.65, 38.64], [7.57, 38.66], [7.53, 38.6], [7.57, 38.54]]
	}
];

const seg = ROAD.slice(1).map((p, i) => Math.hypot(p[0] - ROAD[i][0], p[1] - ROAD[i][1]));
const total = seg.reduce((a, b) => a + b, 0);

/** Approximate road length in km (1 degree is about 111 km). */
export const ROAD_KM = Math.round(total * 111);

function geoFractionOf(lat: number, lng: number) {
	let best = 0;
	let bestD = Infinity;
	let acc = 0;
	for (let i = 0; i < seg.length; i++) {
		const [ax, ay] = ROAD[i];
		const [bx, by] = ROAD[i + 1];
		const vx = bx - ax;
		const vy = by - ay;
		const k = Math.min(1, Math.max(0, ((lat - ax) * vx + (lng - ay) * vy) / (vx * vx + vy * vy || 1)));
		const d = Math.hypot(lat - (ax + vx * k), lng - (ay + vy * k));
		if (d < bestD) {
			bestD = d;
			best = (acc + seg[i] * k) / total;
		}
		acc += seg[i];
	}
	return best;
}

function geoAt(f: number): [number, number] {
	let d = Math.min(1, Math.max(0, f)) * total;
	for (let i = 0; i < seg.length; i++) {
		if (d <= seg[i]) {
			const k = seg[i] ? d / seg[i] : 0;
			return [ROAD[i][0] + (ROAD[i + 1][0] - ROAD[i][0]) * k, ROAD[i][1] + (ROAD[i + 1][1] - ROAD[i][1]) * k];
		}
		d -= seg[i];
	}
	return ROAD[ROAD.length - 1];
}

/**
 * Stops the bus calls at, in order. The road passes Meki but the bus doesn't stop there.
 */
export const shuttleStops = routeStops.filter((s) => s.id !== 'meki');

/** [routeStops scale, real-road fraction] pairs, used to translate between the two. */
const anchors = shuttleStops
	.filter((s) => STOP_COORDS[s.id])
	.map((s) => [s.at, geoFractionOf(...STOP_COORDS[s.id])] as const);

/** Map position [lat, lng] of a bus at trip progress p (0..1, route stops scale). */
export function positionAt(p: number): [number, number] {
	const x = Math.min(1, Math.max(0, p));
	for (let i = 0; i < anchors.length - 1; i++) {
		const [a0, g0] = anchors[i];
		const [a1, g1] = anchors[i + 1];
		if (x <= a1) return geoAt(g0 + ((x - a0) / (a1 - a0 || 1)) * (g1 - g0));
	}
	return geoAt(1);
}

export function mapsLink(lat: number, lng: number) {
	return `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
}

export function directionsLink(from: { lat: number; lng: number }) {
	const [zl, zg] = STOP_COORDS.ziway;
	const [ll, lg] = STOP_COORDS.langano;
	return `https://www.google.com/maps/dir/?api=1&origin=${from.lat},${from.lng}&destination=${ll},${lg}&waypoints=${zl},${zg}&travelmode=driving`;
}
