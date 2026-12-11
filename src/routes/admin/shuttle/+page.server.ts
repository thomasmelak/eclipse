import { fail, redirect } from '@sveltejs/kit';
import { dev } from '$app/env';
import { ADMIN_COOKIE, adminConfigured, adminToken, checkPassword, isAdmin, requireAdmin } from '#lib/server/admin.ts';
import * as shuttle from '#lib/server/shuttle.ts';
import { STATUSES, type BusStatus } from '#lib/shuttle/types.ts';
import { addisLocalToIso } from '#lib/shuttle/format.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ cookies }) => {
	if (!isAdmin(cookies)) return { authed: false as const, configured: adminConfigured() };
	const view = await shuttle.getShuttle();
	const passengers = Object.fromEntries(
		await Promise.all(view.trips.map(async (t) => [t.id, await shuttle.getPassengers(t.id)] as const))
	);
	return { authed: true as const, ...view, passengers };
};

const text = (f: FormData, k: string) => String(f.get(k) ?? '').trim();

/** Run an organizer change; friendly errors come back to the form. */
async function attempt(fn: () => Promise<unknown>) {
	try {
		await fn();
		return { ok: true };
	} catch (e) {
		if (e instanceof shuttle.ShuttleError) return fail(400, { error: e.message });
		throw e;
	}
}

function coords(f: FormData) {
	const lat = Number(f.get('lat'));
	const lng = Number(f.get('lng'));
	return lat > 3 && lat < 15 && lng > 33 && lng < 48 ? { lat, lng } : null;
}

export const actions: Actions = {
	login: async ({ request, cookies }) => {
		if (!checkPassword(text(await request.formData(), 'password')))
			return fail(401, { error: 'That password didn’t work. Try again.' });
		cookies.set(ADMIN_COOKIE, adminToken(), {
			path: '/',
			httpOnly: true,
			sameSite: 'strict',
			secure: !dev,
			maxAge: 60 * 60 * 24 * 7
		});
		redirect(303, '/admin/shuttle');
	},
	logout: async ({ cookies }) => {
		cookies.delete(ADMIN_COOKIE, { path: '/' });
		redirect(303, '/admin/shuttle');
	},
	status: async ({ request, cookies }) => {
		requireAdmin(cookies);
		const f = await request.formData();
		const status = text(f, 'status') as BusStatus;
		if (!STATUSES.includes(status)) return fail(400, { error: 'Pick a status.' });
		const progress = Number(f.get('progress')) / 100;
		return attempt(() => shuttle.setStatus(text(f, 'id'), status, Number.isFinite(progress) ? progress : 0, text(f, 'note')));
	},
	trip: async ({ request, cookies }) => {
		requireAdmin(cookies);
		const f = await request.formData();
		const departsAt = addisLocalToIso(text(f, 'departsAt'));
		const seats = Number(f.get('seats'));
		if (!text(f, 'busName')) return fail(400, { error: 'Give the bus a name.' });
		if (!departsAt) return fail(400, { error: 'Pick when the bus leaves.' });
		if (!Number.isInteger(seats) || seats < 1 || seats > 120) return fail(400, { error: 'Seats must be between 1 and 120.' });
		return attempt(() =>
			shuttle.saveTrip({
				id: text(f, 'id') || undefined,
				busName: text(f, 'busName'),
				pickupPointId: text(f, 'pickupPointId'),
				departsAt,
				seats
			})
		);
	},
	deleteTrip: async ({ request, cookies }) => {
		requireAdmin(cookies);
		const id = text(await request.formData(), 'id');
		return attempt(() => shuttle.deleteTrip(id));
	},
	point: async ({ request, cookies }) => {
		requireAdmin(cookies);
		const f = await request.formData();
		const c = coords(f);
		if (!text(f, 'name')) return fail(400, { error: 'Give the pickup point a name.' });
		if (!c) return fail(400, { error: 'Those coordinates aren’t in Ethiopia. Copy them from Google Maps.' });
		return attempt(() =>
			shuttle.savePickupPoint({ id: text(f, 'id') || undefined, name: text(f, 'name'), details: text(f, 'details'), ...c })
		);
	},
	deletePoint: async ({ request, cookies }) => {
		requireAdmin(cookies);
		const id = text(await request.formData(), 'id');
		return attempt(() => shuttle.deletePickupPoint(id));
	},
	lunch: async ({ request, cookies }) => {
		requireAdmin(cookies);
		const f = await request.formData();
		const minutes = Number(f.get('lunchMinutes'));
		if (!Number.isInteger(minutes) || minutes < 10 || minutes > 240)
			return fail(400, { error: 'Lunch should last between 10 and 240 minutes.' });
		return attempt(() => shuttle.saveSettings({ lunchPlace: text(f, 'lunchPlace') || 'Ziway town', lunchMinutes: minutes }));
	},
	cancelSeat: async ({ request, cookies }) => {
		requireAdmin(cookies);
		const code = text(await request.formData(), 'code');
		return attempt(() => shuttle.cancelSeats(code));
	}
};
