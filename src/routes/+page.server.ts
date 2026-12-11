import { fail } from '@sveltejs/kit';
import { read } from '#lib/server/db.ts';
import { addAlert } from '#lib/server/extras.ts';
import { currentEdition } from '#lib/config/edition.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async () => {
	const data = await read();
	return {
		stays: data.accommodationOptions
			.filter((o) => o.editionId === currentEdition.id)
			.map((o) => ({ id: o.id, name: o.name, tagline: o.tagline, price: o.pricePerNight, capacity: o.capacity }))
	};
};

export const actions: Actions = {
	alert: async ({ request }) => {
		const email = String((await request.formData()).get('email') ?? '');
		try {
			await addAlert(email);
			return { alert: { ok: true, message: "You're on the list. One message when the date is fixed." } };
		} catch (e) {
			return fail(400, { alert: { ok: false, message: (e as Error).message } });
		}
	}
};
