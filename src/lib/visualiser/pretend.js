// @ts-nocheck
// Makes up the numbers a listener would hear from an Afro house record, so the scenes can be drawn without any sound:
// for the thumbnails and the silent prototype.
import { BINS, ROWS } from './listener.js';
import { createStory, beginning } from './story.js';

const PERC = [0, 0, 0, 0.7, 0, 0, 0.9, 0, 0, 0, 0.8, 0, 0, 0.5, 0, 0.6]; // a hand drum pattern in sixteenths
export const PARTS = [['Groove', 32], ['Breakdown', 16], ['Riser', 16]]; // in beats, then the drop and round again
const LOOP = PARTS.reduce((a, p) => a + p[1], 0);

/** arrange: a full story, or only the groove. */
export function createPretend({ bpm = 124, arrange = true } = {}) {
	const spec = new Float32Array(BINS), hist = new Float32Array(BINS * ROWS * 2);
	const f = {
		...beginning(), play: 1, time: 0, dt: 0, live: false, quiet: false, level: 0.7, loud: 0.5, hit: 0, low: 0, mid: 0, high: 0,
		kick: 0, hat: 0, kickId: 0, hatId: 0, beat: 0, bpm, locked: true, spec, hist, row: 0, rows: 0, rowFrac: 0
	};
	const story = createStory(f, { bins: BINS, rows: ROWS });
	let six = -1, perc = 0, percAt = 40, bass = 0, chord = 0, roll = 0, playing = true, part = 'Groove';
	const follow = (a, b, r, dt) => a + (b - a) * (1 - Math.exp(-dt * r));
	const bell = (i, c, w) => Math.exp(-(((i - c) / w) ** 2));

	function step(dt) {
		f.dt = dt;
		f.time += dt;
		f.play = follow(f.play, playing ? 1 : 0, playing ? 25 : 9, dt);
		if (f.play < 0.004) f.play = 0;
		const on = f.play;
		if (playing) f.beat += (dt * bpm) / 60;
		let at = arrange ? f.beat % LOOP : 0, p = 0;
		while (at >= PARTS[p][1]) at -= PARTS[p++][1];
		part = PARTS[p][0];
		const groove = p === 0, rising = p === 2 ? at / PARTS[2][1] : 0, breath = p === 2 && at > PARTS[2][1] - 1; // the last beat is silence
		const s = Math.floor(f.beat * 4);
		if (s !== six && playing) {
			six = s;
			const n = ((s % 16) + 16) % 16;
			if (groove) {
				if (n % 4 === 0) {
					f.kick = 1;
					f.kickId++;
					if (f.brk > 0.45) { story.drop(); f.brk = f.rise = 0; }
				}
				if (n % 4 === 2) { f.hat = 1; f.hatId++; bass = 1; }
				if (n === 3 || n === 10) chord = 1;
			} else if (n === 0 || n === 10) chord = 0.9;
			if (PERC[n] && !breath) { perc = PERC[n] * (groove ? 1 : 0.6); percAt = 34 + ((n * 7 + (Math.floor(s / 16) % 4) * 5) % 30); }
			// the snare roll: beats, then halves, then quarters
			if (rising && !breath && s % (rising < 0.5 ? 4 : rising < 0.75 ? 2 : 1) === 0) roll = 0.4 + 0.6 * rising;
		}
		f.kick *= Math.exp(-dt * 6.5);
		f.hat *= Math.exp(-dt * 14);
		perc *= Math.exp(-dt * 9);
		bass *= Math.exp(-dt * 6);
		chord *= Math.exp(-dt * (groove ? 3.2 : 1.6));
		roll *= Math.exp(-dt * 10);
		if (groove) f.brk = follow(f.brk, 0, 3, on * dt);
		else f.brk = Math.min(1, f.brk + (on * dt) / 3.5);
		f.rise = rising ? Math.max(f.rise, 0.95 * Math.min(1, rising * 1.05)) : 0;
		const hush = on * (breath ? 0.05 : 1), sweep = rising ** 1.4;
		f.low = follow(f.low, (groove ? 0.2 + 0.8 * f.kick : 0.08) * hush, 20, dt);
		f.mid = follow(f.mid, (0.1 + 0.55 * chord + 0.3 * perc + 0.35 * roll) * hush, 12, dt);
		f.high = follow(f.high, (0.1 + 0.8 * f.hat + 0.6 * sweep) * hush, 25, dt);
		f.level = follow(f.level, (groove ? 0.8 : 0.4 + 0.5 * sweep) * hush, 1.5, dt);
		for (let i = 0; i < BINS; i++) {
			let v = (groove ? f.kick : 0) * bell(i, 5, 7) + bass * 0.7 * bell(i, 15, 5);
			v += perc * 0.95 * bell(i, percAt, 3.2) + perc * 0.45 * bell(i, percAt * 1.42, 2.6);
			v += chord * (0.75 * bell(i, 46, 2.4) + 0.7 * bell(i, 52, 2.2) + 0.65 * bell(i, 59, 2.2) + 0.4 * bell(i, 74, 5));
			v += f.hat * 0.8 * bell(i, 112, 12) + roll * 0.8 * (bell(i, 40, 6) + bell(i, 92, 18)) + sweep * 0.9 * bell(i, 50 + 62 * rising, 13);
			spec[i] = follow(spec[i], Math.min(1, v * (1 - (0.15 * i) / BINS)) * hush, v * hush > spec[i] ? 40 : 9, dt);
		}
		f.loud = follow(f.loud, Math.min(1, (groove ? 0.2 + 0.5 * f.kick : 0.12) + 0.35 * perc + 0.35 * chord + 0.2 * f.hat + 0.3 * roll + 0.45 * sweep) * hush, 14, dt);
		f.hit = Math.max(f.hit * Math.exp(-dt * 8), hush * Math.max(0.75 * perc, 0.55 * chord, 0.4 * f.hat, 0.8 * roll, groove ? f.kick : 0));
		story.step(dt);
		return f;
	}
	return {
		frame: f, step,
		/** Run ahead without drawing, so a still has some history in it. */
		skip(seconds) { for (let t = 0; t < seconds; t += 1 / 60) step(1 / 60); return f; },
		press() { if (!f.held) { f.held = true; story.drop(); f.kick = 1; f.kickId++; } },
		release() { f.held = false; },
		get playing() { return playing; },
		set playing(v) { playing = v; },
		get part() { return playing ? (f.drop > 0.3 ? 'Drop' : part) : 'Stopped'; }
	};
}
