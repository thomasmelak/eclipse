import type { Cookies } from '@sveltejs/kit';
import { PASSES, MERCH, CHAPTERS } from '#lib/content.ts';
import { read, update, type PassHold, type MerchOrder } from './db.ts';

const code = (prefix: string) =>
	`${prefix}-${Array.from({ length: 5 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 32)]).join('')}`;
const okEmail = (e: string) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e);

export async function addAlert(email: string) {
	const e = email.trim().toLowerCase();
	if (!okEmail(e)) throw new Error('That email does not look right.');
	await update((d) => {
		d.alerts ??= [];
		if (!d.alerts.includes(e)) d.alerts.push(e);
	});
}

export async function memories() {
	return (await read()).memories ?? {};
}
export async function addMemory(n: string, text: string) {
	const t = text.trim();
	if (!CHAPTERS.some((c) => c.n === n && !c.current)) throw new Error('That chapter does not exist.');
	if (!t) throw new Error('Write something first.');
	if (t.length > 280) throw new Error('Keep it under 280 characters.');
	await update((d) => {
		d.memories ??= {};
		(d.memories[n] ??= []).push({ text: t, at: new Date().toISOString() });
	});
}

// held places and merch orders are remembered per browser with a cookie of codes
const HOLDS = 'eclipse_holds';
const ORDERS = 'eclipse_orders';
const readCodes = (cookies: Cookies, name: string) => (cookies.get(name) ?? '').split(',').filter(Boolean);
const addCode = (cookies: Cookies, name: string, c: string) =>
	cookies.set(name, [c, ...readCodes(cookies, name)].slice(0, 20).join(','), { path: '/', httpOnly: true, sameSite: 'lax', maxAge: 60 * 60 * 24 * 180 });

export async function myHolds(cookies: Cookies) {
	const codes = readCodes(cookies, HOLDS);
	return ((await read()).holds ?? []).filter((h) => codes.includes(h.code));
}
export async function holdPass(cookies: Cookies, input: { plan: string; passId: string; qty: number; name: string; email: string }) {
	const plan = input.plan === 'family' ? 'family' : 'once';
	const pass = PASSES[plan].find((p) => p.id === input.passId);
	if (!pass) throw new Error('Pick a pass.');
	if (!input.name.trim() || !okEmail(input.email.trim())) throw new Error('Add your name and a working email.');
	if (!(input.qty >= 1 && input.qty <= 6)) throw new Error('Pick between 1 and 6 passes.');
	const hold: PassHold = {
		code: code('HLD'), passId: pass.id, passName: pass.name, plan, qty: input.qty, price: pass.price,
		name: input.name.trim(), email: input.email.trim(), status: 'held', at: new Date().toISOString()
	};
	await update((d) => {
		(d.holds ??= []).unshift(hold);
	});
	addCode(cookies, HOLDS, hold.code);
	return hold;
}
export async function releaseHold(cookies: Cookies, c: string) {
	if (!readCodes(cookies, HOLDS).includes(c)) throw new Error('That hold is not yours.');
	await update((d) => {
		const h = d.holds?.find((x) => x.code === c);
		if (h) h.status = 'released';
	});
}

export async function myOrders(cookies: Cookies) {
	const codes = readCodes(cookies, ORDERS);
	return ((await read()).orders ?? []).filter((o) => codes.includes(o.code));
}
export async function placeOrder(cookies: Cookies, input: { lines: { id: string; size: string | null; qty: number }[]; name: string; email: string }) {
	if (!input.name.trim() || !okEmail(input.email.trim())) throw new Error('Add your name and a working email.');
	const lines = input.lines
		.map((l) => {
			const item = MERCH.find((m) => m.id === l.id);
			if (!item || !(l.qty >= 1 && l.qty <= 9)) return null;
			if (item.sizes && !(l.size && item.sizes.includes(l.size))) return null;
			return { id: item.id, name: item.name, size: item.sizes ? l.size : null, price: item.price, qty: Math.floor(l.qty) };
		})
		.filter((l): l is MerchOrder['lines'][number] => l !== null);
	if (!lines.length) throw new Error('Your bag is empty.');
	const order: MerchOrder = {
		code: code('ORD'), lines, total: lines.reduce((n, l) => n + l.price * l.qty, 0),
		name: input.name.trim(), email: input.email.trim(), at: new Date().toISOString()
	};
	await update((d) => {
		(d.orders ??= []).unshift(order);
	});
	addCode(cookies, ORDERS, order.code);
	return order;
}
