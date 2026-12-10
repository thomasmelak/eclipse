import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import type { AccommodationBooking, AccommodationOption, Attendee } from '#lib/types.ts';
import type { PickupPoint, ShuttleSeat, ShuttleSettings, ShuttleTrip } from '#lib/shuttle/types.ts';
import { seed } from './seed.ts';

/**
 * A tiny JSON-file database so the site runs with zero setup.
 * Swap this module for a real database later; callers only use
 * `read` and `update`.
 */
export interface Data {
	attendees: Attendee[];
	accommodationOptions: AccommodationOption[];
	accommodationBookings: AccommodationBooking[];
	// Shuttle pickup and bus status. Optional so data files from before the feature still load.
	pickupPoints?: PickupPoint[];
	shuttleTrips?: ShuttleTrip[];
	shuttleSeats?: ShuttleSeat[];
	shuttleSettings?: ShuttleSettings;
}

const file = resolve(process.env.ECLIPSE_DATA_FILE || 'data/db.json');

let cache: Data | null = null;
let queue: Promise<unknown> = Promise.resolve();

async function load(): Promise<Data> {
	if (cache) return cache;
	try {
		cache = JSON.parse(await readFile(file, 'utf8')) as Data;
	} catch (e) {
		if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw e;
		cache = seed();
		await persist(cache);
	}
	return cache;
}

async function persist(data: Data) {
	await mkdir(dirname(file), { recursive: true });
	const tmp = `${file}.tmp`;
	await writeFile(tmp, JSON.stringify(data, null, '\t'));
	await rename(tmp, file);
}

/** Read a snapshot. Treat the result as read-only. */
export async function read(): Promise<Data> {
	return load();
}

/** Run a mutation; writes are serialized so concurrent requests can't clobber each other. */
export function update<T>(fn: (data: Data) => T | Promise<T>): Promise<T> {
	const run = queue.then(async () => {
		const data = structuredClone(await load());
		const result = await fn(data);
		await persist(data);
		cache = data;
		return result;
	});
	queue = run.catch(() => undefined);
	return run;
}
