import { fail } from '@sveltejs/kit';
import { addMemory, memories } from '#lib/server/extras.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async () => ({ memories: await memories() });

export const actions: Actions = {
	memory: async ({ request }) => {
		const form = await request.formData();
		const n = String(form.get('n') ?? '');
		try {
			await addMemory(n, String(form.get('text') ?? ''));
			return { n };
		} catch (e) {
			return fail(400, { n, error: (e as Error).message });
		}
	}
};
