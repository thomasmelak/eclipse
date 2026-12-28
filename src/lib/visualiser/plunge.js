// @ts-nocheck
// The way into the Mandelbulb: an endless fall towards its edge, circling a little on the way. Where to is chosen while
// falling, again and again, so no two falls are the same.
//
// Numbers run out of digits long before a fall like this gets interesting. So the picture is never worked out from the
// beginning. The point it falls to (the target) is followed through the formula here, in double precision, and the shader
// only starts at the round where things the size of the picture have grown large enough to work with. Up to there the
// formula does no more than turn and stretch the space around the target, which one matrix says. A frame therefore costs
// the same however deep it is, and there is no end to it.
export const LENS = 1.05; // how far away the picture is held, in picture heights
export const FOOT = -0.335; // how high in the picture the text stands
export const LEVELS = 10, ROUNDS = 5; // how many rounds a picture can start from, and how many follow
const LOOKS = [[0, -0.12], [-0.3, -0.2], [0.3, -0.2], [-0.7, -0.35], [0.7, -0.35], [-0.12, -0.4], [0.2, -0.5], [-0.5, 0], [0.5, 0]]; // across and up
const TRIES = 30; // places looked at before each choice
const READY = 9, AHEAD = 18; // how far ahead the way must be settled, and how far it is looked for, each by a factor e
const PATIENCE = 12; // how often it turns back from a dead end
const NEAR = 0.15; // up to this far from the target a round is as good as a turn and a stretch

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const plus = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const longer = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const unit = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const times = (m, v, k = 1) => [0, 1, 2].map((i) => (m[i] * v[0] + m[i + 3] * v[1] + m[i + 6] * v[2]) * k); // m by columns, as in the shader

/** One round of the formula, without what is added at the end: the eighth power, then two turns. */
function raise(w, [ca, sa, cb, sb]) {
	const out = Math.max(Math.hypot(w[0], w[1]), 1e-12);
	let a = w[2], b = out, c = w[0] / out, d = w[1] / out;
	for (let k = 0; k < 3; k++) [a, b, c, d] = [a * a - b * b, 2 * a * b, c * c - d * d, 2 * c * d];
	const u = b * c, v = b * d, t = cb * v - sb * a;
	return [ca * u - sa * t, sa * u + ca * t, sb * v + cb * a];
}
/** What a round does to a small step dw away from w. */
function raiseStep(w, dw, [ca, sa, cb, sb]) {
	const out = Math.max(Math.hypot(w[0], w[1]), 1e-12), dout = (w[0] * dw[0] + w[1] * dw[1]) / out;
	let a = w[2], b = out, c = w[0] / out, d = w[1] / out, da = dw[2], db = dout, dc = (dw[0] - c * dout) / out, dd = (dw[1] - d * dout) / out;
	for (let k = 0; k < 3; k++) {
		[da, db, dc, dd] = [2 * (a * da - b * db), 2 * (a * db + b * da), 2 * (c * dc - d * dd), 2 * (c * dd + d * dc)];
		[a, b, c, d] = [a * a - b * b, 2 * a * b, c * c - d * d, 2 * c * d];
	}
	const u = db * c + b * dc, v = db * d + b * dd, t = cb * v - sb * da;
	return [ca * u - sa * t, sa * u + ca * t, sb * v + cb * da];
}
/** How much a round stretches the space around w, as the shader reckons it: see there. */
function stretch(w) {
	const out = Math.max(Math.hypot(w[0], w[1]), 1e-9), r = Math.hypot(out, w[2]), along = r ** 7;
	let a = w[2], b = out;
	for (let k = 0; k < 3; k++) [a, b] = [a * a - b * b, 2 * a * b];
	return 8 * along * Math.max(1, Math.abs(b) / (out * along + 1e-20)) ** 0.25;
}
/** The longest and the shortest that a step of length one can become, as logarithms. */
function sizes(m) {
	const c = [m.slice(0, 3), m.slice(3, 6), m.slice(6, 9)], g = (i, j) => dot(c[i], c[j]);
	const q = (g(0, 0) + g(1, 1) + g(2, 2)) / 3, p1 = g(0, 1) ** 2 + g(0, 2) ** 2 + g(1, 2) ** 2;
	const p = Math.sqrt(((g(0, 0) - q) ** 2 + (g(1, 1) - q) ** 2 + (g(2, 2) - q) ** 2 + 2 * p1) / 6);
	if (p < 1e-6 * q) return [0.5 * Math.log(q), 0.5 * Math.log(q)];
	const b = (i, j) => (g(i, j) - (i === j ? q : 0)) / p;
	const det = b(0, 0) * (b(1, 1) * b(2, 2) - b(1, 2) ** 2) - b(0, 1) * (b(0, 1) * b(2, 2) - b(1, 2) * b(0, 2)) + b(0, 2) * (b(0, 1) * b(1, 2) - b(1, 1) * b(0, 2));
	const a = Math.acos(Math.min(1, Math.max(-1, det / 2))) / 3;
	return [0.5 * Math.log(q + 2 * p * Math.cos(a)), 0.5 * Math.log(Math.max(q + 2 * p * Math.cos(a + (2 * Math.PI) / 3), 1e-30))];
}

/** A fall of its own. random is there so that a test or a still can ask for the same one twice. */
export function createPlunge(random = Math.random) {
	// Which way the camera looks when the picture is e^d in size. It circles and leans as it falls, slowly and never in step
	const phase = Array.from({ length: 5 }, () => random() * 6.283), tip = random() * 1.4 - 0.7;
	const turned = (a, b, by) => [plus(longer(a, Math.cos(by)), b, Math.sin(by)), plus(longer(b, Math.cos(by)), a, -Math.sin(by))];
	function facing(d) {
		const round = phase[0] + 1.1 * Math.sin(d * 0.13 + phase[1]) + 0.6 * Math.sin(d * 0.079 + phase[2]);
		let ahead = [Math.cos(round), Math.sin(round), 0], right = [Math.sin(round), -Math.cos(round), 0], up = [0, 0, 1];
		[ahead, up] = turned(ahead, up, tip + 0.35 * Math.sin(d * 0.17 + phase[3]));
		[right, up] = turned(right, up, 0.5 * Math.sin(d * 0.19 + phase[4]));
		return { ahead, right, up };
	}
	const a = random() * 6.283, b = random() * 6.283, spin = [Math.cos(a), Math.sin(a), Math.cos(b), Math.sin(b)]; // the two turns in every round: they make the shape
	const mood = random() * 6.283;

	// The target, round after round: where it is (w), what has become of the space around it (m, times e to the power of s),
	// how much it has been stretched (g, times the same), and up to how far from the target this round is good (r, a logarithm)
	let c = [0, 0, 0];
	const way = [{ w: [0, 0, 0], m: [1, 0, 0, 0, 1, 0, 0, 0, 1], s: 0, g: 1, r: 9, flat: 0 }];
	const last = () => way[way.length - 1];
	function onward(from) {
		const m = [0, 3, 6].flatMap((i) => raiseStep(from.w, from.m.slice(i, i + 3), spin)).map((v, i) => (i % 4 ? v : v + Math.exp(-from.s)));
		const long = Math.hypot(...m) / Math.sqrt(3), s = from.s + Math.log(long);
		const next = { w: plus(raise(from.w, spin), c), m: m.map((v) => v / long), s };
		const [most, least] = sizes(next.m);
		next.r = Math.min(Math.log(NEAR) - s - most, from.r - 0.9);
		next.g = Math.exp(most);
		next.flat = most - least;
		return next;
	}

	/** All that is needed to work out the surroundings of the target at size e^d, with lengths measured in that size. With care, more rounds are worked out in full. */
	function table(d, care = 0, wide = 2) {
		let i = way.length - 1;
		while (i > 0 && way[i].r - care < d + wide) i--;
		const t = { size: Math.exp(d), c, at: [], m: [], g: [], r: [] };
		for (let k = 0; k < LEVELS; k++) {
			const l = way[Math.min(i + k, way.length - 1)], big = Math.exp(l.s + d);
			t.at.push(l.w);
			t.m.push(l.m.map((v) => v * big));
			t.g.push(l.g * big);
			t.r.push(i + k < way.length ? Math.exp(2 * Math.min(l.r - care - d, 20)) : 0);
		}
		return t;
	}
	/** How far q is from the surface, the same sum as in the shader. */
	function gap(t, q, rounds = ROUNDS) {
		const l = dot(q, q);
		let k = 0;
		while (k + 1 < LEVELS && l < t.r[k + 1]) k++;
		let w = plus(t.at[k], times(t.m[k], q)), grow = t.g[k], m = dot(w, w);
		for (let i = 0; i < rounds; i++) {
			grow = stretch(w) * grow + t.size;
			w = plus(plus(raise(w, spin), t.c), q, t.size);
			if (!i && k + 1 < LEVELS && t.r[k + 1]) {
				const x = Math.min(1, Math.max(0, (l - t.r[k + 1]) / (Math.min(6 * t.r[k + 1], t.r[k]) - t.r[k + 1]))), far = x * x * (3 - 2 * x), there = plus(t.at[k + 1], times(t.m[k + 1], q));
				w = plus(there, plus(w, there, -1), far);
				grow = t.g[k + 1] + (grow - t.g[k + 1]) * far;
			}
			m = dot(w, w);
			if (m > 64) break;
		}
		return (0.25 * Math.log(m) * Math.sqrt(m)) / grow;
	}

	/** Looks for the next target near this one, a piece at a time, each time at a fifth of the size. */
	let known = Math.log(1.3); // the size down to which the way is settled, as a logarithm
	let shown = Infinity; // the smallest size drawn so far
	const settled = (d) => d > shown - READY; // may this size no longer change, because it can be seen?
	const past = []; // the last few choices, to come back to from a dead end
	let patience = PATIENCE, deepest = known;
	function* deeper() {
		for (;;) {
			const d = known;
			let i = way.length - 1;
			while (i > 0 && way[i].r < d) i--;
			way.length = i + 1; // the rounds after this one depend on where the target will be
			const end = way[i], shift = (l, q) => ({ ...l, w: plus(l.w, times(l.m, q, Math.exp(l.s + d))) });
			if (end.w.some(Boolean)) while (last().r > d - 3) way.push(onward(last()));
			const t = table(d, 2), { ahead, right, up } = facing(d);
			/** Where the camera was when it was this far away. */
			const behind = (far) => longer(facing(d + Math.log(far)).ahead, -far);
			const spot = (x, y, s) => plus(plus(s < -1 ? behind(-s) : longer(ahead, s), right, x), up, y);
			/** How far away the land is at x, y, coming from s; null if there is only sky. */
			const land = (x, y, s) => {
				for (let i = 0, before = s; i < 160 && s < 5; i++) {
					let h = gap(t, spot(x, y, s), 9);
					if (h < 0) for (let k = 0; k < 12 && !(h >= 0 && h < 0.0004); k++) { const mid = (before + s) / 2; h = gap(t, spot(x, y, mid), 9); if (h < 0) s = mid; else before = mid; if (h >= 0 && h < 0.0004) s = mid; }
					if (h < 0.0004) return h < 0 ? before : s;
					before = s;
					s += h * 0.7;
				}
				return null;
			};
			/** The nearest land to where the middle is now. */
			const nearest = () => {
				let q = [0, 0, 0], best = null, least = 1e9;
				for (let i = 0; i < 60 && !(least < 0.0005); i++) {
					const h = gap(t, q, 9), e = Math.max(0.0005, Math.abs(h) * 0.3);
					if (h >= 0 && h < least) [best, least] = [q, h];
					q = plus(q, unit([0, 1, 2].map((j) => { const p = [...q]; p[j] += e; return gap(t, p, 9) - h; })), -h * 0.7);
				}
				return best;
			};
			// sometimes it likes round berries, where all is even, and sometimes ribbons and swirls
			const taste = 0.8 + 0.8 * Math.sin(d * 0.45 + mood);
			let best = null;
			for (let k = 0; k < TRIES || (k < 2 * TRIES && !(best?.bad < 5)); k++) {
				// every other try goes down from the sky to where the land begins, for that is the edge; the rest go anywhere
				const edge = k % 2 === 0, x = edge ? (((k % TRIES) + random()) / TRIES - 0.5) * 1.1 : (random() - 0.5) * 0.9;
				const from = k < TRIES || best ? -6 : -0.7; // nowhere to go: then never mind what is in the way further back
				let above = edge ? 0.5 : random() * 0.7 - 0.4, s = null, y = above;
				for (; y > -0.7; y -= 0.07) { s = land(x, y, from); if (s !== null) break; above = y; yield; }
				yield;
				if (s === null || s < -0.75) continue; // nothing there, or something in the way
				if (above > y) for (let j = 0; j < 7; j++) { const mid = (above + y) / 2, got = land(x, mid, from); if (got === null) above = mid; else { y = mid; s = got; } yield; }
				yield;
				if (s < -0.75) continue;
				const q = spot(x, y, s);
				// What would it be like there? Best is where space is stretched evenly, or all there is to see is drawn out into threads
				let l = shift(end, q), bad = 0.5 * random() + 0.6 * Math.abs(x) + (above > y ? 0 : 0.7);
				for (let j = 0; j < 5; j++) { if (dot(l.w, l.w) < 9) l = onward(l); bad += Math.max(0, l.flat - taste) ** 1.7 * [0.6, 1, 0.8, 0.6, 0.4][j]; }
				// and is there room to fly there?
				let room = 1;
				for (let far = 0.12; far < 5 && room > 0; ) { const h = gap(t, plus(q, behind(far)), 9); room = Math.min(room, h / far); far += Math.max(h * 0.8, far * 0.05); }
				bad += 250 * Math.max(0, 0.15 - room);
				yield;
				// There should be land below and about, not dust or thin air: a few looks from where the camera will be
				if (!best || bad < best.bad) {
					let bare = 0;
					for (const [a, b] of LOOKS) {
						const at = plus(q, ahead, -0.4), way = unit(plus(plus(ahead, right, a), up, b));
						let far = 0, h = 1;
						for (let i = 0; i < 40 && far < 1.2 && h > 0.002; i++) { h = gap(t, plus(at, way, far), 9); far += h; }
						if (h > 0.002) bare++;
					}
					bad += bare * bare * 0.25;
					if (!best || bad < best.bad) best = { bad, q };
					yield;
				}
			}
			// No room to go on, or nothing worth seeing: go back a choice or more and take another way, unless that can be seen already
			if (d < deepest) [patience, deepest] = [PATIENCE, d];
			const again = past[Math.max(0, past.length - 1 - (PATIENCE - patience) / 2 | 0)];
			if (!(best?.bad < 10) && patience > 0 && again && !settled(again.known)) {
				patience--;
				past.length = past.indexOf(again);
				({ known, c } = again);
				way.splice(0, way.length, ...again.way);
				yield;
				continue;
			}
			past.push({ known: d, c, way: way.slice(0, way.indexOf(end) + 1) });
			if (past.length > 6) past.shift();
			const q = best?.q ?? nearest();
			if (q) {
				// a step this small means next to nothing a few rounds earlier, so from there on the way is walked again
				const k = Math.max(0, way.indexOf(end) - 6);
				c = plus(c, q, Math.exp(d));
				way[k] = shift(way[k], q);
				way.length = k + 1;
			}
			known = d - 1.6;
			while (last().r > known - 3) way.push(onward(last()));
			yield;
		}
	}
	const choosing = deeper();
	const start = Math.log(2.9);
	const f = { deep: 0, back: 0, foot: 0 };
	const size = () => start - f.deep + f.back; // of the picture, as a logarithm
	/** Settle the way on from here, for no longer than this many milliseconds. */
	function search(on, budget = Infinity) {
		const since = performance.now();
		while (known > size() - on && performance.now() - since < budget) choosing.next();
	}
	/** What the shader needs to know to draw it from here. */
	f.view = () => {
		search(READY); // what is on screen has to be settled
		shown = Math.min(shown, size());
		const d = size(), t = table(d), { ahead, right, up } = facing(d);
		return { eye: longer(ahead, -1), right, up, ahead, deep: d, home: [...t.c, t.size], at: t.at.flatMap((w, i) => [...w, t.g[i]]), map: t.m.flat(), good: t.r, spin };
	};
	/** How near the land is to q, a place in the picture: the middle is at 0, 0, 0 and the camera one away from it. */
	f.gap = (q) => gap(table(size(), 2), q, 9);
	/** How far the land is at this place in the picture (0 the middle, 0.5 the top edge), or 0 if there is none. */
	function lands(y, x = 0) {
		const t = table(size()), { ahead, right, up } = facing(size()), d = unit(plus(plus(longer(ahead, LENS), up, y), right, x)), eye = longer(ahead, -1);
		for (let i = 0, s = 0; i < 40 && s < 5; i++) {
			const h = gap(t, plus(eye, d, s), 5);
			if (h < 0.01 * s) return s;
			s += h;
		}
		return 0;
	}
	/** go is how much music has passed, pace how fast to fall, far (0 to 1) how far to draw back from it. */
	f.step = (go, { pace, far = 0 }) => {
		if (!(go > 0)) return;
		f.deep += go * pace;
		f.back += (1.3 * far - f.back) * (1 - Math.exp(-go * 0.8));
		search(AHEAD, known > size() - READY - 3 ? 4 : 1); // a little of the time goes into what comes later
		while (way.length > 40 && way[1].r > size() + 6) way.shift();
		// the letters stand as far away as the land at their feet
		const land = lands(FOOT) || f.foot || 0.8;
		f.foot = f.foot ? f.foot + (land - f.foot) * (1 - Math.exp(-go * 4)) : land;
	};
	return f;
}
