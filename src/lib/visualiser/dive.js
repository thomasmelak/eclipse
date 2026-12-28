// @ts-nocheck
// The way down for the Mandelbrot scene. Hidden everywhere along the edge of the set are small copies of the whole, each
// with a different landscape round it. The dive picks one at random, falls to its edge, and there the copy is the whole
// set again, so it can pick the next one. No two dives are ever the same, and there is no bottom.
// Depth counts how often the picture has grown by e (2.718), and only ever adds up.

// complex numbers as [real, imaginary]
const mul = ([a, b], [c, d]) => [a * c - b * d, a * d + b * c];
const div = ([a, b], [c, d]) => { const n = c * c + d * d; return [(a * c + b * d) / n, (b * c - a * d) / n]; };
const size = ([a, b]) => Math.hypot(a, b);
const smooth = (a, b, v) => { const x = Math.min(1, Math.max(0, (v - a) / (b - a))); return x * x * (3 - 2 * x); };

export const LONGEST = 56; // steps before the middle of a copy repeats, at most. Every point costs a multiple of this
const HANDOVER = 0.14; // where a set takes over from the copy in the one before, as a distance from the middle of the dive

// places to begin, so that the first picture never has to wait for a search
const OPENINGS = [
	[39, -0.7436423016578859, 0.1318265198125947],
	[12, -0.1702688405393419, -1.0647963996992997],
	[41, 0.2725440919105675, 0.4854912478226515],
	[42, -0.0801772240512271, 0.656741892904047],
	[30, -0.7483601073774087, 0.1073065888929753],
	[38, 0.4288540600877229, -0.2313391362931228]
];

/** The set as a small copy sees it: the point c near a copy that repeats after `period` steps is this point of the whole set. Also how fast that changes with c. */
function seenFrom(c, period) {
	let z = c, dz = [1, 0], grow = [1, 0], bend = [0, 0];
	for (let i = 1; i < period; i++) {
		const b = div(dz, z), t = [2 * z[0], 2 * z[1]];
		bend = [bend[0] + b[0], bend[1] + b[1]];
		grow = mul(grow, t);
		dz = mul(t, dz);
		dz[0] += 1;
		z = mul(z, z);
		z = [z[0] + c[0], z[1] + c[1]];
	}
	const at = mul(grow, z), a = mul(at, bend), b = mul(grow, dz);
	return { at, rate: [a[0] + b[0], a[1] + b[1]] };
}
/** The point near `from` that the copy sees as `goal`. The middle of the copy sees itself as 0. */
function solve(from, period, goal) {
	let c = from;
	for (let i = 0; i < 30; i++) {
		const { at, rate } = seenFrom(c, period), step = div([goal[0] - at[0], goal[1] - at[1]], rate);
		c = [c[0] + step[0], c[1] + step[1]];
		if (!(size(c) < 3)) return null;
		if (size(step) < 1e-16) break;
	}
	return c;
}
/** How far c is from the edge of the set, or 0 inside it. */
function distance([x, y], most = 600) {
	const q = (x - 0.25) ** 2 + y * y;
	if (q * (q + x - 0.25) < 0.25 * y * y || (x + 1) ** 2 + y * y < 0.0625) return 0;
	let a = 0, b = 0, da = 0, db = 0;
	for (let i = 0; i < most; i++) {
		[da, db] = [2 * (a * da - b * db) + 1, 2 * (a * db + b * da)];
		[a, b] = [a * a - b * b + x, 2 * a * b + y];
		const r = a * a + b * b;
		if (r > 1e4) return (Math.sqrt(r) * Math.log(r)) / (2 * Math.hypot(da, db));
	}
	return 0;
}
/** After how many steps the disc of radius r round c first holds 0: how often the largest copy in it repeats. */
function periodIn(c, r) {
	let z = [0, 0], dz = [0, 0];
	for (let i = 1; i <= LONGEST; i++) {
		dz = mul([2 * z[0], 2 * z[1]], dz);
		dz[0] += 1;
		z = mul(z, z);
		z = [z[0] + c[0], z[1] + c[1]];
		if (size(z) > 1e3) return 0;
		if (size(z) < size(dz) * r) return i;
	}
	return 0;
}
// a few spots that are clearly black or clearly open in the whole set
const SIGNS = [[0, 0, 1], [-0.2, 0.4, 1], [-0.2, -0.4, 1], [-0.55, 0.2, 1], [-0.55, -0.2, 1], [-1, 0.1, 1], [-1, -0.1, 1], [0.45, 0, 0], [0.5, 0.3, 0], [0.5, -0.3, 0], [-0.75, 0.35, 0], [-0.75, -0.35, 0], [-0.45, 0.8, 0], [-0.45, -0.8, 0], [-1.3, 0.3, 0], [-1.3, -0.3, 0]];
/** Is this copy a good likeness of the whole set? Some are bent, or grow out of the side of a larger body. */
function faithful(middle, period) {
	const body = div([1, 0], seenFrom(middle, period).rate);
	return SIGNS.every(([x, y, black]) => {
		const c = mul([x, y], body);
		return !distance([middle[0] + c[0], middle[1] + c[1]], period * 40) === !!black;
	});
}
/** Is there something to see all the way down? Looks at a few pictures on the way: not mostly black, not empty, not a blur. */
function worthIt(c, deep) {
	let lace = 0, pictures = 0;
	for (let depth = 0.8; depth < deep - 1.5; depth += 1.2) {
		const far = Math.exp(-depth);
		let black = 0, open = 0, dense = 0, all = 0;
		for (let y = -3.5; y < 4; y++) for (let x = -6.5; x < 7; x++) {
			const d = distance([c[0] + (x / 8) * far, c[1] + (y / 8) * far], 400) / far;
			all++;
			if (!d) black++;
			else if (d > 0.14) open++;
			else if (d < 0.006) dense++;
		}
		if (black > all * (depth < 2.5 ? 0.6 : 0.4) || open > all * (depth < 2.5 ? 0.75 : 0.5) || dense > all * 0.8) return false;
		lace += dense / all;
		pictures++;
	}
	return lace / pictures > 0.12;
}

/** A dive of its own. random is there so that a test or a still can ask for the same one twice. */
export function createDive(random = Math.random) {
	const places = [], stages = [];
	let last = 0, here = 0;
	const between = (a, b) => a + (b - a) * random();

	/** Look for a new place, one small piece of work at a time. */
	function* search() {
		for (;;) {
			yield;
			// begin just outside one of the round bodies, between two of the bulbs that sit on it
			const many = Math.floor(between(2, 8)); // other bulbs than last time, for another landscape
			if (many === last) continue;
			const turn = (Math.floor(between(1, many)) + between(-0.16, 0.16)) / many, a = turn * 2 * Math.PI, r = between(1.001, 1.06);
			let c = random() < 0.75 ? [(r * Math.cos(a)) / 2 - (r * r * Math.cos(2 * a)) / 4, (r * Math.sin(a)) / 2 - (r * r * Math.sin(2 * a)) / 4] : [-1 + (r / 4) * Math.cos(a), (r / 4) * Math.sin(a)];
			// and wander to the edge of the set
			let d = distance(c);
			for (let i = 0; d > 1e-5 && i < 40; i++) {
				let best = null;
				for (let k = 0; k < 5; k++) {
					const b = between(0, 2 * Math.PI), next = [c[0] + 0.9 * d * Math.cos(b), c[1] + 0.9 * d * Math.sin(b)], left = distance(next);
					if (left && (!best || left < best[0])) best = [left, next];
				}
				if (!best) break;
				[d, c] = best;
			}
			if (!d) continue;
			const period = periodIn(c, 10 ** between(-6, -3.5));
			if (period < 9) continue;
			const middle = solve(c, period, [0, 0]);
			if (!middle || size([middle[0] - c[0], middle[1] - c[1]]) > 0.01) continue;
			const deep = Math.log(size(seenFrom(middle, period).rate));
			if (!(deep > 10.5 && deep < 15.5) || places.some((p) => size([p[1] - middle[0], p[2] - middle[1]]) < 1e-3)) continue;
			if (!faithful(middle, period)) continue;
			yield;
			if (worthIt(middle, deep)) { last = many; return [period, ...middle]; }
		}
	}
	let looking = null, timer = 0;
	/** Find the next place now. */
	function find() {
		looking ??= search();
		for (;;) {
			const { done, value } = looking.next();
			if (!done) continue;
			places.push(value);
			looking = null;
			return;
		}
	}
	/** Stay a few places ahead, in the pauses between frames. */
	function ahead(i) {
		if (timer || places.length > i + 3) return;
		timer = setTimeout(() => {
			timer = 0;
			looking ??= search();
			const { done, value } = looking.next();
			if (done) { places.push(value); looking = null; }
			ahead(i);
		}, 4);
	}

	/**
	 * One set on the way down: the path of the middle of its copy, which every point is measured against, how far from
	 * there the dive goes (shift), the size of the copy (body), how it is turned, its shade, and the depths at which it takes over
	 * (from) and hands over (to). A ring at some depth has a radius of exp(zero - depth).
	 */
	function stage(i) {
		while (stages.length <= i) {
			const k = stages.length, before = stages[k - 1];
			if (!k) places.push(OPENINGS[Math.floor(random() * OPENINGS.length)]);
			while (places.length < k + 2) find();
			const [period, ...middle] = places[k], [, ...next] = places[k + 1];
			const whole = seenFrom(middle, period).rate, first = div(next, whole);
			// the exact spot at the edge of the copy that looks like the next place, and how large and how turned the copy is there
			const goal = solve([middle[0] + first[0], middle[1] + first[1]], period, next) ?? [middle[0] + first[0], middle[1] + first[1]];
			const copy = div([1, 0], seenFrom(goal, period).rate), zero = before ? before.next : 0, turn = before ? before.after : 0;
			const path = new Float32Array(LONGEST * 2);
			for (let n = 1, z = middle; n < period; n++) {
				path.set(z, n * 2);
				z = mul(z, z);
				z = [z[0] + middle[0], z[1] + middle[1]];
			}
			const after = zero - Math.log(size(copy));
			stages.push({
				i: k, tint: k % 2 ? between(0.55, 0.9) : between(0.05, 0.4), period, path, middle, shift: [goal[0] - middle[0], goal[1] - middle[1]], body: div([1, 0], whole), zero, next: after,
				turn, after: turn - Math.atan2(copy[1], copy[0]), from: before ? before.to : -Infinity, to: after - Math.log(HANDOVER)
			});
		}
		ahead(i + 1);
		return stages[i];
	}
	/** The set that this depth belongs to. */
	function at(depth) {
		while (depth >= stage(here).to) here++;
		while (here > 0 && depth < stages[here].from) here--;
		return stages[here];
	}
	/** How the picture is turned at this depth. It rolls slowly, so that every copy arrives upright. */
	function turn(depth) {
		const s = at(depth);
		return Math.PI / 2 - s.turn + (s.turn - s.after) * smooth(Math.max(0, s.from), s.next - 0.8, depth);
	}
	return { stage, at, turn, places };
}
