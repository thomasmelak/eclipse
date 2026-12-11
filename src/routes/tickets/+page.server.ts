import { fail } from '@sveltejs/kit';
import { holdPass, myHolds, releaseHold } from '#lib/server/extras.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ cookies }) => ({ holds: await myHolds(cookies) });

export const actions: Actions = {
	hold: async ({ request, cookies }) => {
		const f = await request.formData();
		const input = {
			plan: String(f.get('plan') ?? 'once'),
			passId: String(f.get('passId') ?? ''),
			qty: Number(f.get('qty') ?? 1),
			name: String(f.get('name') ?? ''),
			email: String(f.get('email') ?? '')
		};
		try {
			const h = await holdPass(cookies, input);
			return { held: `Place held: ${h.code}. ${h.qty} × ${h.passName}. We'll email ${h.email} when payment opens.` };
		} catch (e) {
			return fail(400, { error: (e as Error).message, passId: input.passId, name: input.name, email: input.email });
		}
	},
	release: async ({ request, cookies }) => {
		try {
			await releaseHold(cookies, String((await request.formData()).get('code') ?? ''));
		} catch (e) {
			return fail(400, { error: (e as Error).message });
		}
	}
};
