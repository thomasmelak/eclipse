// @ts-nocheck
// Listens to the room and turns it into numbers the scenes can draw with: loudness per band, kicks, hats, tempo,
// and the shape of the set (breakdowns, risers and drops, from structure.js, turned into motion by story.js). One listener lives in the controls window; the projector window
// reads the same one, so nothing is analysed twice and the picture keeps going if the controls are covered up.
import { createTechno } from '../journey/sound.js';
import { createStructure, FAINT } from './structure.js';
import { createStory, beginning } from './story.js';

export const BINS = 128; // log-spaced spectrum, 40 Hz to 14 kHz
export const ROWS = 128; // how many past spectra we keep
const ENV_RATE = 100; // onset samples per second, for tempo
const ENV_LEN = 800;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

export function createListener() {
	let ctx = null, analyser = null, input = null, stream = null, techno = null;
	let mode = 'off'; // off | mic | demo
	let freq, wave, rate = 48000;
	const spec = new Float32Array(BINS);
	const raw = new Float32Array(BINS);
	const hist = new Float32Array(BINS * ROWS * 2); // each moment as heard, and smoothed
	const power = new Float32Array(BINS);
	const peaks = new Float32Array(BINS), floors = new Float32Array(BINS), before = new Float32Array(BINS);
	const f = {
		...beginning(),
		time: 0, dt: 0, live: false, quiet: true, level: 0, loud: 0, hit: 0, low: 0, mid: 0, high: 0,
		kick: 0, hat: 0, kickId: 0, hatId: 0, beat: 0, bpm: 122, locked: false,
		spec, hist, row: 0, rows: 0, rowFrac: 0
	};
	const structure = createStructure(BINS), story = createStory(f, { bins: BINS, rows: ROWS });
	const auto = { low: 0, mid: 0, high: 0, level: 0 }, base = { low: 0, mid: 0, high: 0, level: 0 };
	let fluxTop = 0, bang = false;
	let last = 0, envClock = 0, envHead = 0, envMax = 0, tempoClock = 0;
	const env = new Float32Array(ENV_LEN);
	let novMean = 0, novDev = 0.01, lowPrev = 0, lastKick = -9, lastHat = -9, highPrev = 0, hatMean = 0;
	let taps = [], tapHold = 0;
	const api = {
		sensitivity: 1,
		/** 'off', 'mic' or 'demo' */
		get mode() { return mode; }
	};

	function connect(context, node) {
		ctx = context;
		rate = ctx.sampleRate;
		// a new input starts with fresh levels, so a quiet one isn't judged against the last loud one
		peaks.fill(0);
		floors.fill(0);
		for (const k in auto) auto[k] = base[k] = 0;
		fluxTop = 0;
		structure.reset();
		analyser = ctx.createAnalyser();
		analyser.fftSize = 2048;
		analyser.smoothingTimeConstant = 0; // the smoothing is done here, per band
		analyser.minDecibels = -110;
		node.connect(analyser);
		freq = new Float32Array(analyser.frequencyBinCount);
		wave = new Float32Array(analyser.fftSize);
	}

	/** Start on a microphone or audio interface. The browser's voice clean-up is off: it eats bass. */
	async function listen(deviceId) {
		const media = await navigator.mediaDevices.getUserMedia({
			audio: {
				...(deviceId ? { deviceId: { exact: deviceId } } : {}),
				echoCancellation: false, noiseSuppression: false, autoGainControl: false
			}
		});
		stop();
		stream = media;
		const context = new (window.AudioContext || window.webkitAudioContext)();
		input = context.createMediaStreamSource(stream);
		connect(context, input);
		await context.resume();
		mode = 'mic';
		const track = stream.getAudioTracks()[0];
		track.addEventListener('ended', () => {
			if (stream !== media) return;
			stop();
			api.onlost?.();
		});
		return track.getSettings().deviceId;
	}
	/** The site's own loop with a breakdown, a riser and a drop, for trying the scenes without a sound system. */
	function demo() {
		stop();
		techno = createTechno({ story: true });
		connect(techno.context, techno.output);
		techno.setLevel(1);
		techno.start();
		mode = 'demo';
	}
	function stop() {
		stream?.getTracks().forEach((t) => t.stop());
		techno?.stop();
		const old = ctx;
		if (old) setTimeout(() => old.close(), mode === 'demo' ? 700 : 0); // let the loop fade out first
		stream = input = techno = analyser = ctx = null;
		mode = 'off';
	}

	const hz = (v) => (v * 2048) / rate;
	function energy(a, b) {
		let s = 0;
		const i0 = Math.max(1, Math.floor(hz(a))), i1 = Math.min(freq.length - 1, Math.ceil(hz(b)));
		for (let i = i0; i <= i1; i++) s += 10 ** (freq[i] / 10);
		return Math.sqrt(s);
	}
	// Each band is measured between its own recent quietest and loudest moments. A quiet laptop mic and a loud booth
	// feed both fill the range, and a heavily limited record, which hardly changes in volume, still moves.
	const between = (v, floor, top) => 0.2 * (v / top) + 0.8 * Math.max(0, (v - floor) / Math.max(top - floor, 0.3 * top));
	/** The loudest moment lately. It gives way slowly and grows gently, so a knock on the table does not make the music look small. */
	function loudest(top, v, seconds, least, dt) {
		const fading = top * Math.exp(-dt / (structure.hushed ? 2 : seconds));
		if (bang) return Math.max(fading, least);
		return Math.max(fading, top ? Math.min(v, top * Math.exp(5 * dt)) : v, least);
	}
	const sink = (floor, v, dt) => (v < floor || !floor ? v : floor + (v - floor) * (1 - Math.exp(-dt / 5)));
	function normal(key, v, dt) {
		auto[key] = loudest(auto[key], v, 9, 0.0008, dt);
		base[key] = sink(base[key], v, dt);
		return clamp(between(v, base[key], auto[key]) * api.sensitivity);
	}
	const follow = (now, next, up, down, dt) => now + (next - now) * (1 - Math.exp(-dt * (next > now ? up : down)));

	function findTempo() {
		// autocorrelation of the onsets, checked at one, two and four beats so the period comes out precise
		let mean = 0;
		for (const v of env) mean += v;
		mean /= ENV_LEN;
		const at = (i) => env[(envHead + i) % ENV_LEN] - mean;
		const corr = (lag) => {
			let s = 0;
			for (let i = lag; i < ENV_LEN; i++) s += at(i) * at(i - lag);
			return s / (ENV_LEN - lag);
		};
		const zero = corr(0);
		if (zero < 1e-6) return;
		let best = 0, bestLag = 0;
		for (let four = 134; four <= 260; four++) { // 180 down to 92 beats a minute
			const lag = four / 4;
			const bias = Math.exp(-0.5 * (Math.log2(6000 / lag / 124) / 0.45) ** 2); // this music lives around 124
			const s = (corr(Math.round(lag)) + corr(Math.round(lag * 2)) + corr(four)) * bias;
			if (s > best) { best = s; bestLag = lag; }
		}
		const sure = best / (3 * zero);
		f.locked = sure > 0.14;
		if (f.locked && f.time > tapHold) {
			const bpm = 6000 / bestLag;
			f.bpm += (bpm - f.bpm) * (Math.abs(bpm - f.bpm) > 4 ? 0.5 : 0.15);
		}
	}

	/** Advance to now. Both windows call this every frame; the second call in the same moment changes nothing. */
	function read() {
		const now = performance.now() / 1000;
		if (last && now - last < 0.004) return f;
		const dt = last ? Math.min(0.1, now - last) : 1 / 60;
		last = now;
		return step(dt);
	}
	function step(dt) {
		f.dt = dt;
		f.time += dt;
		f.live = mode !== 'off';
		let low = 0, mid = 0, high = 0, level = 0, lowRaw = 0, highRaw = 0, struck = 0, rms = 0;
		power.fill(0);
		bang = false;
		if (analyser) {
			analyser.getFloatFrequencyData(freq);
			analyser.getFloatTimeDomainData(wave);
			let sum = 0;
			for (let i = 0; i < wave.length; i++) sum += wave[i] * wave[i];
			rms = Math.sqrt(sum / wave.length);
			f.quiet = !(rms * api.sensitivity > FAINT);
			bang = structure.startled(dt, rms);
			if (Number.isFinite(freq[4])) {
				lowRaw = energy(35, 130);
				highRaw = energy(5500, 13000);
				low = normal('low', lowRaw, dt);
				mid = normal('mid', energy(250, 2500), dt);
				high = normal('high', highRaw, dt);
				level = normal('level', rms, dt);
				let flux = 0;
				for (let i = 0; i < BINS; i++) {
					const a = 40 * 350 ** (i / BINS), b = 40 * 350 ** ((i + 1) / BINS);
					const v = (power[i] = energy(a, b));
					peaks[i] = loudest(peaks[i], v, 10, 0.0004, dt);
					// neighbours share a ceiling, so one loud note does not flatten everything around it
					const top = Math.max(peaks[i], 0.5 * peaks[Math.max(0, i - 6)], 0.5 * peaks[Math.min(BINS - 1, i + 6)]);
					floors[i] = sink(floors[i], v, dt);
					raw[i] = clamp(between(v, Math.min(floors[i], top * 0.8), top) * api.sensitivity) ** 1.2;
					flux += Math.max(0, raw[i] - before[i] - 0.06);
					before[i] = follow(before[i], raw[i], 45, 45, dt);
				}
				// anything struck, plucked or sung makes the spectrum jump. Measured against the biggest jumps lately
				fluxTop = loudest(fluxTop, flux, 5, 3, dt);
				struck = clamp((flux / fluxTop) * 1.15) ** 0.8;
			} else raw.fill(0);
		} else {
			f.quiet = true;
			raw.fill(0);
		}
		// hits: a sudden rise in the bass, well above how much the bass has been moving lately. Which ones are kicks is up to structure.js
		const lowDb = Math.log(lowRaw + 1e-4);
		const nov = f.quiet ? 0 : clamp(lowDb - lowPrev);
		lowPrev = follow(lowPrev, lowDb, 60, 60, dt);
		const since = f.time - lastKick;
		const onset = !bang && nov > novMean + 1.5 * novDev + 0.18 && low > 0.4;
		novMean = follow(novMean, nov, 1.5, 1.5, dt);
		novDev = follow(novDev, Math.abs(nov - novMean), 1.5, 1.5, dt);
		const heard = structure.step(dt, { time: f.time, beat: f.beat, bpm: f.bpm, rms, lowRaw, energies: power, onset, sensitivity: api.sensitivity, locked: f.locked, bang });
		const kicked = heard.kick && since > 0.24;
		const on = (f.play = heard.play); // everything below is silent when the music is, whatever the room is doing
		f.brk = heard.brk;
		f.rise = heard.rise;
		if (heard.drop) story.drop();
		if (kicked) {
			lastKick = f.time;
			f.kickId++;
			f.kick = 1;
			// pull the beat clock onto the kick, gently when it is close
			const off = f.beat - Math.round(f.beat);
			f.beat -= off * (Math.abs(off) > 0.3 ? 0.6 : 0.22);
		}
		f.kick *= Math.exp(-dt * 6.5);
		for (let i = 0; i < BINS; i++) spec[i] = follow(spec[i], raw[i] * on, 30, 7, dt);
		f.low = follow(f.low, low * on, 45, 9, dt);
		f.mid = follow(f.mid, mid * on, 25, 6, dt);
		f.high = follow(f.high, high * on, 45, 12, dt);
		f.level = follow(f.level, level * on, 8, 2, dt);
		f.loud = follow(f.loud, level * on, 28, 7, dt);
		// what the picture moves to: the kick when there is one, and every other sound in between
		f.hit = Math.max(f.hit * Math.exp(-dt * 8), struck * 0.85 * on, f.kick * (0.4 + 0.6 * f.low));

		const hat = f.quiet ? 0 : Math.max(0, high - highPrev);
		highPrev = follow(highPrev, high, 40, 40, dt);
		if (hat > hatMean * 2.2 + 0.1 && f.time - lastHat > 0.09 && on > 0.3) { lastHat = f.time; f.hatId++; f.hat = 1; }
		hatMean = follow(hatMean, hat, 2, 2, dt);
		f.hat *= Math.exp(-dt * 14);

		// tempo and the beat clock
		envMax = Math.max(envMax, nov);
		envClock += dt;
		if (envClock > 1 / ENV_RATE) {
			for (; envClock > 1 / ENV_RATE; envClock -= 1 / ENV_RATE) {
				env[envHead] = Math.min(envMax, 2);
				envHead = (envHead + 1) % ENV_LEN;
			}
			envMax = 0;
		}
		tempoClock += dt;
		if (tempoClock > 0.5) { tempoClock = 0; if (on > 0.3 && since < 2) findTempo(); }
		f.beat += (dt * Math.max(on, f.drop) * f.bpm) / 60;
		story.step(dt);
		return f;
	}

	/** Tap along to set the tempo by hand. It holds for a minute, then listening takes over again. */
	function tap() {
		const now = performance.now() / 1000;
		if (taps.length && now - taps[taps.length - 1] > 1.5) taps = [];
		taps.push(now);
		if (taps.length > 9) taps.shift();
		f.beat = Math.round(f.beat);
		if (taps.length < 4) return;
		f.bpm = clamp((60 * (taps.length - 1)) / (now - taps[0]), 70, 190);
		tapHold = f.time + 60;
	}

	return Object.assign(api, {
		listen, demo, stop, read, step, tap,
		/** The drop button: it blazes from the moment it is pressed until it is let go. */
		press() { if (!f.held) { f.held = true; story.drop(); f.kick = 1; f.kickId++; } },
		release() { f.held = false; },
		structure,
		frame: f
	});
}
