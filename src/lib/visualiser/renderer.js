// @ts-nocheck
// Draws one frame of the visualiser to a canvas. The preview and the projector each have their own renderer,
// fed by the same listener and the same settings, so they always agree.
import { createGl, QUAD } from './gl.js';
import { COMMON } from './common.glsl.js';
import { SCENES } from './scenes.js';
import { PALETTES } from './palettes.js';
import { drawWord } from './word.js';
import { fontOf, addFace, addSheet } from './fonts.js';
import { BINS, ROWS } from './listener.js';

const HEAD = `#version 300 es
precision highp float;
in vec2 vUv; out vec4 o;
`;
// one eclipse crosses the screen: its shadow opens and the next scene is inside
const CROSS = COMMON + `
uniform sampler2D uA, uB; uniform float uK;
void main(){
	vec2 p = (vUv - .5) * vec2(uRes.x / uRes.y, 1.);
	float far = length(vec2(uRes.x / uRes.y, 1.)) * .5;
	float outer = far * 1.5 * smoothstep(0., .82, uK), inner = far * 1.12 * smoothstep(.22, 1., uK);
	float d = length(p), px = 1.5 / uRes.y;
	vec3 a = texture(uA, vUv).rgb, b = texture(uB, vUv).rgb;
	vec2 dir = p / max(d, 1e-4);
	float x = max(d - outer, 0.);
	float ray = .4 + .9 * fbm(vec3(dir * 5., uK * 1.5));
	a = a * smoothstep(0., .25, x + .02) + mix(uLine, uGlow, smoothstep(0., .06, x)) * exp(-x * 11. / ray) * smoothstep(0., .08, uK) * (1. - smoothstep(.7, .85, uK));
	float in_ = smoothstep(inner + px, inner - px, d) * step(.001, inner);
	vec3 c = mix(vec3(0.), a, smoothstep(outer - px, outer + px, d));
	c = mix(c, b * mix(.3, 1., smoothstep(0., .2, inner - d + max(uK - .8, 0.) * 5.)), in_);
	c += uLine * exp(-abs(d - inner) * 90.) * .8 * step(.001, inner) * (1. - uK);
	o = vec4(c, 1.);
}`;
// alpha says where light may linger, now and a moment ago
const TRAILS = HEAD + `uniform sampler2D uNew, uOld; uniform float uKeep, uGrow;
void main(){ vec4 n = texture(uNew, vUv), p = texture(uOld, (vUv - .5) * uGrow + .5); float hold = min(n.a, 1.); o = vec4(max(n.rgb, p.rgb * uKeep * p.a * hold), hold); }`;
const DOWN = HEAD + `uniform sampler2D uT; uniform vec2 uPx; uniform float uFirst;
void main(){ vec2 h = uPx * .5;
	vec3 c = texture(uT, vUv).rgb * 4. + texture(uT, vUv - h).rgb + texture(uT, vUv + h).rgb + texture(uT, vUv + vec2(h.x, -h.y)).rgb + texture(uT, vUv - vec2(h.x, -h.y)).rgb;
	c /= 8.; if (uFirst > .5) { float l = max(c.r, max(c.g, c.b)); c = min(c * smoothstep(.55, 1.8, l), vec3(5.)); } o = vec4(c, 1.); }`;
const UP = HEAD + `uniform sampler2D uT, uAdd; uniform vec2 uPx;
void main(){ vec2 h = uPx * .5; vec3 c = texture(uT, vUv + vec2(-h.x * 2., 0.)).rgb + texture(uT, vUv + vec2(h.x * 2., 0.)).rgb + texture(uT, vUv + vec2(0., h.y * 2.)).rgb + texture(uT, vUv - vec2(0., h.y * 2.)).rgb;
	c += 2. * (texture(uT, vUv + h).rgb + texture(uT, vUv - h).rgb + texture(uT, vUv + vec2(h.x, -h.y)).rgb + texture(uT, vUv - vec2(h.x, -h.y)).rgb);
	o = vec4(texture(uAdd, vUv).rgb + c / 12. * .72, 1.); }`;
// The last pass is drawn with every pixel the screen has, however many the scene was drawn with.
const FINAL = HEAD + `uniform sampler2D uT, uBloom; uniform vec2 uSize; uniform float uGlowAmt, uGrain, uDim, uDropF, uWall, uPush;
float h(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
// scales the scene up along smooth curves instead of straight lines, and keeps the result within its neighbours so no edge gets a halo
vec3 sharp(vec2 uv){
	vec2 p = uv * uSize, c = floor(p - .5) + .5, f = p - c;
	vec2 w0 = f * (-.5 + f * (1. - .5 * f)), w1 = 1. + f * f * (-2.5 + 1.5 * f), w2 = f * (.5 + f * (2. - 1.5 * f)), w3 = f * f * (-.5 + .5 * f);
	vec2 w12 = w1 + w2, a = (c - 1.) / uSize, b = (c + w2 / w12) / uSize, d = (c + 2.) / uSize;
	vec3 s = texture(uT, vec2(b.x, a.y)).rgb * w12.x * w0.y + texture(uT, vec2(a.x, b.y)).rgb * w0.x * w12.y + texture(uT, b).rgb * w12.x * w12.y
		+ texture(uT, vec2(d.x, b.y)).rgb * w3.x * w12.y + texture(uT, vec2(b.x, d.y)).rgb * w12.x * w3.y;
	s /= w12.x * w0.y + w0.x * w12.y + w12.x * w12.y + w3.x * w12.y + w12.x * w3.y;
	ivec2 i = ivec2(c - .5), top = ivec2(uSize) - 1;
	vec3 t0 = texelFetch(uT, clamp(i, ivec2(0), top), 0).rgb, t1 = texelFetch(uT, clamp(i + ivec2(1, 0), ivec2(0), top), 0).rgb, t2 = texelFetch(uT, clamp(i + ivec2(0, 1), ivec2(0), top), 0).rgb, t3 = texelFetch(uT, clamp(i + 1, ivec2(0), top), 0).rgb;
	return clamp(s, min(min(t0, t1), min(t2, t3)), max(max(t0, t1), max(t2, t3)));
}
void main(){
	vec2 at = (vUv - .5) * (1. - uPush) + .5; // the whole picture leans in on each sound
	vec3 c = sharp(at) + texture(uBloom, at).rgb * uGlowAmt * (1. + uDropF);
	vec2 e = (vUv - .5); c *= 1. - dot(e, e) * .55;
	// highlights roll off to warm white instead of clipping
	c = max(c - .0015, 0.) * 1.15; c = c * (1. + c * .12) / (1. + c * .6);
	c = pow(c, vec3(1. / 2.2));
	c *= 1. - .86 * uWall; // steps back behind a full screen of sponsors
	float n = h(gl_FragCoord.xy + fract(uGrain) * 917.) + h(gl_FragCoord.yx + fract(uGrain * 1.7) * 613.) - 1.;
	c += n * (.012 + 1. / 255.);
	o = vec4(c * uDim, 1.);
}`;

/** settings is a plain object shaped like DEFAULTS, below. */
export function createRenderer(canvas, { small = false } = {}) {
	const G = createGl(canvas);
	const { gl } = G;
	G.small = small;
	G.vao = gl.getParameter(gl.VERTEX_ARRAY_BINDING);
	const specTex = G.texture(BINS, 1, gl.R16F, gl.RED, gl.FLOAT, new Float32Array(BINS));
	const histTex = G.texture(BINS, ROWS, gl.RG16F, gl.RG, gl.FLOAT, new Float32Array(BINS * ROWS * 2), { wrapT: gl.REPEAT });
	const cross = G.program(QUAD, CROSS), trails = G.program(QUAD, TRAILS), down = G.program(QUAD, DOWN), up = G.program(QUAD, UP), final = G.program(QUAD, FINAL);

	let first = drawWord('');
	G.word = first;
	let wordTex = G.picture(first.canvas), wordKey = '', wordMix = 0, asked = '', ready = '';
	/** Fetch the typeface (and the right alphabet of it) before the name is drawn with it. */
	function fetchFont(key, font, text) {
		asked = key;
		const done = () => { if (asked === key) ready = key; };
		const doc = canvas.ownerDocument;
		Promise.race([Promise.all([addFace(font, doc), addSheet(doc)]).then(() => doc.fonts.load(font.at(100), text)), new Promise((r) => setTimeout(r, 2500))]).then(done, done);
	}
	let wallMix = 0;

	const usable = SCENES.filter((s) => !s.needs || G[s.needs]);
	const made = {};
	const known = (id) => usable.find((s) => s.id === id) ?? usable[0];
	/** The scene, made on the spot if it has to be. */
	function scene(id) {
		if (made[id]) return made[id];
		const s = known(id), work = s.paint?.(G);
		let piece = work?.next();
		while (piece && !piece.done) piece = work.next();
		return (made[id] = s.make(G, piece?.value));
	}
	/** Make a scene ready to draw while the page carries on. */
	async function prepare(id) {
		const s = known(id), work = !made[id] && s.paint?.(G);
		if (work) {
			let piece = work.next(), since = performance.now();
			while (!piece.done) {
				if (performance.now() - since > 8) {
					await new Promise((r) => setTimeout(r));
					since = performance.now();
				}
				piece = work.next();
			}
			made[id] ??= s.make(G, piece.value);
		} else scene(id);
		await G.built();
	}

	let rested = Infinity, due = true, seen = '', settled = true;
	const LOOKS = ['scene', 'palette', 'intensity', 'motion', 'glow', 'trails', 'word', 'font', 'wordHide', 'logoHide', 'logoMode', 'blackout'];
	const SOUNDS = ['brk', 'rise', 'open', 'flow', 'tide', 'level', 'loud', 'hit', 'low', 'mid', 'high', 'kick', 'beat', 'rows', 'rowFrac'];
	/** With no music nothing moves, so there is nothing new to draw once the last changes have settled in. */
	function resting(f, set, dt) {
		if (f.play || f.drop || made[set.scene]?.busy) { rested = 0; return false; }
		const same = `${LOOKS.map((k) => set[k])} ${set.logos.length} ${SOUNDS.map((k) => f[k].toFixed(3))} ${f.spec.reduce((a, b) => a + b, Math.min(f.wave, 9)).toFixed(2)} ${f.strings.reduce((a, b, i) => (i % 2 ? a : a + b), 0).toFixed(2)} ${asked === ready}`;
		rested = settled && (same === seen || !seen) ? rested + dt : 0;
		seen = same;
		if (due) return (due = false); // the first picture, or the first at a new size, is complete as it is
		// then the trails still have to fade, and the sparks to fly home
		return rested > Math.log(0.003) / (60 * Math.log(keep(set.trails))) + (known(set.scene).needs ? 3 : 0.5);
	}
	const keep = (trails) => (trails > 0.01 ? 0.55 + 0.42 * trails : 0.01); // how much light is left behind after a sixtieth of a second

	let W = 0, H = 0, fullW = 0, fullH = 0, sceneA, sceneB, mixT, keepA, keepB, ups = [], downs = [];
	/** w by h is the screen; scale is how much of that the scenes are drawn at. Logos, text and grain always get all of it. */
	function size(w, h, scale = 1) {
		if (fullW !== w || fullH !== h) { fullW = canvas.width = w; fullH = canvas.height = h; }
		w = Math.max(2, Math.round(w * scale));
		h = Math.max(2, Math.round(h * scale));
		due = true;
		if (w === W && h === H) return;
		W = w;
		H = h;
		for (const t of [sceneA, sceneB, mixT, keepA, keepB, ...ups, ...downs]) t?.free();
		sceneA = G.target(w, h, 'color', { depth: true });
		sceneB = G.target(w, h, 'color', { depth: true });
		mixT = G.target(w, h);
		keepA = G.target(w, h);
		keepB = G.target(w, h);
		ups = [];
		downs = [];
		for (let i = 1, a = w, b = h; i <= 6; i++) {
			a = Math.max(2, a >> 1);
			b = Math.max(2, b >> 1);
			downs.push(G.target(a, b));
			ups.push(G.target(a, b));
		}
	}

	let apart = 0, broken = 0;
	/** In a breakdown the name comes apart with the scene, a riser starts to gather it and the drop puts it back. If no drop has come after a while it drifts back, so a long quiet stretch still has a name on it. */
	function takeApart({ brk, rise }, dt) {
		broken = brk > 0.4 ? broken + dt : 0;
		const goal = (broken > 14 ? 0.12 : brk * brk * (3 - 2 * brk)) * (1 - 0.7 * rise);
		apart += (goal - apart) * (1 - Math.exp(-dt * (broken > 14 ? 0.6 : 5)));
		return apart < 0.002 ? 0 : apart;
	}

	let now = null, before = null, k = 1, colors = null, dim = 1;
	const tuned = {};
	/** Returns false if there was nothing new to draw. */
	function render(f, set, dt) {
		if (!W || resting(f, set, dt)) return false;
		gl.bindVertexArray(G.vao);
		// sound
		gl.bindTexture(gl.TEXTURE_2D, specTex);
		gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, BINS, 1, gl.RED, gl.FLOAT, f.spec);
		gl.bindTexture(gl.TEXTURE_2D, histTex);
		gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, BINS, ROWS, gl.RG, gl.FLOAT, f.hist);
		const wall = set.logoMode === 'wall' && set.logos.length > 0 && !set.logoHide; // sponsors fill the screen, and the picture steps back
		wallMix += ((wall ? 1 : 0) - wallMix) * (1 - Math.exp(-dt * 5));
		// the name fades out, changes, and fades back in
		const want = !set.wordHide && !wall ? set.word.trim() : '', key = want && `${set.font}/${want}`;
		if (key !== wordKey) {
			if (key && key !== asked) fetchFont(key, fontOf(set.font, set.fonts), want);
			wordMix = Math.max(0, wordMix - dt * 2.4);
			if (wordMix === 0 && (!key || ready === key)) {
				wordKey = key;
				if (want) {
					G.word = drawWord(want, fontOf(set.font, set.fonts));
					G.picture(G.word.canvas, wordTex);
				}
			}
		} else wordMix = Math.min(want ? 1 : 0, wordMix + dt * 1.3);
		// colours drift from one mood to the next
		const goal = (PALETTES.find((p) => p.id === set.palette) ?? PALETTES[0]).colors;
		colors ??= goal.map((c) => c.slice());
		const ease = 1 - Math.exp(-dt * 3.5);
		goal.forEach((c, i) => c.forEach((v, j) => (colors[i][j] += (v - colors[i][j]) * ease)));

		if (set.scene !== now) {
			before = now;
			now = set.scene;
			k = before === null ? 1 : 0;
		}
		k = Math.min(1, k + dt / 1.7);

		const amp = set.intensity;
		// on a tall phone the scenes step back until the eclipse fits across
		const zoom = Math.min(2, Math.max(1, (0.85 * H) / W)), asp = (W / H) * zoom;
		const u = Object.assign(tuned, {
			uRes: [W, H], uZoom: zoom, uPy: H / zoom, uFlow: (f.flow * set.motion) % 3600, uTide: (f.tide * set.motion) % 3600, uPlay: f.play, uRise: f.rise, uOpen: f.open, uWave: f.wave, uLow: Math.min(1.3, f.low * amp), uMid: Math.min(1.3, f.mid * amp),
			uHigh: Math.min(1.3, f.high * amp), uLevel: f.level * Math.min(1.2, amp), uLoud: Math.min(1.3, f.loud * amp), uHit: Math.min(1.4, f.hit * amp), uReact: amp, uBeat: f.beat % 4096,
			uDrop: f.drop * f.drop, uBreak: f.brk * f.brk * (3 - 2 * f.brk), uDeep: colors[0], uLine: colors[1], uGlow: colors[2], uHot: colors[3],
			uSpec: specTex, uHist: histTex, uHead: (f.row + 0.5 + f.rowFrac - 1) / ROWS, uWord: wordTex,
			uApart: takeApart(f, dt * Math.max(f.play, f.drop)), uWordWide: G.word.width * 4, uWordBase: G.word.base, uTrails: set.trails, uWordOn: wordMix * wordMix * (3 - 2 * wordMix), uWordSize: Math.min(0.33, (asp * 0.9) / (4 * Math.max(G.word.width, 0.1)))
		});
		scene(now).draw(u, sceneA, f, dt);
		let out = sceneA;
		if (k < 1 && before) {
			scene(before).draw(u, sceneB, f, dt);
			mixT.bind();
			cross.use(u, { uA: sceneB.tex, uB: sceneA.tex, uK: k });
			G.quad();
			out = mixT;
		}
		// light left behind
		keepB.bind();
		
		trails.use({ uNew: out.tex, uOld: keepA.tex, uKeep: set.trails > 0.01 ? keep(set.trails) ** (dt * 60) : 0, uGrow: 1 - 0.10 * set.trails * dt * (0.2 + f.loud + 2 * f.hit) * Math.max(f.play, f.drop) });
		G.quad();
		[keepA, keepB] = [keepB, keepA];
		let src = keepA;
		downs.forEach((t, i) => {
			t.bind();
			down.use({ uT: src.tex, uPx: [1 / src.w, 1 / src.h], uFirst: i ? 0 : 1 });
			G.quad();
			src = t;
		});
		for (let i = downs.length - 2; i >= 0; i--) {
			ups[i].bind();
			up.use({ uT: src.tex, uAdd: downs[i].tex, uPx: [1 / src.w, 1 / src.h] });
			G.quad();
			src = ups[i];
		}
		dim += ((set.blackout ? 0 : 1) - dim) * (1 - Math.exp(-dt * 7));
		const near = (a, b) => Math.abs(a - b) < 0.003;
		settled = k === 1 && key === wordKey && wordMix === (want ? 1 : 0) && near(dim, set.blackout ? 0 : 1) && near(wallMix, wall ? 1 : 0) && goal.every((c, i) => c.every((v, j) => near(colors[i][j], v)));
		gl.bindFramebuffer(gl.FRAMEBUFFER, null);
		gl.viewport(0, 0, fullW, fullH);
		const light = dim < 0.004 ? 0 : dim, lean = known(now).steady ? 1 - k : before && known(before).steady ? k : 1; // a steady scene moves its own camera
		final.use({ uSize: [W, H], uWall: wallMix, uT: keepA.tex, uBloom: src.tex, uPush: lean * (0.028 * u.uHit + 0.016 * u.uLow + 0.05 * f.rise * f.rise), uGlowAmt: (0.27 + 0.12 * u.uLoud + 0.14 * u.uHit) * set.glow, uGrain: f.flow % 10, uDim: light, uDropF: lean * f.drop * 0.6 });
		G.quad();
		return true;
	}
	return {
		size, render, scene, prepare, gl, slow: G.slow, scenes: usable,
		/** Prepare every scene now, one at a time, so the first visit to each never stutters mid-set. */
		async warm() {
			for (const s of usable) {
				await new Promise((r) => setTimeout(r, 120));
				if (gl.isContextLost()) return;
				await prepare(s.id);
			}
		},
		dispose() { gl.getExtension('WEBGL_lose_context')?.loseContext(); }
	};
}

export const DEFAULTS = { scene: 'totality', palette: 'gold', intensity: 1, motion: 1, glow: 1, trails: 0.25, word: '', font: 'wide', fonts: [], wordHide: false, logos: [], logoMode: 'strip', logoHide: false, logoInk: 'original', logoSize: 1, logoPlace: {}, texts: [], blackout: false, auto: 32 };
