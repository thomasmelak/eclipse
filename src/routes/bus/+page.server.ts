import { getShuttle } from '#lib/server/shuttle.ts';
import type { LiveBus } from '#lib/shuttle/live.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ url }) => {
	const { trips, settings, pickupPoints } = await getShuttle();
	const live: LiveBus[] = trips.map(({ id, busName, departsAt, status, progress, note, updatedAt, pickup }) => ({
		id,
		busName,
		departsAt,
		status,
		progress,
		note,
		updatedAt,
		pickupName: pickup?.name ?? ''
	}));
	return { trips: live, settings, pickupPoints, selected: url.searchParams.get('bus') ?? '' };
};
