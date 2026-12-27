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
const SLOT = 0.5; // the climb is measured in half beats, and compared two beats at a time so the rhythm itself cancels out
const SLOTS = 12;
const READY = 0.95; // how far a riser can take the picture by itself. The last step belongs to the drop

export function createStructure(bins) {
	const recent = new Float32Array(HOLD), wide = new Float32Array(WIDE), top = new Float32Array(WIDE), low = new Float32Array(WIDE);
	let at = 0, ref = 0, moving = 0, moves = 0, share = 1, hushed = false, play = 0;
	let brk = 0, rise = 0, lastKick = -9, kickRef = 0, tiltRef = 0, bass = 0;
	// for each half beat: how loud the top end was, how bright the sound, how many hits
	const slots = { high: new Float32Array(SLOTS), bright: new Float32Array(SLOTS), busy: new Float32Array(SLOTS) }, sum = { high: 0, bright: 0, busy: 0, time: 0 };
	let slot = 0, filled = 0, part = 0, up = 0, speed = 0, climbs = 0, flat = 0, failed = false, start = 0, target = 0, away = 0, struckAt = -9, highTop = -200;
	const follow = (now, next, rate, dt) => now + (next - now) * (1 - Math.exp(-dt * rate));

	function reset() {
		recent.fill(0);
		ref = moving = play = brk = rise = kickRef = tiltRef = climbs = filled = part = up = 0;
		failed = false;
		lastKick = -9;
		highTop = -200;
	}

	/** 0 when the music has stopped, 1 when it is playing. A quiet passage sits in between. */
	function presence(dt, rms, energies, sensitivity, locked) {
		recent[at = (at + 1) % HOLD] = rms;
		let peak = 0;
		for (const v of recent) if (v > peak) peak = v;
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
		// what loud means here. It comes down slowly, and only while there is a beat, so the room after the last record
		// is not mistaken for quiet music
		if (musical) ref = peak > ref ? follow(ref, peak, 4, dt) : follow(ref, peak, locked ? 1 / 12 : 1 / 90, dt);
		const goal = ref ? smooth(0.045, 0.16, share) * smooth(0, 0.5, moving) : 0;
		play = follow(play, goal, goal > play ? 25 : 9, dt);
		if (play < 0.004) play = 0;
		return play;
	}

	/** Is this bass hit really the kick? In a breakdown it has to be nearly as strong and as deep as the ones before it. */
	const isKick = (lowRaw, tilt, struck) => !hushed && (brk < 0.05 || (lowRaw > 0.55 * kickRef && tilt > 0.5 * tiltRef && struck > 0.3));

	function climbing(dt, bpm, energies, struck, time) {
		let high = 0, all = 0, bright = 0;
		const from = Math.floor(bins * 0.35), top = Math.floor(bins * 0.6);
		for (let i = from; i < bins; i++) {
			const e = energies[i];
			all += e;
			bright += e * i;
			if (i > top) high += e * e;
		}
		sum.high += high * dt;
		sum.bright += (bright / (all || 1)) * (8.45 / bins) * dt; // in octaves
		if (struck > 0.3 && time - struckAt > 0.055) { struckAt = time; sum.busy++; }
		sum.time += dt;
		part += (dt * bpm) / 60;
		if (part < SLOT) return false;
		part -= SLOT;
		slot = (slot + 1) % SLOTS;
		filled++;
		slots.high[slot] = 10 * Math.log10(sum.high / sum.time + 1e-12);
		slots.bright[slot] = sum.bright / sum.time;
		slots.busy[slot] = sum.busy / sum.time;
		sum.high = sum.bright = sum.busy = sum.time = 0;
		if (filled < SLOTS) { up = 0; return true; }
		const two = (list, back) => { let v = 0; for (let i = 0; i < 4; i++) v += list[(slot - back * 4 - i + SLOTS * 2) % SLOTS] / 4; return v; };
		// something new coming in is one step up; a riser goes up twice in a row
		const slope = (list, unit) => {
			const a = two(list, 0), b = two(list, 1), c = two(list, 2), each = (a - c) / 2;
			return clamp((each > 0 ? Math.min(each, 2.5 * Math.max(Math.min(a - b, b - c), 0)) : each) / unit, -1, 1.6);
		};
		const loud = two(slots.high, 0);
		highTop = Math.max(highTop - 0.03, loud);
		speed = (loud - two(slots.high, 2)) / 4; // decibels a beat
		up = 0.55 * slope(slots.high, 0.8) + 0.55 * slope(slots.bright, 0.08) + 0.4 * slope(slots.busy, 0.8);
		return true;
	}

	function step(dt, { time, beat, bpm, rms, lowRaw, tilt, energies, struck, kicked, sensitivity, locked }) {
		presence(dt, rms, energies, sensitivity, locked && time - lastKick < 2.5);
		const out = { play, brk, rise, drop: false };
		if (play < 0.05 && !kicked) return out; // hold everything where it is: this may be the breath before the drop
		const fresh = climbing(dt, bpm, energies, struck, time);
		const beats = (dt * bpm) / 60;

		// ---- kicks, and their absence
		if (kicked) {
			const gap = ((time - lastKick) * bpm) / 60;
			if (lastKick > 0 && (brk > 0.45 || gap > 7.5 || (rise > 0.35 && (gap > 1.8 || lowRaw > 1.8 * bass || up < -0.5)))) out.drop = true;
			lastKick = time;
			const learn = kickRef ? 0.15 : 1;
			kickRef += (lowRaw - kickRef) * learn;
			tiltRef += (tilt - tiltRef) * learn;
		}
		bass = Math.max(bass * Math.exp(-dt / 1.5), lowRaw);
		const without = lastKick > 0 ? ((time - lastKick) * bpm) / 60 : time > 6 ? 99 : 0; // beats since the last one
		if (without > 4.6) {
			away ||= beat - without + 1; // the bar the kick left on. Drops land in multiples of 16 beats from here
			brk = Math.min(1, brk + dt / 3.5);
			kickRef *= Math.exp(-dt / 90);
		} else if (without < 1.5) {
			brk = follow(brk, 0, out.drop ? 60 : 3, dt);
			if (brk < 0.05) away = 0;
		}

		// ---- the riser
		if (!rise) {
			if (fresh) climbs = up > 0.6 && play > 0.5 ? climbs + 1 : Math.max(0, climbs - 2);
			if (climbs >= (without > 1.8 ? 3 : 9)) {
				start = beat - 5;
				rise = 0.02;
				flat = 0;
				failed = false;
				aim(beat);
			}
		} else {
			flat = up < 0.1 ? flat + beats : Math.max(0, flat - beats * 2);
			// it came to nothing: the kick plays on, or everything has been level for four bars
			if ((without < 1.5 && flat > 4) || flat > 16) failed = true;
			const left = Math.max(target - beat, 1.5);
			if (failed) rise = Math.max(0, rise - dt * 0.5);
			else rise += (READY - rise) * Math.min(1, beats / left) * clamp(0.9 + up * 0.25, 0.6, 1.2);
			if (!rise) climbs = 0;
		}
		if (out.drop) rise = climbs = filled = 0;
		out.brk = brk;
		out.rise = rise;
		return out;
	}

	/** The beat the drop will most likely land on: the end of a 16 beat phrase, whichever is closest to how fast this is climbing. */
	function aim(beat) {
		const reach = start + clamp((highTop + 2 - slots.high[slot]) / Math.max(speed, 0.15), 8, 32);
		const grid = away || Math.round(start / 16) * 16;
		target = Math.max(1, Math.round((reach - grid) / 16)) * 16 + grid;
		while (target < beat + 3) target += 16;
	}
	return { step, reset, isKick };
}
