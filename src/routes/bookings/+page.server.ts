import { fail, redirect } from '@sveltejs/kit';
import { dev } from '$app/env';
import { findBooking, lockAll, lookupBooking, unlock, unlockedRefs } from '#lib/server/bookings.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ cookies, url }) => {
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
		prefillRef: url.searchParams.get('ref') ?? '',
		demo: dev ? { ref: 'ECL-LAKE1', email: 'selam@example.com' } : null
	};
};

export const actions: Actions = {
	find: async ({ request, cookies }) => {
		const form = await request.formData();
		const ref = String(form.get('ref') ?? '').trim();
		const email = String(form.get('email') ?? '').trim();

		if (!ref || !email) {
			return fail(400, { ref, email, error: 'Enter your booking reference and the email you booked with.' });
		}
		const found = await lookupBooking(ref, email);
		if (!found) {
			return fail(404, {
				ref,
				email,
				error: 'No booking matches that reference and email. Check your confirmation message and try again.'
			});
		}
		unlock(cookies, found.booking.ref);
		redirect(303, `/bookings/${found.booking.ref}`);
	},
	forget: async ({ cookies }) => {
		lockAll(cookies);
		return { forgotten: true };
	}
};
