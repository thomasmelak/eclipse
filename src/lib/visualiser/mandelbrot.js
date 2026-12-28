// @ts-nocheck
// The Mandelbrot scene: a camera that falls into the set for ever, and nothing else. Its contour lines are the strings of
// an instrument, and the music plucks them.
// Working out the set for every pixel of every frame would keep a laptop's graphics card busy with little else. But a zoom
// only ever brings something new at its centre: everything else is what was there a moment ago, larger. So the picture is
// kept as rings round the centre, rolled out flat, and each frame only works out the few new rings it needs. Colour and
// sound are laid over that afterwards, so every string can still move in every frame.
import { COMMON } from './common.glsl.js';
import { QUAD } from './gl.js';
import { LONGEST } from './dive.js';
import { STRINGS } from './story.js';

const LEVELS = 7; // the same rings at full, half, quarter resolution and so on, for where they are small on screen
const ROUGH = 3; // this level reaches all the way out and is never behind, so there is a picture while the finer ones are worked out
const PATHS = 8; // sets kept at the ready. Two are on screen at most

// One row is one ring. Each point holds: which contour it is on (as a cosine and sine, so that it blends), how close the
// edge of the set is, and how much of it is inside. And for the strings: which one it is, counted in sixteens, and how
// far along it, both as a cosine and sine again.
const RINGS = `#version 300 es
precision highp float;
precision highp sampler2D;
uniform sampler2D uOrbit, uCoarse;
uniform float uWide, uRow, uFar, uTurn; // points in a ring, the first ring here, its radius, and how it is turned
uniform vec2 uShift, uBody; // from the known path to the centre of the dive, and the size of the copy
uniform vec4 uKnown;
uniform int uSet, uPeriod, uMost, uSamples;
layout(location = 0) out vec4 o;
layout(location = 1) out vec4 oString;
const float TURN = 6.28318530718;
vec2 mul(vec2 a, vec2 b){ return vec2(a.x * b.x - a.y * b.y, a.x * b.y + a.y * b.x); }
// well inside one of the two large bodies, which would otherwise take the most steps of all
bool body(vec2 c){ float x = c.x - .25, q = x * x + c.y * c.y; return q * (q + x) < .25 * c.y * c.y || (c.x + 1.) * (c.x + 1.) + c.y * c.y < .0625; }
void look(vec2 at, inout vec4 sum, inout vec4 along){
	float turn = at.x / uWide * TURN + uTurn, far = uFar * exp(-(at.y - uRow) * TURN / uWide);
	// Only the difference from the known path is followed, which stays exact however deep the dive is.
	// The path comes back to zero, so it can be followed round and round
	vec2 dir = vec2(cos(turn), sin(turn)), c = uShift + far * dir, start = texelFetch(uOrbit, ivec2(1, uSet), 0).xy;
	if (body(mul(c, vec2(uBody.x, -uBody.y)) / dot(uBody, uBody) * 1.03) || (far > 1e-4 && body(start + c))) { sum += vec4(.5, .5, 1., 1.); along += .5; return; }
	vec2 d = vec2(0.), z = vec2(0.), was = z, slope = z, path = z, seen = vec2(9.);
	int m = 0, n = 0, rounds = 0, mark = 1;
	bool inside = false;
	for (; n < uMost; n++) {
		if (dot(slope, slope) < 1e18) slope = 2. * mul(z, slope) + vec2(far, 0.); // steeper than this is all lace
		d = mul(2. * path + d, d) + c;
		m = m + 1 == uPeriod ? 0 : m + 1;
		path = texelFetch(uOrbit, ivec2(m, uSet), 0).xy;
		was = z;
		z = path + d;
		float r = dot(z, z);
		if (r > 4.) break;
		if (r < dot(d, d)) { d = z; m = 0; path = vec2(0.); }
		if (m > 0) continue;
		// a point that comes back to where it was goes round for ever, so it is inside
		if (dot(z - seen, z - seen) < 1e-10 * r) { inside = true; break; }
		if (++rounds == mark) { seen = z; mark *= 2; }
	}
	// one that still has not decided is inside too, or in the finest of the lace if its neighbours all go other ways
	if (inside || n == uMost) { sum += vec4(.5, .5, 1., inside || dot(slope, slope) < 1e6 ? 1. : 0.); along += .5; return; }
	// on its way out. The angle doubles with every step from here, so the strings take it from three steps before the end
	vec2 z1 = n > 0 ? was : z, z2 = z1, z3 = z1;
	c += start;
	for (int i = 0; i < 9 && dot(z, z) < 8.2e4; i++) {
		z3 = z2; z2 = z1; z1 = z;
		if (dot(slope, slope) < 1e18) slope = 2. * mul(z, slope) + vec2(far, 0.);
		z = mul(z, z) + c;
		n++;
	}
	float r = dot(z, z), l = log(r) * .5, contour = float(n) - log2(l), edge = l * sqrt(r) / length(slope);
	sum += vec4(.5 + .5 * cos(contour * TURN), .5 + .5 * sin(contour * TURN), clamp((3. - log2(edge)) / 15., 0., 1.), 0.);
	along += vec4(.5 + .5 * cos(contour * TURN / 16.), .5 + .5 * sin(contour * TURN / 16.), .5 + .5 * z3 / length(z3));
}
void main(){
	vec2 at = gl_FragCoord.xy;
	// a smaller copy of these rings was made earlier. Where that is all inside, so is this
	float row = (at.y - uRow) * .5 + uKnown.x;
	oString = vec4(0.);
	if (row > uKnown.y && row < uKnown.z && textureLod(uCoarse, vec2(at.x / uWide, row / uKnown.w), 0.).a > .999) { o = vec4(.5, .5, 1., 1.); oString = vec4(.5); return; }
	o = vec4(0.);
	bool four = uSamples > 2;
	look(at + vec2(.125, four ? .375 : .25), o, oString);
	look(at - vec2(.125, four ? .375 : .25), o, oString);
	if (four) {
		look(at + vec2(-.375, .125), o, oString);
		look(at + vec2(.375, -.125), o, oString);
	}
	o /= float(uSamples);
	oString /= float(uSamples);
}`;

const PICTURE = `
uniform sampler2D uS0, uS1, uS2, uS3, uS4, uS5, uS6, uT0, uT1, uT2, uT3, uT4, uT5, uT6;
uniform vec4 uRings[${LEVELS}]; // rings to an e, where the first one is, how many there are
uniform vec2 uReady[${LEVELS}];
uniform float uWide, uTurn, uTrails, uNext;
uniform vec2 uTints;
uniform vec2 uStrings[${STRINGS}]; // how far each string swings, and where in its swing it is
bool ready(int k, float y){ return y > uReady[k].x && y < uReady[k].y; }
vec4 ring(int k, vec2 at, out vec4 along){
	vec2 uv = vec2(at.x, (at.y * uRings[k].x + uRings[k].y) / uRings[k].z);
	if (k == 0) { along = textureLod(uT0, uv, 0.); return textureLod(uS0, uv, 0.); }
	if (k == 1) { along = textureLod(uT1, uv, 0.); return textureLod(uS1, uv, 0.); }
	if (k == 2) { along = textureLod(uT2, uv, 0.); return textureLod(uS2, uv, 0.); }
	if (k == 3) { along = textureLod(uT3, uv, 0.); return textureLod(uS3, uv, 0.); }
	if (k == 4) { along = textureLod(uT4, uv, 0.); return textureLod(uS4, uv, 0.); }
	if (k == 5) { along = textureLod(uT5, uv, 0.); return textureLod(uS5, uv, 0.); }
	along = textureLod(uT6, uv, 0.); return textureLod(uS6, uv, 0.);
}
// the letters stand low in the picture, and a breakdown eats them away along the edges of the set
vec2 letters(vec2 p, float grain){
	vec2 w = word(p - vec2(0., -.335 + uWordSize * uWordBase));
	return w * smoothstep(-.12, .02, grain - gone() * 1.12);
}
void main(){
	vec2 p = (vUv - .5) * vec2(uRes.x / uRes.y, 1.) * uZoom;
	float r = max(length(p), .0015);
	vec2 at = vec2((atan(p.y, p.x) + uTurn) / (2. * PI), -log(r));
	float level = clamp(log2(uWide / (2. * PI * r * uPy)), 0., float(${LEVELS - 1}) - .001);
	int k = int(level);
	float part = level - float(k);
	while (k < ${LEVELS - 1} && !ready(k, at.y)) { k++; part = 0.; }
	vec4 t, t2, s = ring(k, at, t);
	if (part > 0. && k < ${LEVELS - 1} && ready(k + 1, at.y)) { s = mix(s, ring(k + 1, at, t2), part); t = mix(t, t2, part); }
	float px = r * exp2(3. - 15. * s.b) * uPy; // how many pixels away the edge of the set is

	// every contour is a string. It is held where the angle is 0 or half a turn, and swings in between, in its own note
	float c = atan(s.g - .5, s.r - .5) / (2. * PI), number = floor(atan(t.g - .5, t.r - .5) / (2. * PI) * 16. - c + 16.5), a = atan(t.a - .5, t.b - .5), w = 1. / max(px * .693, .01);
	// Lace, where the lines would be too close to tell apart, is one flat colour. Everything else is open, and strung.
	// Where a copy takes over as the next whole set, each string thins out into the lace, and the new set's strings grow out of it, in a shade of their own
	float away = at.y - uNext, grown = smoothstep(.05, 1.3, abs(away)) * .62;
	float open = smoothstep(4., 7., px) * (1. - smoothstep(grown - w, grown + w, abs(c)) * smoothstep(.52, .42, grown)) * smoothstep(0., .08, grown);
	vec3 shade = mix(uHot, uGlow, mix(uTints.x, uTints.y, smoothstep(-4., 3., away)));
	vec3 col = mix(shade * (.15 + .2 * uLoud + .1 * uHit), uDeep * .55, open);

	int note = int(mod(number, 16.));
	vec2 swing = uStrings[note < ${STRINGS} ? note : 16 - note];
	// it never swings so far that its line would touch the next one's half of the gap, so the shortest are stiff
	float when = swing.y + float(note) * 1.7, wide = swing.x * clamp(.5 - 3.5 * w, 0., .43);
	vec3 bend = vec3(.7, .21, .09), sway = bend * vec3(cos(when), cos(2. * when + 1.), cos(3. * when)), wave = vec3(sin(a), sin(2. * a), sin(3. * a));
	float slope = wide * .69 * dot(sway, vec3(1., 2., 3.) * cos(vec3(1., 2., 3.) * a));
	float line = 1. - smoothstep(.7, 1.7, abs(c - wide * dot(sway, wave)) / (w * sqrt(1. + slope * slope)));
	// it moves faster than a picture can show, so it also leaves a veil as wide as its swing, denser where it turns round
	float reach = wide * dot(bend, abs(wave)), veil = smoothstep(reach + w, reach, abs(c)) * smoothstep(w, 3. * w, reach) * (.3 + .7 * pow(min(abs(c) / max(reach, .001), 1.), 4.));
	vec3 ink = mix(mix(uGlow, uLine, .55), uLine, smoothstep(0., .5, swing.x));
	col += open * ink * (line * (.34 + .22 * uLoud + 1.1 * swing.x) + veil * (.08 + .5 * uTrails) * swing.x);
	col *= 1. - s.a;

	float grain = .5 * s.b + .35 * noise(vec3(p * 9., 2.)) + .15 * s.r;
	vec2 n = letters(p, grain);
	col *= 1. - .85 * clamp(n.y * 2.6, 0., 1.);
	col = mix(col, mix(uGlow, uLine, .5) * (.85 + .35 * uLoud + .4 * uHit), n.x);
	o = vec4(col, 0.); // no light lingers: the strings leave their own
}`;

export function mandelbrot(G) {
	const { gl } = G;
	const rings = G.program(QUAD, RINGS), picture = G.program(QUAD, COMMON + PICTURE);
	const orbit = G.texture(LONGEST, PATHS, gl.RG32F, gl.RG, gl.FLOAT, new Float32Array(LONGEST * PATHS * 2), { filter: gl.NEAREST }), drawn = [];
	// How much work a frame may take, in steps. A fast fall then costs sharpness for a moment and never speed
	const budget = G.slow ? 1.5e6 : G.small ? 2.5e6 : 4e6;
	let levels = [], wide = 0, reach = 0, dive = null, was = null, fine = true;

	/** Put the path of this set where the shader can follow it, and say in which row. */
	function pathOf(s) {
		const row = s.i % PATHS;
		if (drawn[row] !== s) {
			gl.bindTexture(gl.TEXTURE_2D, orbit);
			gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, row, LONGEST, 1, gl.RG, gl.FLOAT, s.path);
			drawn[row] = s;
		}
		return row;
	}
	/** How far down its set this depth is: 0 at the start, 1 where the copy fills the picture. */
	const along = (s, depth) => Math.max(0, depth - s.zero) / (s.next - s.zero);
	/** About how many steps a point takes at this depth. At the edge of a copy it is many times more than on the way there. */
	const steps = (depth) => { const s = dive.at(depth), near = along(s, depth); return 50 + s.period * (1.2 * near + 20 * Math.max(0, near - 0.8)); };

	/** As many points round as there are pixels round the picture, a little inside its edge. */
	function fit(tall, far) {
		const w = Math.min(G.slow || G.small ? 1024 : 4096, 2 ** Math.ceil(Math.log2(tall * 2.7)));
		if (w === wide && far === reach) return;
		levels.forEach((l) => l.kept?.free());
		wide = w;
		reach = far;
		levels = Array.from({ length: LEVELS }, (_, k) => {
			const across = Math.max(16, w >> k), per = across / (2 * Math.PI);
			return { across, per, lo: 0, hi: 0, kept: null };
		});
	}
	function room(l, count) {
		if (l.kept && l.kept.h >= count) return;
		l.kept?.free();
		l.kept = G.target(l.across, count + 16, 'color', { count: 2 });
		for (const t of l.kept.texs) {
			gl.bindTexture(gl.TEXTURE_2D, t);
			gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
			gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
		}
		l.lo = l.hi = 0;
	}
	const mod = (a, b) => a - Math.floor(a / b) * b;
	/** Work out rings a to b of one level. */
	function work(k, a, b) {
		const l = levels[k], c = levels[k + 1], h = l.kept.h;
		gl.bindFramebuffer(gl.FRAMEBUFFER, l.kept.fb);
		while (a < b) {
			const top = a / l.per, s = dive.at(top + 0.5 / l.per), y = mod(a, h);
			const n = Math.min(b - a, h - y, Math.max(1, Math.ceil(s.to * l.per - 0.5) - a));
			// where these rings are in the smaller copy, and which of its rings are ready
			const known = [0, 0, 0, 1];
			if (c) {
				known[0] = mod(a / 2, c.kept.h);
				known[1] = known[0] + c.lo - a / 2 + 1;
				known[2] = known[0] + c.hi - a / 2 - 1;
				known[3] = c.kept.h;
			}
			gl.viewport(0, y, l.across, n);
			rings.use({
				uOrbit: orbit, uCoarse: c ? c.kept.tex : orbit, uKnown: known, uWide: l.across, uRow: y,
				uFar: Math.exp(s.zero - top), uTurn: mod(s.turn, 2 * Math.PI), uShift: s.shift, uBody: s.body,
				uSamples: fine ? 4 : 2, uSet: pathOf(s), uPeriod: s.period, uMost: Math.round(900 + s.period * 60 * Math.min(1, Math.max(0, along(s, top) - 0.5) / 0.4))
			});
			G.quad();
			a += n;
		}
	}
	const scene = {
		busy: false,
		draw(u, target, f, dt) {
			dive = f.way;
			const depth = f.dive, tall = u.uPy, far = Math.hypot(((u.uRes[0] / u.uRes[1]) * u.uZoom) / 2, u.uZoom / 2);
			fit(tall, far);
			// while a drop throws the camera forward, what is worked out now has left the picture a moment later, so it may be a little rougher
			fine = was === null || !(depth - was > 1.1 * dt);
			was = depth;
			let left = budget * (fine ? 1 : 0.6);
			scene.busy = false;
			for (let k = LEVELS - 1; k >= 0; k--) {
				const l = levels[k], one = l.per / tall; // where one point is one pixel
				const outer = k && k !== ROUGH ? Math.min(far, 2 * one) : far, inner = k < LEVELS - 1 ? one / 2 : 1.5 / tall;
				const a = Math.floor((depth - Math.log(outer)) * l.per) - 2, b = Math.ceil((depth - Math.log(Math.min(inner, outer))) * l.per) + 2;
				// rings that have been left behind are kept until they are off the screen, for when a finer level is late
				room(l, Math.ceil(Math.log(Math.max(reach, one) / inner) * l.per) + 8);
				if (b <= l.lo || a >= l.hi) l.lo = l.hi = a;
				const some = (n, row) => {
					const each = l.across * steps(row / l.per) * (fine ? 1 : 0.5);
					n = Math.min(n, Math.max(k >= ROUGH ? n : 0, Math.floor(left / each)));
					left -= n * each;
					return n;
				};
				if (b > l.hi) {
					const n = some(b - l.hi, l.hi);
					work(k, l.hi, l.hi + n);
					l.hi += n;
					l.lo = Math.max(l.lo, l.hi - l.kept.h);
				}
				if (a < l.lo) {
					const n = some(l.lo - a, l.lo);
					work(k, l.lo - n, l.lo);
					l.lo -= n;
					l.hi = Math.min(l.hi, l.lo + l.kept.h);
				}
				if (a < l.lo || b > l.hi) scene.busy = true;
			}
			// the handover that is in the picture, or the nearest to it
			const s = dive.at(depth + 3), after = s.to - depth - 3 < depth + 3 - s.from, hand = after ? s : dive.stage(s.i - 1);
			target.bind();
			picture.use(u, {
				...Object.fromEntries(levels.flatMap((l, i) => [[`uS${i}`, l.kept.tex], [`uT${i}`, l.kept.texs[1]]])),
				uRings: levels.flatMap((l) => [l.per, mod(depth * l.per, l.kept.h), l.kept.h, 0]),
				uReady: levels.flatMap((l) => [(l.lo + 0.5) / l.per - depth, (l.hi - 0.5) / l.per - depth]),
				uWide: wide, uTurn: mod(dive.turn(depth), 2 * Math.PI), uStrings: f.strings.map((v, i) => (i % 2 ? v : Math.min(1, v * u.uReact))), uNext: hand.to - depth, uTints: [hand.tint, dive.stage(hand.i + 1).tint]
			});
			G.quad();
		}
	};
	return scene;
}
