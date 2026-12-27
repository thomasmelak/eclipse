// @ts-nocheck
// A set that isn't playing: the same numbers the listener produces, made up from a 124 BPM Afro tech pattern.
// Used for thumbnails and for looking at the scenes in silence.
import { BINS, ROWS } from './listener.js';

const PERC = [1, 0, 0, 0.7, 0, 0, 0.8, 0, 0, 0, 0.9, 0, 0.6, 0, 0, 0.5]; // three against four
export function createPretend({ bpm = 124, arrange = true } = {}) {
	const spec = new Float32Array(BINS), hist = new Float32Array(BINS * ROWS);
	const f = { time: 0, flow: 0, dt: 0, live: false, quiet: false, level: 0.7, loud: 0.5, hit: 0, low: 0, mid: 0, high: 0, kick: 0, hat: 0, kickId: 0, hatId: 0, beat: 0, bpm, locked: true, brk: 0, drop: 0, dropId: 0, spec, hist, row: 0, rows: 0, rowFrac: 0 };
	let six = -1, perc = 0, percAt = 40, bass = 0, chord = 0, rowClock = 0;
	const follow = (a, b, r, dt) => a + (b - a) * (1 - Math.exp(-dt * r));
	function step(dt) {
		f.dt = dt;
		f.time += dt;
		f.beat += (dt * bpm) / 60;
		// 64 beats: 44 of groove, 20 of breakdown, then the drop
		const at = f.beat % 64, broken = arrange && at >= 44;
		const s = Math.floor(f.beat * 4);
		if (s !== six) {
			six = s;
			const n = ((s % 16) + 16) % 16;
			if (n % 4 === 0 && !broken) {
				f.kick = 1;
				f.kickId++;
				if (f.brk > 0.45) { f.drop = 1; f.dropId++; }
			}
			if (n % 4 === 2) { f.hat = 1; f.hatId++; bass = broken ? 0.2 : 1; }
			if (PERC[n]) { perc = PERC[n]; percAt = 34 + ((n * 7 + (Math.floor(s / 16) % 4) * 5) % 30); }
			if (n === 3 || n === 10) chord = 1;
		}
		f.kick *= Math.exp(-dt * 6.5);
		f.drop *= Math.exp(-dt * 0.9);
		f.hat *= Math.exp(-dt * 14);
		perc *= Math.exp(-dt * 9);
		bass *= Math.exp(-dt * 6);
		chord *= Math.exp(-dt * 3.2);
		f.brk = broken ? Math.min(1, f.brk + dt / 5) : follow(f.brk, 0, 3, dt);
		f.low = follow(f.low, broken ? 0.12 : 0.35 + 0.65 * f.kick, 20, dt);
		f.mid = follow(f.mid, 0.25 + 0.5 * chord + 0.3 * perc, 12, dt);
		f.high = follow(f.high, 0.2 + 0.7 * f.hat, 25, dt);
		f.level = follow(f.level, broken ? 0.5 : 0.8, 1.5, dt);
		const bell = (i, c, w) => Math.exp(-(((i - c) / w) ** 2));
		for (let i = 0; i < BINS; i++) {
			const u = i / BINS;
			let v = 0.07 + 0.09 * Math.sin(f.time * 0.9 + i * 0.21) ** 2 + 0.06 * Math.sin(i * 1.7 + f.time * 2.3) ** 2;
			v += f.kick * (broken ? 0 : 1) * bell(i, 5, 7) + bass * 0.7 * bell(i, 15, 5);
			v += perc * 0.95 * bell(i, percAt, 3.2) + perc * 0.45 * bell(i, percAt * 1.42, 2.6);
			v += chord * (0.75 * bell(i, 46, 2.4) + 0.7 * bell(i, 52, 2.2) + 0.65 * bell(i, 59, 2.2) + 0.4 * bell(i, 74, 5));
			v += f.hat * 0.8 * bell(i, 112, 12) + (broken ? f.brk * 0.55 * bell(i, 30 + 60 * f.brk, 16) : 0);
			spec[i] = follow(spec[i], Math.min(1, v * (1 - 0.15 * u)), v > spec[i] ? 40 : 9, dt);
		}
		f.loud = follow(f.loud, Math.min(1, 0.2 + 0.5 * f.kick * (broken ? 0 : 1) + 0.35 * perc + 0.3 * chord + 0.2 * f.hat), 24, 7, dt);
		f.hit = Math.max(f.hit * Math.exp(-dt * 8), 0.75 * perc, 0.55 * chord, 0.4 * f.hat, broken ? 0 : f.kick);
		f.flow += dt * (0.25 + 0.9 * f.loud + 2.2 * f.hit);
		rowClock += dt;
		while (rowClock >= 1 / 30) {
			rowClock -= 1 / 30;
			f.row = (f.row + 1) % ROWS;
			f.rows++;
			hist.set(spec, f.row * BINS);
		}
		f.rowFrac = rowClock * 30;
		return f;
	}
	return {
		frame: f, step,
		/** Run ahead without drawing, so a still has some history in it. */
		skip(seconds) { for (let t = 0; t < seconds; t += 1 / 60) step(1 / 60); return f; },
		drop() { f.drop = 1; f.dropId++; f.kick = 1; f.kickId++; }
	};
}
