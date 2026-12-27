// @ts-nocheck
// Draws one frame of the visualiser to a canvas. The preview and the projector each have their own renderer,
// fed by the same listener and the same settings, so they always agree.
import { createGl, QUAD } from './gl.js';
import { COMMON } from './common.glsl.js';
import { SCENES } from './scenes.js';
import { PALETTES } from './palettes.js';
import { drawWord } from './word.js';
import { drawLogo, layoutLogos } from './logos.js';
import { fontOf, addFace } from './fonts.js';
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
	float ray = .4 + .9 * fbm(vec3(dir * 5., uTime * .5));
	a = a * smoothstep(0., .25, x + .02) + mix(uLine, uGlow, smoothstep(0., .06, x)) * exp(-x * 11. / ray) * smoothstep(0., .08, uK) * (1. - smoothstep(.7, .85, uK));
	float in_ = smoothstep(inner + px, inner - px, d) * step(.001, inner);
	vec3 c = mix(vec3(0.), a, smoothstep(outer - px, outer + px, d));
	c = mix(c, b * mix(.3, 1., smoothstep(0., .2, inner - d + max(uK - .8, 0.) * 5.)), in_);
	c += uLine * exp(-abs(d - inner) * 90.) * .8 * step(.001, inner) * (1. - uK);
	o = vec4(c, 1.);
}`;
const TRAILS = HEAD + `uniform sampler2D uNew, uOld; uniform float uKeep, uGrow;
void main(){ vec3 n = texture(uNew, vUv).rgb; vec3 p = texture(uOld, (vUv - .5) * uGrow + .5).rgb; o = vec4(max(n, p * uKeep), 1.); }`;
const DOWN = HEAD + `uniform sampler2D uT; uniform vec2 uPx; uniform float uFirst;
void main(){ vec2 h = uPx * .5;
	vec3 c = texture(uT, vUv).rgb * 4. + texture(uT, vUv - h).rgb + texture(uT, vUv + h).rgb + texture(uT, vUv + vec2(h.x, -h.y)).rgb + texture(uT, vUv - vec2(h.x, -h.y)).rgb;
	c /= 8.; if (uFirst > .5) { float l = max(c.r, max(c.g, c.b)); c = min(c * smoothstep(.55, 1.8, l), vec3(5.)); } o = vec4(c, 1.); }`;
const UP = HEAD + `uniform sampler2D uT, uAdd; uniform vec2 uPx;
void main(){ vec2 h = uPx * .5; vec3 c = texture(uT, vUv + vec2(-h.x * 2., 0.)).rgb + texture(uT, vUv + vec2(h.x * 2., 0.)).rgb + texture(uT, vUv + vec2(0., h.y * 2.)).rgb + texture(uT, vUv - vec2(0., h.y * 2.)).rgb;
	c += 2. * (texture(uT, vUv + h).rgb + texture(uT, vUv - h).rgb + texture(uT, vUv + vec2(h.x, -h.y)).rgb + texture(uT, vUv - vec2(h.x, -h.y)).rgb);
	o = vec4(texture(uAdd, vUv).rgb + c / 12. * .72, 1.); }`;
const FINAL = HEAD + `uniform sampler2D uT, uBloom; uniform float uGlowAmt, uGrain, uDim, uDropF, uWall, uPush;
float h(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
void main(){
	vec2 at = (vUv - .5) * (1. - uPush) + .5; // the whole picture leans in on each sound
	vec3 c = texture(uT, at).rgb + texture(uBloom, at).rgb * uGlowAmt * (1. + uDropF);
	vec2 e = (vUv - .5); c *= 1. - dot(e, e) * .55;
	// highlights roll off to warm white instead of clipping
	c = max(c - .0015, 0.) * 1.15; c = c * (1. + c * .12) / (1. + c * .6);
	c = pow(c, vec3(1. / 2.2));
	c *= 1. - .86 * uWall; // steps back behind a full screen of sponsors
	float n = h(gl_FragCoord.xy + fract(uGrain) * 917.) + h(gl_FragCoord.yx + fract(uGrain * 1.7) * 613.) - 1.;
	c += n * (.012 + 1. / 255.);
	o = vec4(c * uDim, 1.);
}`;
// logos go on last and hold still, so they stay readable
const CARD_V = `#version 300 es
uniform vec4 uBox; out vec2 vUv;
void main(){ vUv = vec2(gl_VertexID & 1, gl_VertexID >> 1); gl_Position = vec4(uBox.xy + (vUv * 2. - 1.) * uBox.zw, 0., 1.); }`;
const LOGO = HEAD + `uniform sampler2D uT; uniform vec3 uInk; uniform float uOn;
void main(){ vec4 l = texture(uT, vUv) * uOn; o = vec4(l.rgb * uInk, l.a); }`;
const SHADE = HEAD + `uniform vec2 uHalf; uniform float uSoft, uOn;
void main(){ vec2 p = abs(vUv - .5) * 2. * (uHalf + uSoft); float d = length(max(p - uHalf, 0.)) / uSoft; o = vec4(0., 0., 0., uOn * pow(max(1. - d, 0.), 2.2)); }`;

/** settings is a plain object shaped like DEFAULTS, below. */
export function createRenderer(canvas, { small = false } = {}) {
	const G = createGl(canvas);
	const { gl } = G;
	G.small = small;
	G.vao = gl.getParameter(gl.VERTEX_ARRAY_BINDING);
	const specTex = G.texture(BINS, 1, gl.R16F, gl.RED, gl.FLOAT, new Float32Array(BINS));
	const histTex = G.texture(BINS, ROWS, gl.R16F, gl.RED, gl.FLOAT, new Float32Array(BINS * ROWS), { wrapT: gl.REPEAT });
	const cross = G.program(QUAD, CROSS), trails = G.program(QUAD, TRAILS), down = G.program(QUAD, DOWN), up = G.program(QUAD, UP), final = G.program(QUAD, FINAL), logo = G.program(CARD_V, LOGO), shade = G.program(CARD_V, SHADE);

	let first = drawWord('');
	G.word = first;
	let wordTex = G.picture(first.canvas), wordKey = '', wordMix = 0, asked = '', ready = '';
	/** Fetch the typeface (and the right alphabet of it) before the name is drawn with it. */
	function fetchFont(key, font, text) {
		asked = key;
		const done = () => { if (asked === key) ready = key; };
		Promise.race([addFace(font, canvas.ownerDocument).then(() => canvas.ownerDocument.fonts.load(font.at(100), text)), new Promise((r) => setTimeout(r, 2500))]).then(done, done);
	}
	const sprites = new Map(); // one per logo and colouring: { tex, box, on }
	let wallMix = 0, making = false;
	/** Each logo is drawn on its own, so it can glide to a new place, and fade when it is added, hidden or recoloured. */
	function updateLogos(set, dt) {
		const boxes = set.logoHide ? [] : layoutLogos(set, W / H), wall = set.logoMode === 'wall' && boxes.length > 0;
		wallMix += ((wall ? 1 : 0) - wallMix) * (1 - Math.exp(-dt * 5));
		const colour = set.logoOriginal ? 'own' : 'ink', glide = 1 - Math.exp(-dt * 16);
		for (const l of set.logos) {
			const key = `${l.id}/${colour}`;
			if (sprites.has(key) || making) continue;
			// one at a time, between frames, so a dozen new logos never freeze the picture
			making = true;
			const s = { id: l.id, colour, tex: null, box: null, on: 0 };
			sprites.set(key, s);
			drawLogo(l, set.logoOriginal).then((c) => { s.canvas = c; }, () => {}).finally(() => { making = false; });
		}
		for (const [key, s] of sprites) {
			if (s.canvas) { s.tex = G.picture(s.canvas, undefined, true); s.canvas = null; }
			const goal = s.colour === colour && s.tex && boxes.find((b) => b.id === s.id);
			if (goal && s.box) for (const v of ['x', 'y', 'w', 'h']) s.box[v] += (goal[v] - s.box[v]) * glide;
			else if (goal) s.box = { ...goal };
			s.on = Math.min(1, Math.max(0, s.on + (goal ? dt * 3 : -dt * 4)));
			if (s.on === 0 && !goal) s.box = null;
			if (s.on === 0 && s.tex && !set.logos.some((l) => l.id === s.id)) { gl.deleteTexture(s.tex); sprites.delete(key); }
		}
	}
	function paintLogos(light) {
		const shown = [...sprites.values()].filter((s) => s.tex && s.box && s.on > 0);
		if (!shown.length || !light) return;
		gl.enable(gl.BLEND);
		gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
		const place = ({ x, y, w, h }, more = 0) => [x * 2 - 1, 1 - y * 2, w + (more * 2 * H) / W, h + more * 2];
		// a soft shadow first, so a logo still reads over the brightest part of the picture
		for (const s of shown) if (s.colour === 'ink') {
			const m = 0.07 + s.box.h * 0.4;
			shade.use({ uBox: place(s.box, m), uHalf: [(s.box.w / 2) * (W / H), s.box.h / 2], uSoft: m, uOn: s.on * 0.32 * (1 - wallMix) });
			gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
		}
		const ink = colors[1].map((v) => v ** (1 / 2.2));
		for (const s of shown) {
			logo.use({ uBox: place(s.box), uT: s.tex, uInk: (s.colour === 'ink' ? ink : [1, 1, 1]).map((v) => v * light), uOn: s.on * s.on * (3 - 2 * s.on) });
			gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
		}
		gl.disable(gl.BLEND);
	}

	const usable = SCENES.filter((s) => !s.needs || G[s.needs]);
	const made = {};
	const scene = (id) => (made[id] ??= (usable.find((s) => s.id === id) ?? usable[0]).make(G));

	let W = 0, H = 0, sceneA, sceneB, mixT, keepA, keepB, ups = [], downs = [];
	function size(w, h) {
		if (w === W && h === H) return;
		W = w;
		H = h;
		canvas.width = w;
		canvas.height = h;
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
	/** In a breakdown the name comes apart with the scene. If no drop has come after a while it drifts back, so a long quiet stretch still has a name on it. */
	function takeApart(brk, dt) {
		broken = brk > 0.4 ? broken + dt : 0;
		const goal = broken > 9 ? 0.12 : brk * brk * (3 - 2 * brk);
		apart += (goal - apart) * (1 - Math.exp(-dt * (broken > 9 ? 0.6 : 5)));
		return apart < 0.002 ? 0 : apart;
	}

	let now = null, before = null, k = 1, colors = null, dim = 0;
	const tuned = {};
	function render(f, set, dt) {
		if (!W) return;
		gl.bindVertexArray(G.vao);
		// sound
		gl.bindTexture(gl.TEXTURE_2D, specTex);
		gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, BINS, 1, gl.RED, gl.FLOAT, f.spec);
		gl.bindTexture(gl.TEXTURE_2D, histTex);
		gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, BINS, ROWS, gl.RED, gl.FLOAT, f.hist);
		// the name fades out, changes, and fades back in
		updateLogos(set, dt);
		const want = !set.wordHide && !(set.logoMode === 'wall' && set.logos.length && !set.logoHide) ? set.word.trim() : '', key = want && `${set.font}/${want}`;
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
			uRes: [W, H], uZoom: zoom, uPy: H / zoom, uTime: f.time % 3600, uFlow: (f.flow * set.motion) % 3600, uLow: Math.min(1.3, f.low * amp), uMid: Math.min(1.3, f.mid * amp),
			uHigh: Math.min(1.3, f.high * amp), uLevel: f.level * Math.min(1.2, amp), uLoud: Math.min(1.3, f.loud * amp), uHit: Math.min(1.4, f.hit * amp), uReact: amp, uBeat: f.beat % 4096,
			uDrop: f.drop * f.drop, uBreak: f.brk * f.brk * (3 - 2 * f.brk), uDeep: colors[0], uLine: colors[1], uGlow: colors[2], uHot: colors[3],
			uSpec: specTex, uHist: histTex, uHead: (f.row + 0.5 + f.rowFrac - 1) / ROWS, uWord: wordTex,
			uApart: takeApart(f.brk, dt), uWordWide: G.word.width * 4, uWordBase: G.word.base, uWordOn: wordMix * wordMix * (3 - 2 * wordMix), uWordSize: Math.min(0.33, (asp * 0.9) / (4 * Math.max(G.word.width, 0.1)))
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
		trails.use({ uNew: out.tex, uOld: keepA.tex, uKeep: set.trails > 0.01 ? (0.55 + 0.42 * set.trails) ** (dt * 60) : 0, uGrow: 1 - 0.10 * set.trails * dt * (1 + 2 * f.hit) });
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
		gl.bindFramebuffer(gl.FRAMEBUFFER, null);
		gl.viewport(0, 0, W, H);
		const light = dim < 0.004 ? 0 : dim;
		final.use({ uWall: wallMix, uT: keepA.tex, uBloom: src.tex, uPush: 0.02 * u.uHit + 0.012 * u.uLow, uGlowAmt: (0.36 + 0.14 * u.uLoud + 0.12 * u.uHit) * set.glow, uGrain: f.time % 10, uDim: light, uDropF: f.drop * 0.6 });
		G.quad();
		paintLogos(light);
	}
	return {
		size, render, scene, gl, scenes: usable,
		/** Prepare every scene now, one at a time, so the first visit to each never stutters mid-set. */
		async warm() {
			for (const s of usable) {
				await new Promise((r) => setTimeout(r, 120));
				if (gl.isContextLost()) return;
				scene(s.id);
			}
		},
		dispose() { gl.getExtension('WEBGL_lose_context')?.loseContext(); }
	};
}

export const DEFAULTS = { scene: 'totality', palette: 'gold', intensity: 1, motion: 1, glow: 1, trails: 0.25, word: '', font: 'wide', fonts: [], wordHide: false, logos: [], logoMode: 'strip', logoHide: false, logoOriginal: false, logoSize: 1, logoPlace: {}, blackout: false, auto: 32 };
