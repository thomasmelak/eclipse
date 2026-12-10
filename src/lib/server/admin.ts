import { error, type Cookies } from '@sveltejs/kit';
import { createHash, createHmac, timingSafeEqual } from 'node:crypto';

/**
 * Minimal organizer access: one shared password from the ADMIN_PASSWORD
 * environment variable. Any organizer page can call requireAdmin().
 */
export const ADMIN_COOKIE = 'eclipse_admin';

const digest = (s: string) => createHash('sha256').update(s).digest();
const password = () => process.env.ADMIN_PASSWORD ?? '';

export const adminConfigured = () => password().length > 0;

export function checkPassword(attempt: string) {
	return adminConfigured() && timingSafeEqual(digest(attempt), digest(password()));
}

/** Cookie value; changes whenever the password changes, which logs everyone out. */
export function adminToken() {
	return createHmac('sha256', password()).update('eclipse-organizer').digest('hex');
}

export function isAdmin(cookies: Cookies) {
	const v = cookies.get(ADMIN_COOKIE);
	return Boolean(v && adminConfigured() && timingSafeEqual(digest(v), digest(adminToken())));
}

export function requireAdmin(cookies: Cookies) {
	if (!isAdmin(cookies)) error(401, 'Organizers only. Log in at /admin/shuttle.');
}
