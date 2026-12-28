// @ts-nocheck
// Hears the shape of the music rather than single sounds: whether anything is playing at all, breakdowns (the kick has
// gone), risers (everything climbs towards something) and drops.
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (a, b, v) => { const x = clamp((v - a) / (b - a)); return x * x * (3 - 2 * x); };
const db = (v) => 20 * Math.log10(v + 1e-6);

export const FAINT = 0.0006; // quieter than this is silence
const HOLD = 30; // looks back over this many frames, about half a second, so the gap between two kicks is not a stop
// broad bands, low to high, and how many decibels plain room noise wanders in each. Music moves more than that
const WANDER = [4.2, 3.4, 2.6, 1.8, 1.4], WIDE = WANDER.length;
// how much of the usual kick's bass a hit needs: with less than SOLID it is a bass note or a tom, with SURELY only a kick will do
const SOLID = 0.45, SURELY = 0.7;

// Between the hits of a record there are quiet moments, and in a build-up those get fuller and fuller. So the top end is
// split into bands, low to high, the highest counting most, and what matters in each is the quietest half beat lately.
// A chord that comes and goes leaves that where it was, however loud it is.
const SLOT = 0.5, SLOTS = 64; // measured in half beats, going back 32 beats
const EDGES = [0.43, 0.55, 0.67, 0.79, 0.9, 1], WEIGHT = [0.5, 0.75, 1, 1.25, 1.5], BANDS = WEIGHT.length, TOTAL = 5;
const DEEP = 36; // this many decibels below the loudest counts as empty
const QUIETEST = [2, 4, 8]; // the quietest of this many beats
// What counts as a build-up: which of the quietest to look at, how many beats in a step, how many steps, how many of them
// have to climb, and how far they have to get together. Short and steep, or long and slow
const CLIMBS = [[0, 1, 6, 4, 0.12], [1, 2, 6, 4, 0.14], [2, 8, 2, 2, 0.1], [2, 8, 3, 3, 0.09]];
const LOUDNESS = QUIETEST.length;
const OVER = [LOUDNESS, 2, 8, 6, 0.085]; // while the kick plays there are no quiet moments, so it is plain loudness, over four bars
const READY = [0.8, 0.88, 0.93]; // how far a riser takes the picture by the end of each phrase. The last step belongs to the drop

export function createStructure(bins) {
	const follow = (now, next, rate, dt) => now + (next - now) * (1 - Math.exp(-dt * rate));
	// is it playing
	const recent = new Float32Array(HOLD), wide = new Float32Array(WIDE), top = new Float32Array(WIDE), low = new Float32Array(WIDE);
	let at = 0, ref = 0, lasting = [], moving = 0, moves = 0, share = 1, hushed = false, play = 0, shock = 0;
	// kicks
	const calm = new Float32Array(32); // the loudest the bass was in each of the last half seconds
	let calmAt = 0, calmTime = 0, bass = 0;
	let hits = []; // the latest bass hits, newest first
	let kick = 0, lone = 0; // the bass in this record's kick, 0 until it is known, and in the strongest single hit since it left
	let brk = 0, lastKick = -9, without = 0, away = 0, sure = 0;
	// the climb
	const power = new Float32Array(BANDS), levels = new Float32Array(BANDS), whole = new Float32Array(BANDS), tops = new Float32Array(BANDS).fill(-200);
	const full = WEIGHT.map(() => new Float32Array(SLOTS)), quiet = [...QUIETEST, LOUDNESS].map(() => new Float32Array(SLOTS));
	let slot = 0, age = 0, part = 0, clock = 0;
	let rise = 0, up = 0, speed = 0, usual = 0.8, best = 0, climbs = 0, flat = 0, failed = false, target = 0, phrase = 0;

	function reset() {
		for (const list of [recent, calm, power, levels, whole]) list.fill(0);
		tops.fill(-200);
		ref = moving = play = brk = rise = kick = lone = climbs = age = part = clock = up = away = without = 0;
		hits = [];
		lasting = [];
		failed = false;
		lastKick = -9;
	}

	/**
	 * A thump on the table or a hand on the microphone: far louder than the music, and over in a moment. Nothing may be
	 * learnt from it, or the music would seem silent next to it. If it lasts, it is the music that got louder.
	 */
	function startled(dt, rms) {
		if (ref && rms > (shock ? 2 : 4) * ref) shock += dt;
		else shock = 0;
		return shock > 0 && shock < 1.5;
	}

	/** 0 when the music has stopped, 1 when it is playing. A quiet passage sits in between. */
	function presence(dt, rms, energies, sensitivity, locked, bang) {
		recent[at = (at + 1) % HOLD] = bang ? Math.min(rms, ref) : rms;
		let peak = 0;
		for (const v of recent) if (v > peak) peak = v;
		if (at === 0) lasting = [peak, ...lasting.slice(0, 3)];
		share = (peak / (ref || peak || 1)) * Math.sqrt(sensitivity);
		// a sudden hush: judge what is left on its own, without the memory of how loud it was
		if (share < 0.25 !== hushed) { hushed = share < 0.25; if (hushed) { top.set(wide); low.set(wide); } }
		// how much the sound moves in each broad band. Room noise hardly does
		moves = 0;
		const from = Math.floor(bins * 0.3), step = Math.floor((bins - from) / WIDE);
		for (let b = 0; b < WIDE; b++) {
			let s = 0;
			for (let i = from + b * step; i < from + (b + 1) * step; i++) s += energies[i] ** 2;
			const v = db(Math.sqrt(s));
			wide[b] = wide[b] ? follow(wide[b], v, 22, dt) : v;
			top[b] = Math.max(wide[b], (top[b] || wide[b]) - 3 * dt);
			low[b] = Math.min(wide[b], (low[b] || wide[b]) + 3 * dt);
			moves += clamp((top[b] - low[b] - WANDER[b]) / 3);
		}
		const musical = peak * sensitivity > FAINT && moves > (hushed ? 2 : 0.9);
		// a held chord hardly moves either, so at a musical level it is trusted for a while
		moving = musical ? Math.min(1, moving + dt * 4) : Math.max(0, moving - dt / (hushed ? 0.8 : 14));
		// What loud means here. It goes up only to what has lasted for two seconds, which a knock does not. It comes down
		// slowly, and only while there is a beat, so the room after the last record is not mistaken for quiet music
		if (musical) {
			if (!ref) ref = peak;
			else if (peak > ref) ref = follow(ref, Math.max(ref, Math.min(...lasting)), 2, dt);
			else ref = follow(ref, peak, locked ? 1 / 12 : 1 / 90, dt);
		}
		const goal = ref ? smooth(0.045, 0.16, share) * smooth(0, 0.5, moving) : 0;
		play = follow(play, goal, goal > play ? 25 : 9, dt);
		if (play < 0.004) play = 0;
	}

	// ---- kicks

	/**
	 * Follows the hits in the bass. Once the kick of this record is known, anything clearly weaker is a bass note, a tom
	 * or an effect. The level keeps growing for a few frames after a hit starts, so a real kick gets there a moment later.
	 * Returns the hit at the moment it turns out to be solid.
	 */
	function listen(onset, level, time, beat, locked) {
		if (onset && !(time - hits[0]?.time < 0.11)) hits = [{ time, top: 0, count: 0, gap: 0, before: 0, solid: false, done: false }, ...hits.slice(0, 7)];
		const hit = hits[0];
		if (!hit || hit.done) return null;
		hit.top = Math.max(hit.top, level);
		hit.done = time - hit.time >= 0.1;
		if (!hit.solid && !hushed && (!kick || hit.top > SOLID * kick)) {
			hit.solid = true;
			inTime(hit, beat, locked);
			return hit;
		}
		if (!hit.done) return null;
		if (hit.solid) {
			if (kick && hit.count > 2) kick += (Math.min(hit.top, 1.5 * kick) - kick) * 0.15;
			// single hits in a breakdown show what does not make a drop in this record
			else if (hit.count < 2 && without > 1.6) lone = Math.max(lone, kick ? Math.min(hit.top, 1.1 * kick) : hit.top);
			return null;
		}
		// the whole set may have been turned down: a steady beat is a beat, however soft it is
		inTime(hit, beat, locked);
		if (hit.count < (hushed ? 8 : 16)) return null;
		kick = hit.top;
		if (hushed) ref = Math.max(...recent);
		return hit;
	}
	/** Counts how many hits in a row have led up to this one, each a beat after the last. Notes in between don't matter. */
	function inTime(hit, beat, locked) {
		hit.count = 1;
		for (const h of hits) {
			const gap = hit.time - h.time;
			if (h === hit || h.solid !== hit.solid || gap < 0.32 || gap > 0.68) continue;
			const even = kick || locked ? Math.abs(gap - beat) < 0.2 * beat : h.count < 2 || Math.abs(gap - h.gap) < 0.05;
			if (even && h.count >= hit.count) { hit.count = h.count + 1; hit.gap = gap; hit.before = h.top; }
		}
	}
	function remember(dt, level) {
		calm[calmAt] = Math.max(calm[calmAt], level);
		if ((calmTime += dt) < 0.5) return;
		calmTime = 0;
		calmAt = (calmAt + 1) % calm.length;
		calm[calmAt] = 0;
	}
	/** How much bass makes a hit surely the kick. Before the kick is known, it has to stand far above all the bass so far. */
	function surely(time) {
		if (kick) return SURELY * kick;
		if (time < 8) return Infinity;
		let most = 0;
		for (let i = 2; i < calm.length; i++) most = Math.max(most, calm[(calmAt - i + calm.length) % calm.length]); // not the last second
		return 2 * most;
	}

	// ---- the climb

	/** Adds this moment to the half beat it belongs to. True when a half beat is complete. */
	function measure(dt, bpm, energies, bang) {
		for (let b = 0; b < BANDS; b++) {
			if (bang) power[b] += levels[b] * dt;
			else for (let i = Math.floor(EDGES[b] * bins); i < Math.floor(EDGES[b + 1] * bins); i++) power[b] += energies[i] ** 2 * dt;
		}
		clock += dt;
		part += (dt * bpm) / 60;
		if (part < SLOT) return false;
		part -= SLOT;
		age++;
		slot = (slot + 1) % SLOTS;
		let loud = 0;
		for (let b = 0; b < BANDS; b++) {
			const now = power[b] / clock, level = 10 * Math.log10((now + levels[b]) / 2 + 1e-14); // over a whole beat
			whole[b] = follow(whole[b] || level, level, 0.6, 1);
			tops[b] = Math.max(tops[b] - 0.02, level);
			full[b][slot] = clamp((level - tops[b]) / DEEP + 1);
			loud += (whole[b] * WEIGHT[b]) / TOTAL / DEEP;
			levels[b] = now;
			power[b] = 0;
		}
		clock = 0;
		quiet[LOUDNESS][slot] = loud;
		QUIETEST.forEach((beats, q) => {
			let sum = 0;
			for (let b = 0; b < BANDS; b++) {
				let least = 1;
				for (let i = 0; i < Math.min(beats / SLOT, age); i++) least = Math.min(least, full[b][(slot - i + SLOTS) % SLOTS]);
				sum += (least * WEIGHT[b]) / TOTAL;
			}
			quiet[q][slot] = sum;
		});
		return true;
	}
	const ago = (list, beats) => list[(slot - beats / SLOT + SLOTS) % SLOTS];

	/** How surely the music is climbing: above 1 it is a build-up. One big step is a new sound coming in, and does not count. */
	function climbing(beating) {
		up = 0;
		for (const [q, beats, steps, most, need] of beating ? [OVER] : CLIMBS) {
			if ((beats * steps) / SLOT > age) continue;
			const gain = ago(quiet[q], 0) - ago(quiet[q], beats * steps);
			let climbed = 0, back = 0;
			for (let i = 0; i < steps; i++) {
				const d = ago(quiet[q], i * beats) - ago(quiet[q], (i + 1) * beats);
				if (d > 0.08 * gain) climbed++;
				back = Math.max(back, -d);
			}
			const much = climbed >= most && back < 0.15 * gain ? gain / need : 0;
			if (much > up) { up = much; speed = gain / (beats * steps); }
		}
	}
	/** The beat the drop will most likely land on: the end of a 16 beat phrase, closest to where this climb is heading. */
	function aim(beat) {
		const there = beat + clamp((usual - quiet[1][slot]) / Math.max(speed, 0.002), 4, 64), grid = away || Math.round(beat / 16) * 16;
		let next = Math.round((there - grid) / 16) * 16 + grid;
		while (next < beat + 3) next += 16;
		const over = target < beat - 0.5;
		if (rise && over) phrase++;
		if (!rise || over || Math.abs(there - target) > 12) target = next;
	}

	function step(dt, { time, beat, bpm, rms, lowRaw, energies, onset, sensitivity, locked, bang }) {
		if (bang) lowRaw = 0;
		presence(dt, rms, energies, sensitivity, locked && time - lastKick < 2.5, bang);
		const hit = listen(onset, lowRaw, time, 60 / bpm, locked);
		const out = { play, brk, rise, drop: false, kick: !!hit };
		if (play < 0.05 && !hit) return out; // hold everything where it is: this may be the breath before the drop
		const fresh = measure(dt, bpm, energies, bang);
		const beats = (dt * bpm) / 60;
		const since = () => (lastKick > 0 ? ((time - lastKick) * bpm) / 60 : time > 6 ? 99 : 0); // beats without a kick
		remember(dt, lowRaw);

		// ---- kicks, and their absence
		const last = hits[0], gap = since(), solid = surely(time);
		const gone = brk > 0.45 || gap > 7.5 || (rise > 0.1 && gap > 1.8);
		let back = false;
		if (gone && last && !last.done && last.top > solid) {
			// The kick was away and this could be it. With a build-up behind it, that is the drop, as long as this breakdown has
			// not had single hits as strong as this. Otherwise the next beat has to confirm it
			const bar = (((beat - away) % 8) + 8) % 8, due = bar > 6.6 || bar < 0.4;
			const built = rise > 0 && !failed && last.top > (due ? 1 : 1.25) * lone;
			back = out.drop = built || (last.count > 1 && last.before > solid && Math.abs((last.gap * bpm) / 60 - 1) < 0.15);
		} else if (hit && hit.count > 1) {
			back = hit.count > 3 || !gone || (!kick && locked);
			out.drop = back && (gone ? !!kick : rise > 0.35 && lowRaw > 1.8 * bass);
		}
		if (back) {
			if (!kick && (out.drop || last.count > 3)) kick = last.top;
			if (without > 4.6 || out.drop) age = lone = 0;
			if (last.count > 3) sure = beat;
			lastKick = time;
		}
		bass = Math.max(bass * Math.exp(-dt / 1.5), lowRaw);
		without = since();
		const beating = without < 2.6;
		if (without > 4.6) {
			away ||= Math.max(sure, beat - without - 3) + 1; // the bar the kick left on. Drops land in multiples of 16 beats from here
			brk = Math.min(1, brk + dt / 3.5);
			kick *= Math.exp(-dt / 400);
		} else if (beating) {
			brk = follow(brk, 0, out.drop ? 60 : 3, dt);
			if (brk < 0.05) away = 0;
			if (fresh && !rise && age > 16) usual = follow(usual, quiet[1][slot], 0.1, 1);
		}

		// ---- the riser
		if (fresh) climbing(beating);
		if (!rise) {
			if (fresh) climbs = up > 1 && play > 0.5 ? climbs + 1 : 0;
			if (climbs > 1) {
				aim(beat);
				rise = 0.02;
				best = flat = phrase = 0;
				failed = false;
			}
		} else {
			if (fresh) aim(beat);
			// it comes to nothing when the top end falls away for a bar, or has not grown for eight
			flat = quiet[2][slot] > best + 0.01 ? 0 : flat + beats * (quiet[1][slot] < best - 0.1 ? 8 : 1);
			best = Math.max(best, quiet[2][slot]);
			if (flat > 32) failed = true;
			const left = Math.max(target - beat, 1.5);
			if (failed) rise = Math.max(0, rise - dt * 0.5);
			else rise += Math.max(0, READY[Math.min(phrase, 2)] - rise) * Math.min(1, beats / left);
			if (!rise) climbs = 0;
		}
		if (out.drop) rise = climbs = 0;
		out.brk = brk;
		out.rise = rise;
		return out;
	}
	return { step, reset, startled, get hushed() { return hushed; } };
}
