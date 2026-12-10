import { error, fail, redirect } from '@sveltejs/kit';
import { cancelSeats, getSeat, ShuttleError } from '#lib/server/shuttle.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params }) => {
	const found = await getSeat(params.code);
	if (!found || !found.trip) error(404, 'No seats found with that code. Check it against your confirmation.');
	return found;
};

export const actions: Actions = {
	cancel: async ({ params }) => {
		try {
			await cancelSeats(params.code);
		} catch (e) {
			if (e instanceof ShuttleError) return fail(409, { error: e.message });
			throw e;
		}
		redirect(303, '/shuttle?cancelled=1');
	}
};
