// @ts-nocheck
// The camera of the Mandelbulb scene. It flies low over the surface, follows it up and down, and never takes the same way
// twice: the course wanders at random, and the shape itself slowly turns inside out underneath.
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const follow = (now, next, rate, dt) => now + (next - now) * (1 - Math.exp(-dt * rate));
export const LENS = 1.05; // how far away the picture is held, in picture heights
export const FOOT = -0.335; // how high in the picture the text stands

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const plus = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const unit = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

/** How far p is from the surface, the same sum as in the shader. Fewer rounds give a smoother one. */
export function bulb(p, [ca, sa, cb, sb], rounds) {
	let [x, y, z] = p, m = dot(p, p), grow = 1;
	for (let i = 0; i < rounds; i++) {
		grow = 8 * m ** 3.5 * grow + 1;
		const out = Math.max(Math.hypot(x, y), 1e-9);
		let a = z, b = out, c = x / out, d = y / out;
		for (let k = 0; k < 3; k++) [a, b, c, d] = [a * a - b * b, 2 * a * b, c * c - d * d, 2 * c * d];
		const u = b * c, v = b * d, w = sb * v + cb * a, t = cb * v - sb * a;
		x = ca * u - sa * t + p[0];
		y = sa * u + ca * t + p[1];
		z = w + p[2];
		m = x * x + y * y + z * z;
		if (m > 64) break;
	}
	return (0.25 * Math.log(m) * Math.sqrt(m)) / grow;
}

/** A flight of its own. random is there so that a test or a still can ask for the same one twice. */
export function createFlight(random = Math.random) {
	const turns = [random() * 6.28, random() * 6.28], seeds = Array.from({ length: 6 }, () => random() * 100);
	const f = { eye: null, right: [1, 0, 0], up: [0, 0, 1], ahead: [0, 1, 0], spin: [1, 0, 1, 0], height: 0.5, foot: 0.3, turns };
	// a slow curve that never repeats, between -1 and 1
	const wander = (t, s) => 0.6 * Math.sin(t * 0.61 + seeds[s]) + 0.4 * Math.sin(t * 1.37 + seeds[s] * 2.3);
	const spin = () => (f.spin = [Math.cos(turns[0]), Math.sin(turns[0]), Math.cos(turns[1]), Math.sin(turns[1])]);
	const away = (p, e = 0.02) => unit([0, 1, 2].map((i) => { const a = [...p], b = [...p]; a[i] += e; b[i] -= e; return bulb(a, f.spin, 3) - bulb(b, f.spin, 3); }));

	spin();
	const z = random() * 1.2 - 0.6, a = random() * 6.28, level = Math.sqrt(1 - z * z);
	let floor = [level * Math.cos(a), level * Math.sin(a), z], course = unit(cross(floor, [0.2, 0.1, 1])), way = 0, bank = 0, down = 0.9, side = 0;
	const bare = [0, 0]; // how much of the left and of the right half of the picture is bare
	f.eye = plus([0, 0, 0], floor, 1.9);
	for (let i = 0; i < 40; i++) f.eye = plus(f.eye, floor, (f.height - bulb(f.eye, f.spin, 3)) * 0.5);

	/** How far the land is at this place in the picture (0 the middle, 0.5 the top edge), or 0 if there is none. */
	function lands(y, x = 0, rounds = 4) {
		const d = unit(plus(plus(plus([0, 0, 0], f.ahead, LENS), f.up, y), f.right, x));
		for (let i = 0, t = 0; i < 40 && t < 4; i++) {
			const h = bulb(plus(f.eye, d, t), f.spin, rounds);
			if (h < 0.01 * t) return t;
			t += h;
		}
		return 0;
	}
	/** Is it bare there: land, but level, with nothing on it to see? */
	f.bare = (x, y) => {
		const [a, b, c] = [0, 0.035, -0.035].map((d) => lands(y + d, x + d, 5));
		return a && b && c && Math.abs(b + c - 2 * a) < 0.013 * a ? 1 : 0;
	};

	/**
	 * go is how much music has passed, pace how fast to fly, far (0 to 1) how much of the whole there is to see, and
	 * near (0 to 1) how close a riser has brought it.
	 */
	f.step = (go, { pace, far, near }) => {
		if (!(go > 0)) return;
		way += go * pace;
		// up and down over the land, far out in a breakdown, and in again with the riser
		const low = Math.exp(-2.35 + 0.75 * wander(way * 0.5, 0)), goal = Math.exp((Math.log(low) + 0.8 * (bare[0] + bare[1])) * (1 - far) + Math.log(1.35) * far) * (1 - near) + 0.07 * near;
		f.height = Math.exp(follow(Math.log(f.height), Math.log(goal), goal > f.height ? 0.7 : 1.1, go));
		turns[0] += go * pace * f.height * 0.09;
		turns[1] += go * pace * f.height * 0.067;
		spin();
		// it wanders, and turns away from where there is little to see
		side = 1 - side;
		bare[side] = follow(bare[side], f.bare((side ? 1 : -1) * random() * 0.8, random() * 0.7 - 0.45), 3, 2 * go);
		const veer = 0.55 * wander(way * 0.8, 1) + 1.6 * (bare[1] - bare[0]), ahead = pace * f.height * 1.5 * go;
		floor = unit(plus(floor, away(f.eye, Math.max(0.01, f.height * 0.5)), 1 - Math.exp(-go * 2.5)));
		course = unit(plus(course, floor, -dot(course, floor)));
		course = unit(plus(course, cross(floor, course), veer * go * pace * 0.8));
		f.eye = plus(f.eye, course, ahead);
		// keep the height, and never touch the ground
		const smooth = bulb(f.eye, f.spin, 3), real = bulb(f.eye, f.spin, 6), short = clamp(1 - real / (0.45 * f.height));
		f.eye = plus(f.eye, floor, (f.height - smooth) * (1 - Math.exp(-go * 2)) + short * f.height * (1 - Math.exp(-go * 6)));
		// it looks ahead and down, and at the whole of it from far out: just far enough down that the dark beyond is a strip along the top
		const tilt = go * (0.5 + 0.5 * pace) * (lands(0.26 + 0.12 * wander(way * 0.6, 2)) ? (lands(0.48) ? -0.4 : 0) : 1);
		down = clamp(down + tilt, 0.35, 1.3);
		const view = plus(plus([0, 0, 0], course, Math.cos(down)), floor, -Math.sin(down)), whole = unit(f.eye), k = clamp((f.height - 0.25) / 0.5);
		const aim = unit(plus(plus([0, 0, 0], view, 1 - k), whole, -k));
		f.ahead = unit(plus(f.ahead, aim, 1 - Math.exp(-go * 2.2)));
		bank = follow(bank, -clamp(veer, -0.8, 0.8) * 0.5, 1.5, go);
		const right = unit(cross(f.ahead, plus(plus([0, 0, 0], floor, 1 - k), course, k))), up = cross(right, f.ahead);
		f.right = plus(plus([0, 0, 0], right, Math.cos(bank)), up, Math.sin(bank));
		f.up = cross(f.right, f.ahead);
		f.foot = follow(f.foot, lands(FOOT) || f.foot, 4, go); // the letters stand as far away as the land at their feet
	};
	// settle in before the first picture
	for (let i = 0; i < 240; i++) f.step(1 / 30, { pace: 0.6, far: 0, near: 0 });
	return f;
}
