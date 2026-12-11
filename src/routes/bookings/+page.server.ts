import { fail, redirect } from '@sveltejs/kit';
import { dev } from '$app/env';
import { findBooking, lockAll, lookupByEmail, unlock, unlockedRefs } from '#lib/server/bookings.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ cookies }) => {
	const saved = [];
	for (const ref of unlockedRefs(cookies)) {
		const found = await findBooking(ref);
		if (found) {
			saved.push({
				ref: found.booking.ref,
				status: found.booking.status,
				option: found.option.name,
				emoji: found.option.emoji
			});
		}
	}
	return {
		saved,
		demo: dev ? { email: 'selam@example.com' } : null
	};
};

export const actions: Actions = {
	find: async ({ request, cookies }) => {
		const form = await request.formData();
		const email = String(form.get('email') ?? '').trim();

		if (!email) return fail(400, { email, error: 'Enter the email you booked with.' });
		const refs = await lookupByEmail(email);
		if (!refs.length) return fail(404, { email, error: 'No booking under that email. Use the address you booked with.' });
		for (const ref of refs) unlock(cookies, ref);
		if (refs.length === 1) redirect(303, `/bookings/${refs[0]}`);
		return { email, found: refs.length };
	},
	forget: async ({ cookies }) => {
		lockAll(cookies);
		return { forgotten: true };
	}
};
