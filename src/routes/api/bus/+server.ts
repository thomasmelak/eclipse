import { json } from '@sveltejs/kit';
import { getShuttle } from '#lib/server/shuttle.ts';
import type { RequestHandler } from './$types';

/** Live bus positions for the tracker. Public: no rider details. */
export const GET: RequestHandler = async ({ setHeaders }) => {
	const { trips, settings } = await getShuttle();
	setHeaders({ 'cache-control': 'no-store' });
	return json({
		settings,
		trips: trips.map(({ id, busName, departsAt, status, progress, note, updatedAt, pickup }) => ({
			id,
			busName,
			departsAt,
			status,
			progress,
			note,
			updatedAt,
			pickupName: pickup?.name ?? ''
		}))
	});
};
