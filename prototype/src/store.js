// Mock backend for the prototype. Everything lives in localStorage.
const KEY = 'eclipse-proto-v1';

export const EDITION = { name: 'New Years Edition', location: 'Lake Langano', start: '2026-12-30', end: '2027-01-02' };
export const POLICY = {
	changeCutoffDays: 3,
	refundTiers: [
		{ minDaysBefore: 14, percent: 100 },
		{ minDaysBefore: 3, percent: 50 },
		{ minDaysBefore: 0, percent: 0 }
	]
};
export const PICKUP = {
	name: 'Atmosphere',
	details: 'Atmosphere on Zimbabwe Street, Bole. The bus waits out front.',
	lat: 8.989318,
	lng: 38.783937
};
export const LUNCH = { place: 'Ziway town', minutes: 60 };
export const STOPS = [
	{ id: 'addis', name: 'Addis Ababa', at: 0 },
	{ id: 'mojo', name: 'Mojo', at: 0.28 },
	{ id: 'ziway', name: 'Ziway', at: 0.74, tag: 'Lunch' },
	{ id: 'langano', name: 'Langano', at: 1 }
];
export const STATUS = {
	scheduled: ['Not left yet', 'The bus is parked and waiting. Pack light, bring a jacket for the night.'],
	boarding: ['Boarding now', 'Doors are open. Show your seat code to the crew and grab a window.'],
	departed: ['Just left', 'Wheels are rolling. Say bye to the city.'],
	en_route: ['On the road', 'Cruising down the Rift Valley with the windows down.'],
	lunch_break: ['Lunch break', 'Stopped in Ziway to eat and stretch. Back on the road soon.'],
	arrived: ['Arrived at Langano', 'Lake in sight. Find your tent, the sound system is warming up.'],
	delayed: ['Running late', 'Small hiccup on the road. The crew will post an update here.']
};
export const DESK_BUTTONS = [
	['Boarding', 'boarding', 0],
	['Left Addis', 'departed', 0.02],
	['At Mojo', 'en_route', 0.28],
	['Lunch in Ziway', 'lunch_break', 0.74],
	['Back on the road', 'en_route', 0.76],
	['Arrived', 'arrived', 1],
	['Running late', 'delayed', null]
];

function seed() {
	const now = new Date().toISOString();
	return {
		attendees: [
			{ id: 'a1', name: 'Selam Tesfaye', email: 'selam@example.com' },
			{ id: 'a2', name: 'Dawit Bekele', email: 'dawit@example.com' }
		],
		options: [
			{ id: 'lakeside-room', kind: 'room', name: 'Lakeside Room', tagline: 'Wake up to the lake. Real bed, real shower.', capacity: 2, price: 6500, units: 20 },
			{ id: 'garden-bungalow', kind: 'room', name: 'Garden Bungalow', tagline: 'Room for the whole crew under the acacias.', capacity: 4, price: 9800, units: 10 },
			{ id: 'pitched-tent', kind: 'tent', name: 'Pre-pitched Tent', tagline: 'We set it up, you fall into it at sunrise.', capacity: 2, price: 2200, units: 60 },
			{ id: 'bell-tent', kind: 'tent', name: 'Glamping Bell Tent', tagline: 'Mattresses, fairy lights and a rug.', capacity: 4, price: 4800, units: 2 },
			{ id: 'byo-pitch', kind: 'tent', name: 'Bring-your-own Pitch', tagline: 'Your tent, our shore. Classic Eclipse.', capacity: 3, price: 900, units: 120 }
		],
		bookings: [
			booking('ECL-LAKE1', 'a1', 'lakeside-room', '2026-12-30', '2027-01-02', 2, 6500 * 3, now),
			booking('ECL-TENT2', 'a2', 'pitched-tent', '2026-12-31', '2027-01-02', 1, 2200 * 2, now),
			// fills one of the two bell tents so availability is visible
			booking('ECL-BELL3', 'a2', 'bell-tent', '2026-12-31', '2027-01-01', 3, 4800, now)
		],
		trip: {
			busName: 'The Eclipse bus',
			departsAt: '2026-12-30T08:00:00+03:00',
			seats: 30,
			status: 'scheduled',
			progress: 0,
			note: '',
			updatedAt: now
		},
		seats: [
			{ code: 'BUS-SEL4M', attendeeId: 'a1', seats: 2, status: 'confirmed', createdAt: now },
			...Array.from({ length: 6 }, (_, i) => ({ code: `BUS-DEMO${i}`, attendeeId: 'a2', seats: 3, status: 'confirmed', createdAt: now, demo: true }))
		],
		unlocked: [],
		myPasses: []
	};
}

function booking(ref, attendeeId, optionId, checkIn, checkOut, guests, paid, now) {
	return {
		ref, attendeeId, optionId, checkIn, checkOut, guests,
		status: 'confirmed', total: paid, amountPaid: paid,
		history: [{ at: now, action: 'Booked', detail: '' }]
	};
}

let state = load();
const listeners = new Set();

function load() {
	try {
		const raw = localStorage.getItem(KEY);
		if (raw) return JSON.parse(raw);
	} catch {}
	const s = seed();
	localStorage.setItem(KEY, JSON.stringify(s));
	return s;
}
function save() {
	localStorage.setItem(KEY, JSON.stringify(state));
	listeners.forEach((fn) => fn());
}
export const get = () => state;
export const subscribe = (fn) => (listeners.add(fn), () => listeners.delete(fn));
export function reset() {
	state = seed();
	save();
}

// ---------------------------------------------------------------- dates & money
const DAY = 86400000;
export const toUTC = (d) => Date.parse(`${d}T00:00:00Z`);
export const addDays = (d, n) => new Date(toUTC(d) + n * DAY).toISOString().slice(0, 10);
export function nightsBetween(a, b) {
	const out = [];
	for (let d = a; d < b; d = addDays(d, 1)) out.push(d);
	return out;
}
export const festivalNights = () => nightsBetween(EDITION.start, EDITION.end);
export function daysUntil(d, now = new Date()) {
	const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
	return Math.round((toUTC(d) - today) / DAY);
}
const dayFmt = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
export const fmtDay = (d) => dayFmt.format(toUTC(d));
export const birr = (n) => `${new Intl.NumberFormat('en-US').format(Math.round(n))} ETB`;
export const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
export const fmtTime = (iso) =>
	new Date(iso).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Addis_Ababa' });
const code = (prefix) => `${prefix}-${Array.from({ length: 5 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 32)]).join('')}`;

// ---------------------------------------------------------------- bookings
export const option = (id) => state.options.find((o) => o.id === id);
export const attendee = (id) => state.attendees.find((a) => a.id === id);
export const findBooking = (ref) => state.bookings.find((b) => b.ref === ref.trim().toUpperCase());

export function lookupByEmail(email) {
	const e = email.trim().toLowerCase();
	if (!e) return [];
	const ids = state.attendees.filter((a) => a.email.toLowerCase() === e).map((a) => a.id);
	const found = state.bookings.filter((b) => ids.includes(b.attendeeId));
	for (const b of found) if (!state.unlocked.includes(b.ref)) state.unlocked.unshift(b.ref);
	if (found.length) save();
	return found;
}
export function lookup(ref, email) {
	const b = findBooking(ref);
	if (!b || attendee(b.attendeeId).email.toLowerCase() !== email.trim().toLowerCase()) return null;
	if (!state.unlocked.includes(b.ref)) state.unlocked.unshift(b.ref);
	save();
	return b;
}
export const isUnlocked = (ref) => state.unlocked.includes(ref);
export function forget() {
	state.unlocked = [];
	save();
}

export function freeUnits(optionId, excludeRef) {
	const o = option(optionId);
	const taken = state.bookings.filter((b) => b.optionId === optionId && b.status === 'confirmed' && b.ref !== excludeRef);
	return Object.fromEntries(festivalNights().map((n) => [n, o.units - taken.filter((b) => b.checkIn <= n && n < b.checkOut).length]));
}
export function freeFor(optionId, checkIn, checkOut, excludeRef) {
	const free = freeUnits(optionId, excludeRef);
	const nights = nightsBetween(checkIn, checkOut);
	return nights.length ? Math.min(...nights.map((n) => free[n] ?? 0)) : 0;
}
export const canChange = (b) => b.status === 'confirmed' && daysUntil(b.checkIn) >= POLICY.changeCutoffDays;
export function refundFor(b) {
	const days = daysUntil(b.checkIn);
	const tier = POLICY.refundTiers.find((t) => days >= t.minDaysBefore) ?? { percent: 0 };
	const overpaid = Math.max(0, b.amountPaid - b.total);
	return { percent: tier.percent, amount: overpaid + Math.round((Math.min(b.total, b.amountPaid) * tier.percent) / 100) };
}

export function changeBooking(ref, { optionId, checkIn, checkOut, guests }) {
	const b = findBooking(ref);
	const o = option(optionId);
	if (!canChange(b)) throw new Error(`Changes close ${plural(POLICY.changeCutoffDays, 'day')} before check-in.`);
	if (!o) throw new Error('Pick a room or tent.');
	if (!(checkOut > checkIn)) throw new Error('Pick at least one night.');
	if (guests < 1 || guests > o.capacity) throw new Error(`${o.name} sleeps up to ${o.capacity}.`);
	if (freeFor(optionId, checkIn, checkOut, ref) < 1) throw new Error(`${o.name} is full on those nights.`);
	const nights = nightsBetween(checkIn, checkOut).length;
	Object.assign(b, { optionId, checkIn, checkOut, guests, total: o.price * nights });
	b.history.push({ at: new Date().toISOString(), action: 'Changed', detail: `${o.name}, ${plural(nights, 'night')}, ${plural(guests, 'guest')}` });
	save();
}
export function cancelBooking(ref) {
	const b = findBooking(ref);
	const r = refundFor(b);
	Object.assign(b, { status: 'cancelled', refundAmount: r.amount });
	b.history.push({ at: new Date().toISOString(), action: 'Cancelled', detail: `${birr(r.amount)} refunded` });
	save();
}

// ---------------------------------------------------------------- shuttle
export const seatsTaken = () => state.seats.filter((s) => s.status === 'confirmed').reduce((n, s) => n + s.seats, 0);
export const seatsLeft = () => state.trip.seats - seatsTaken();
export const signupsOpen = () => ['scheduled', 'boarding'].includes(state.trip.status);
export const findSeat = (c) => state.seats.find((s) => s.code === c.trim().toUpperCase());

export function signUp({ name, email, phone, seats }) {
	if (!signupsOpen()) throw new Error('Sign-ups are closed: the bus has left.');
	if (!name.trim() || !email.includes('@')) throw new Error('Add your name and a working email.');
	if (!(seats >= 1 && seats <= 6)) throw new Error('Pick between 1 and 6 seats.');
	if (seats > seatsLeft()) throw new Error(`Only ${plural(seatsLeft(), 'seat')} left.`);
	let a = state.attendees.find((x) => x.email.toLowerCase() === email.trim().toLowerCase());
	if (a && state.seats.some((s) => s.attendeeId === a.id && s.status === 'confirmed')) {
		throw new Error('That email already has seats. Open your seat pass to change them.');
	}
	if (!a) {
		a = { id: `a${Date.now()}`, name: name.trim(), email: email.trim(), phone: phone.trim() };
		state.attendees.push(a);
	}
	const seat = { code: code('BUS'), attendeeId: a.id, seats, status: 'confirmed', createdAt: new Date().toISOString() };
	state.seats.push(seat);
	state.myPasses.unshift(seat.code);
	save();
	return seat;
}
export function cancelSeat(c) {
	const s = findSeat(c);
	s.status = 'cancelled';
	s.cancelledAt = new Date().toISOString();
	save();
}
export function setStatus(status, progress, note) {
	const t = state.trip;
	t.status = status;
	if (progress !== null && progress !== undefined) t.progress = progress;
	if (note !== undefined) t.note = note;
	t.updatedAt = new Date().toISOString();
	save();
}
export function statusLine() {
	const t = state.trip;
	if (t.note) return t.note;
	if (t.status === 'lunch_break') return `Eating at ${LUNCH.place}, about ${LUNCH.minutes} minutes.`;
	return STATUS[t.status][1];
}

// ---------------------------------------------------------------- record, tickets, merch, alerts
function extras() {
	state.memories ??= {};
	state.holds ??= [];
	state.bag ??= [];
	state.orders ??= [];
	state.alerts ??= [];
	return state;
}
export const memories = (n) => extras().memories[n] ?? [];
export function addMemory(n, text) {
	const t = text.trim();
	if (!t) throw new Error('Write something first.');
	if (t.length > 280) throw new Error('Keep it under 280 characters.');
	(extras().memories[n] ??= []).push({ text: t, at: new Date().toISOString() });
	save();
}
export const holds = () => extras().holds;
export function holdPass({ pass, plan, qty, name, email }) {
	if (!name.trim() || !email.includes('@')) throw new Error('Add your name and a working email.');
	if (!(qty >= 1 && qty <= 6)) throw new Error('Pick between 1 and 6 passes.');
	const h = { code: code('HLD'), passId: pass.id, passName: pass.name, plan, qty, price: pass.price, name: name.trim(), email: email.trim(), status: 'held', at: new Date().toISOString() };
	extras().holds.unshift(h);
	save();
	return h;
}
export function releaseHold(c) {
	const h = extras().holds.find((x) => x.code === c);
	if (h) h.status = 'released';
	save();
}
export const bag = () => extras().bag;
export function addToBag(item, size) {
	if (item.sizes && !size) throw new Error('Pick a size.');
	const line = extras().bag.find((l) => l.id === item.id && l.size === (size ?? null));
	if (line) line.qty = Math.min(9, line.qty + 1);
	else state.bag.push({ id: item.id, name: item.name, size: size ?? null, price: item.price, qty: 1 });
	save();
}
export function setBagQty(i, qty) {
	if (qty <= 0) extras().bag.splice(i, 1);
	else extras().bag[i].qty = Math.min(9, qty);
	save();
}
export function placeOrder({ name, email }) {
	if (!extras().bag.length) throw new Error('Your bag is empty.');
	if (!name.trim() || !email.includes('@')) throw new Error('Add your name and a working email.');
	const total = state.bag.reduce((n, l) => n + l.price * l.qty, 0);
	const o = { code: code('ORD'), lines: state.bag, total, name: name.trim(), email: email.trim(), at: new Date().toISOString(), pickup: 'Merch tent at the gate, Langano' };
	state.orders.unshift(o);
	state.bag = [];
	save();
	return o;
}
export const orders = () => extras().orders;
export function addAlert(email) {
	const e = email.trim().toLowerCase();
	if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)) throw new Error('That email does not look right.');
	if (!extras().alerts.includes(e)) state.alerts.push(e);
	save();
}
