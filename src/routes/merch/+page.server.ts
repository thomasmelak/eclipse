import { fail } from '@sveltejs/kit';
import { myOrders, placeOrder } from '#lib/server/extras.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ cookies }) => ({ orders: await myOrders(cookies) });

export const actions: Actions = {
	order: async ({ request, cookies }) => {
		const f = await request.formData();
		let lines = [];
		try {
			lines = JSON.parse(String(f.get('lines') ?? '[]'));
		} catch {
			return fail(400, { error: 'Your bag could not be read. Try again.' });
		}
		try {
			const o = await placeOrder(cookies, { lines, name: String(f.get('name') ?? ''), email: String(f.get('email') ?? '') });
			return { placed: `Reserved: ${o.code}. Pick it up at the merch tent by the gate and pay there.` };
		} catch (e) {
			return fail(400, { error: (e as Error).message });
		}
	}
};
