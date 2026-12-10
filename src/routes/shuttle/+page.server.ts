import { fail, redirect } from '@sveltejs/kit';
import { getShuttle, reserveSeats, ShuttleError } from '#lib/server/shuttle.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async () => getShuttle();

export const actions: Actions = {
	default: async ({ request }) => {
		const f = await request.formData();
		const values = {
			tripId: String(f.get('tripId') ?? ''),
			name: String(f.get('name') ?? '').trim(),
			email: String(f.get('email') ?? '').trim(),
			phone: String(f.get('phone') ?? '').trim(),
			seats: Number(f.get('seats') ?? 1)
		};
		const problem = !values.tripId
			? 'Pick a bus first.'
			: !values.name
				? 'Add your name so the crew can tick you off the list.'
				: !/^\S+@\S+\.\S+$/.test(values.email)
					? 'Add an email address. It links your seat to your festival bookings.'
					: !/^\+?[\d\s()-]{7,}$/.test(values.phone)
						? 'Add a phone number so the driver can call you on the day.'
						: !Number.isInteger(values.seats) || values.seats < 1 || values.seats > 6
							? 'You can save between 1 and 6 seats.'
							: null;
		if (problem) return fail(400, { values, error: problem });

		let code: string;
		try {
			code = (await reserveSeats(values)).code;
		} catch (e) {
			if (e instanceof ShuttleError) return fail(409, { values, error: e.message });
			throw e;
		}
		redirect(303, `/shuttle/${code}?new=1`);
	}
};
