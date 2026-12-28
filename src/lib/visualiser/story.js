// @ts-nocheck
// What the music does to the picture over minutes rather than moments. A groove is totality. In a breakdown the moon slides
// off the sun, a riser brings it back, and the drop closes it. Everything here moves only while there is music:
// when it stops, so does the picture.
import { createDive } from './dive.js';
import { createPlunge } from './plunge.js';

export const TURNS = 16; // rings of cloth, each stepping to its own part of the sound
export const STRINGS = 9; // notes of the strings in the Mandelbrot scene, from bass to hats
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (v) => { const x = clamp(v); return x * x * (3 - 2 * x); };
const follow = (now, next, rate, dt) => now + (next - now) * (1 - Math.exp(-dt * rate));

/** The part of a frame that belongs to the story, at rest. */
export const beginning = () => ({
	play: 0, // is there music, 0 to 1
	brk: 0, rise: 0, drop: 0, dropId: 0, held: false, // breakdown, riser, drop, and a drop held down by hand
	open: 0, // how far the moon is off the sun
	flow: 0, tide: 0, // the clocks: flow only runs forward, the tide turns and runs in during a riser
	pace: 1, wave: 9, // how fast the land goes by, and seconds since the last drop
	dive: -1.3, way: createDive(), motion: 1, // how deep into the Mandelbrot set, by which way, and the Movement fader
	plunge: createPlunge(), // and the one that falls into the Mandelbulb
	strings: new Float32Array(STRINGS * 2), // how far each string swings, and where in its swing it is
	turns: new Float32Array(TURNS)
});

export function createStory(f, { bins, rows }) {
	const want = new Float32Array(TURNS), was = new Float32Array(TURNS), wait = new Float32Array(TURNS);
	const soft = new Float32Array(bins);
	const peak = new Float32Array(STRINGS), usual = new Float32Array(STRINGS);
	let rowClock = 0, tideWay = 1, fall = 0;

	/** A drop: from the music, or from the button. */
	function drop() {
		f.drop = 1;
		f.dropId++;
		f.wave = 0;
	}
	function step(dt) {
		if (f.held) {
			// held down: it stays ablaze, with a new ring of light on every beat
			f.drop = follow(f.drop, 0.8, 2, dt);
			if (f.wave > 60 / f.bpm) f.wave = 0;
		} else f.drop *= Math.exp(-dt * (0.9 + 3 * (1 - f.play)));
		if (f.drop < 0.002) f.drop = 0;
		f.wave += dt;
		const go = dt * Math.max(f.play, f.drop); // music time
		const out = smooth(f.brk);

		// the moon: out with the breakdown, in with the riser, home on the drop
		const goal = f.drop > 0.3 ? 0 : Math.max(out, smooth(f.rise / 0.16)) * (1 - f.rise);
		f.open = follow(f.open, goal, f.drop > 0.3 ? 26 : f.rise > 0 ? 3.5 : goal > f.open ? 1.2 : 5, f.drop > 0.3 ? dt : go);
		if (f.open < 0.0005) f.open = 0;

		const push = 0.12 + 0.9 * f.loud + 2.3 * f.hit;
		f.flow += go * push;
		tideWay = follow(tideWay, f.rise > 0 ? -(0.5 + 2 * f.rise) : 1 + 2 * f.drop, 3, go);
		f.tide += go * push * tideWay;
		f.pace = follow(f.pace, (1 - 0.62 * out) * (0.65 + 0.5 * f.loud) + 1.7 * f.rise * f.rise + 1.3 * f.drop, 4, go);

		// the camera that falls into the Mandelbrot set. It goes with the beat, all but hovers in a breakdown and a riser,
		// and all a drop does is throw it forward
		fall = follow(fall, push * 0.22 * f.motion * (1 - 0.85 * Math.max(out, smooth(f.rise / 0.16))) + 3.2 * f.drop, f.drop > 0.3 ? 7 : 4, go);
		f.dive += go * fall;
		// the one that falls into the Mandelbulb goes just as fast, but never hovers. A breakdown draws it back a little, a riser brings it in again
		f.plunge.step(go, { pace: fall + 0.13 * Math.max(out, smooth(f.rise / 0.16)), far: 0.35 * out * (1 - smooth(f.rise)) });
		// its strings: each is plucked by the sounds that start in its own part of the spectrum, hums along with what stays, and
		// rings on by itself, the bass longest
		for (let i = 0, a = 0; i < STRINGS; i++) {
			const b = Math.round(bins * 0.92 * ((i + 1) / STRINGS));
			let top = 0;
			for (; a < b; a++) top = Math.max(top, f.spec[a]);
			peak[i] = Math.max(0.25, top, peak[i] * Math.exp(-dt * 0.12));
			const pluck = Math.min(1, (1.7 * Math.max(0, top - usual[i]) + 0.4 * top) / peak[i]);
			usual[i] = follow(usual[i], top, 5, dt);
			f.strings[i * 2] = Math.max(f.strings[i * 2] * Math.exp(-dt * (1.5 + 0.35 * i)), pluck * f.play);
			f.strings[i * 2 + 1] = (f.strings[i * 2 + 1] + dt * 2 * Math.PI * (3 + 0.7 * i)) % (2 * Math.PI);
		}

		// each ring of the cloth takes a step when its own part of the sound starts
		const wide = bins / TURNS;
		for (let i = 0; i < TURNS; i++) {
			let s = 0;
			for (let b = i * wide; b < (i + 1) * wide; b++) s += f.spec[b] / wide;
			wait[i] -= dt;
			if (s - was[i] > 0.09 && wait[i] <= 0 && go > 0) { want[i]++; wait[i] = 0.12; }
			was[i] = follow(was[i], s, 14, dt);
			f.turns[i] = follow(f.turns[i], want[i], 16, dt);
		}

		// the last few seconds of sound, which the land is made of. It travels at the pace of the music
		rowClock += go * f.pace * 30;
		while (rowClock >= 1) {
			rowClock--;
			f.row = (f.row + 1) % rows;
			f.rows++;
			let run = 0;
			const R = 9, at = (i) => f.spec[clamp(i, 0, bins - 1)];
			for (let i = -R; i <= R; i++) run += at(i);
			for (let i = 0; i < bins; i++) {
				soft[i] += (run / (2 * R + 1) - soft[i]) * 0.28;
				const o = (f.row * bins + i) * 2;
				f.hist[o] = f.spec[i];
				f.hist[o + 1] = soft[i]; // smoothed, for long flowing lines
				run += at(i + R + 1) - at(i - R);
			}
		}
		f.rowFrac = rowClock;
	}
	return { step, drop };
}
