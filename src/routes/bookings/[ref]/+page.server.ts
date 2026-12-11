import { error, fail, redirect } from '@sveltejs/kit';
import { changeCutoffDays, refundTiers } from '#lib/config/policy.ts';
import { currentEdition } from '#lib/config/edition.ts';
import { read } from '#lib/server/db.ts';
import {
	BookingError,
	canChange,
	cancelBooking,
	changeBooking,
	festivalNights,
	findBooking,
	freeUnits,
	refundFor,
	unlockedRefs
} from '#lib/server/bookings.ts';
import type { Actions, PageServerLoad } from './$types';

function guard(ref: string, cookies: Parameters<typeof unlockedRefs>[0]) {
	const upper = ref.toUpperCase();
	if (!unlockedRefs(cookies).includes(upper)) {
		redirect(303, `/bookings?ref=${encodeURIComponent(upper)}`);
	}
	return upper;
}

export const load: PageServerLoad = async ({ params, cookies }) => {
	const ref = guard(params.ref, cookies);
	const found = await findBooking(ref);
	if (!found) error(404, 'We couldn’t find that booking.');
	const { booking, attendee, option } = found;
	const data = await read();

	return {
		booking,
		option,
		firstName: attendee.name.split(' ')[0],
		options: data.accommodationOptions.filter((o) => o.editionId === booking.editionId),
		free: freeUnits(data, booking.ref),
		nights: festivalNights(),
		edition: currentEdition,
		canChange: canChange(booking),
		refund: refundFor(booking),
		policy: { changeCutoffDays, refundTiers }
	};
};

export const actions: Actions = {
	change: async ({ params, cookies, request }) => {
		const ref = guard(params.ref, cookies);
		const form = await request.formData();
		const req = {
			optionId: String(form.get('optionId') ?? ''),
			checkIn: String(form.get('checkIn') ?? ''),
			checkOut: String(form.get('checkOut') ?? ''),
			guests: Number(form.get('guests'))
		};
		try {
			await changeBooking(ref, req);
		} catch (e) {
			if (e instanceof BookingError) return fail(400, { action: 'change' as const, error: e.message });
			throw e;
		}
		return { action: 'change' as const, done: true };
	},
	cancel: async ({ params, cookies }) => {
		const ref = guard(params.ref, cookies);
		try {
			await cancelBooking(ref);
		} catch (e) {
			if (e instanceof BookingError) return fail(400, { action: 'cancel' as const, error: e.message });
			throw e;
		}
		return { action: 'cancel' as const, done: true };
	}
};
