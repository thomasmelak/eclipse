// @ts-nocheck
// The Mandelbrot scene. Working out the set for every pixel of every frame would keep a laptop's graphics card busy with
// little else. But a zoom only ever brings something new at its centre: everything else is what was there a moment ago,
// larger. So the picture is kept as rings round the centre, rolled out flat, and each frame only works out the few new
// rings it needs. Colour, light and sound are laid over that afterwards, so the picture can still move all over at once.
import { COMMON } from './common.glsl.js';
import { QUAD } from './gl.js';
import { PLACES, FAR, stage, stageAt, view } from './dive.js';

const LEVELS = 7; // the same rings at full, half, quarter resolution and so on, for where they are small on screen
const ROUGH = 3; // this level reaches all the way out and is never behind, so there is a picture while the finer ones are worked out
const LONGEST = Math.max(...PLACES.map((p) => p[0]));

// One row is one ring. Each point holds: which contour it is on (as a cosine and sine, so that it blends), how close the
// edge of the set is, and how much of it is inside.
const RINGS = `#version 300 es
precision highp float;
precision highp sampler2D;
uniform sampler2D uOrbit, uCoarse;
uniform float uWide, uFrom, uRow, uTurn;
uniform vec4 uKnown;
uniform int uPlace, uPeriod, uMost;
out vec4 o;
vec2 mul(vec2 a, vec2 b){ return vec2(a.x * b.x - a.y * b.y, a.x * b.y + a.y * b.x); }
vec4 look(vec2 at){
	float turn = at.x / uWide * 6.28318530718 + uTurn, far = ${FAR.toFixed(1)} * exp(-(uFrom + (at.y - uRow) * 6.28318530718 / uWide));
	// Only the difference from the known path of the centre is followed, which stays exact however deep the dive is.
	// The path comes back to zero, so it can be followed round and round
	vec2 c = far * vec2(cos(turn), sin(turn)), d = vec2(0.), z = vec2(0.), slope = vec2(0.), path = vec2(0.);
	int m = 0;
	for (int n = 0; n < uMost; n++) {
		slope = 2. * mul(z, slope) + vec2(far, 0.);
		d = mul(2. * path + d, d) + c;
		m = m + 1 == uPeriod ? 0 : m + 1;
		path = texelFetch(uOrbit, ivec2(m, uPlace), 0).xy;
		z = path + d;
		float r = dot(z, z);
		if (r > 4e4) {
			float l = log(r) * .5, contour = float(n) - log2(l), edge = sqrt(r / dot(slope, slope)) * l;
			return vec4(.5 + .5 * cos(contour * 6.28318530718), .5 + .5 * sin(contour * 6.28318530718), clamp((3. - log2(edge)) / 15., 0., 1.), 0.);
		}
		if (r < dot(d, d)) { d = z; m = 0; path = vec2(0.); }
	}
	return vec4(.5, .5, 1., 1.);
}
void main(){
	vec2 at = gl_FragCoord.xy;
	// a smaller copy of these rings was made earlier. Where that is all inside, so is this
	float row = (at.y - uRow) * .5 + uKnown.x;
	if (row > uKnown.y && row < uKnown.z && textureLod(uCoarse, vec2(at.x / uWide, row / uKnown.w), 0.).a > .999) { o = vec4(.5, .5, 1., 1.); return; }
	o = (look(at + vec2(.125, .375)) + look(at + vec2(-.375, .125)) + look(at + vec2(.375, -.125)) + look(at + vec2(-.125, -.375))) * .25;
}`;

const PICTURE = `
uniform sampler2D uS0, uS1, uS2, uS3, uS4, uS5, uS6;
uniform vec4 uRings[${LEVELS}]; // rings to an e, where the first one is, how many there are
uniform vec2 uEnds[${LEVELS}]; // the last ring of this set and of the one before it
uniform vec2 uReady[${LEVELS}];
uniform float uWide, uTurn, uBody, uSpin, uNext, uInner, uSince;
uniform vec2 uPole;
vec4 ring(int k, vec2 at){
	// one set never blends into the next
	float y = at.y * uRings[k].x;
	y = at.y < uInner ? min(y, uEnds[k].x) : max(y, uEnds[k].x + 1.);
	y = at.y < -uSince ? min(y, uEnds[k].y) : max(y, uEnds[k].y + 1.);
	vec2 uv = vec2(at.x, (y + uRings[k].y) / uRings[k].z);
	return k == 0 ? textureLod(uS0, uv, 0.) : k == 1 ? textureLod(uS1, uv, 0.) : k == 2 ? textureLod(uS2, uv, 0.) : k == 3 ? textureLod(uS3, uv, 0.)
		: k == 4 ? textureLod(uS4, uv, 0.) : k == 5 ? textureLod(uS5, uv, 0.) : textureLod(uS6, uv, 0.);
}
bool ready(int k, float y){ return y > uReady[k].x && y < uReady[k].y; }
// what is at q from the centre
vec4 rings(vec2 q, float r){
	vec2 at = vec2((atan(q.y, q.x) + uTurn) / (2. * PI), -log(r));
	float level = clamp(log2(uWide / (2. * PI * r * uPy)), 0., float(${LEVELS - 1}) - .001);
	int k = int(level);
	float part = level - float(k);
	while (k < ${LEVELS - 1} && !ready(k, at.y)) { k++; part = 0.; }
	vec4 a = ring(k, at);
	return part > 0. && k < ${LEVELS - 1} && ready(k + 1, at.y) ? mix(a, ring(k + 1, at), part) : a;
}
// the letters stand low in the picture like a second body of the set, and a breakdown eats them away along its edges
vec2 letters(vec2 p, float grain){
	vec2 w = word(p - vec2(0., -.335 + uWordSize * uWordBase));
	float left = smoothstep(-.12, .02, grain - gone() * 1.12);
	return w * left;
}
void main(){
	float asp = uRes.x / uRes.y;
	vec2 p = (vUv - .5) * vec2(asp, 1.) * uZoom, q = (p - uPole) / (1. + .035 * uHit + .02 * uLow + .05 * uDrop);
	float r = max(length(q), .0015), deep = -log(r);
	vec4 s = rings(q, r);
	float inside = s.a, edge = r * exp2(3. - 15. * s.b), px = edge * uPy; // how far away the edge of the set is
	float a = round_(q), U = uBody, whole = 1. - uOpen;

	// the moon: how much of it there is to see, and the light round it
	float there = smoothstep(.015, .10, U) * (1. - smoothstep(.5, 1.6, U));
	float corona = exp(-max(r / max(U, .002) - .8, 0.) * mix(.62, .4, uDrop)) * there;
	// sound leaves the centre and runs outward, as fast as the dive itself
	float age = clamp((3.2 - deep) * .22, 0., .95), e = .5 * past(.03 + .8 * a, age) + .6 * drift(.03 + .8 * a, age);
	float light = mix(.16, .62, exp(-r * 2.1)) * (.38 + .35 * uLoud + .55 * uHit) + .85 * e * mix(.5, 1., exp(-r * 1.5));
	// and the whole set, when the dive has just come through
	corona = max(corona, exp(-length(p) * 1.8) * smoothstep(-1.4, -.5, uSince) * smoothstep(2.2, .6, uSince));
	light += corona * (.35 + .5 * uLoud + .9 * uHit + 1.1 * uDrop) * mix(.35, 1., whole * whole);
	float shock = .12 + uWave * 1.1;
	light += exp(-abs(r - shock) * 9. / (.6 + shock)) * exp(-uWave * 1.5) * 1.2 * step(uWave, 4.);
	light = 1.5 * (1. - exp(-light * .85));

	// valleys are drawn in contour lines, like the land on this site. Where they crowd together they run into a glow
	float contour = atan(s.g - .5, s.r - .5) / (2. * PI), w = 1. / max(px * .693, .01), some = smoothstep(.5, .2, w) * smoothstep(.55, .9, 2. * length(s.rg - .5));
	float line = mix(.2, lineAt(contour + uTide * .35, w, 1.2), some);
	line += .45 * lineAt((contour + uTide * .35) * 4., w * 4., .8) * smoothstep(.05, .02, w); // finer ones where there is room
	float crowd = exp(-px * .30), lip = crowd * smoothstep(.5, 3., px) * 2.;
	float fall = exp(-edge * 7.);
	vec3 ink = mix(mix(uHot, uGlow, smoothstep(.02, .30, light)), uLine, smoothstep(.22, .85, light));
	vec3 col = uDeep * (.3 + .5 * fall) + uHot * .03 * fall * light;
	col += ink * line * (1. - crowd) * fall * (.05 + 1.35 * light);
	col += ink * lip * (.03 + .62 * light) * (1. - .45 * uOpen);
	col += mix(uHot, uGlow, clamp(light * .7 - .1, 0., .85)) * crowd * light * (.10 + .42 * light) * (1. - .55 * uOpen);
	col += mix(uGlow, uHot, .6) * fall * uOpen * corona * .22;
	// where the next set waits inside the black
	float seam = deep - uInner;
	inside = max(inside, step(0., seam) * (1. - uNext));
	// each set fades in from the black, so there is no seam between one and the next
	float begun = abs(seam) < abs(deep + uSince) ? seam : deep + uSince;
	if (begun > 0.) col *= smoothstep(.04, .5, begun);
	col *= 1. - inside;

	// in a breakdown the moon slides off, and the same shape is the sun behind it
	if (uOpen > .0005 && r < U * 2.4) {
		vec2 c = mat2(cos(uSpin), sin(uSpin), -sin(uSpin), cos(uSpin)) * vec2(-q.y, q.x) / U;
		// how far out in its own bulb this point is, 0 in the middle to 1 on the edge
		vec2 t = vec2(1. - 4. * c.x, -4. * c.y);
		float tl = length(t), d = length(vec2(1., 0.) - vec2(sqrt(max(.5 * (tl + t.x), 0.)), sign(t.y) * sqrt(max(.5 * (tl - t.x), 0.))));
		if (d > 1.) d = length(c + vec2(1., 0.)) * 4.;
		float big = step(d, 1.); // the smaller bulbs just glow
		d = mix(.8, d, big);
		float sound = drift(.03 + .85 * d, .02);
		vec3 face = mix(uHot, uGlow, clamp(.35 + 1.1 * sqrt(max(1. - d * d, 0.)) * (.45 + sound), 0., 1.));
		face = face * (.55 + .9 * sound + .7 * uHit) + big * uLine * lineAt(d * 7. + sound * 5. - uTide * .55, 12. / (uPy * U * .5), 1.3) * (.35 + 1.1 * sound);
		face = mix(face, vec3(1., .96, .88) * (1.3 + 1.2 * uHit), uRise * uRise);
		vec2 m = q - AWAY * U * 1.75 * uOpen;
		float ml = max(length(m), .0015), moon = rings(m, ml).a;
		moon = max(moon, step(uInner, -log(ml))) * smoothstep(U * 2.3, U * 2.1, ml);
		col = mix(col, face, inside * smoothstep(U * 2.4, U * 2.2, r));
		col = mix(col, uDeep * .5 * uOpen, moon);
		inside = max(inside, moon);
	}

	float grain = .5 * s.b + .35 * noise(vec3(p * 9., 2.)) + .15 * s.r;
	vec2 n = letters(p, grain);
	col *= 1. - (.85 + .1 * uDrop) * clamp(n.y * 2.6, 0., 1.);
	col = mix(col, mix(uGlow, uLine, .35 + .5 * uHit) * (.8 + .35 * uLoud + .6 * uHit + uDrop) * (.8 + .2 * line), n.x);
	o = vec4(col, .8 * (1. - max(inside, n.x)));
}`;

export function mandelbrot(G) {
	const { gl } = G;
	const rings = G.program(QUAD, RINGS), picture = G.program(QUAD, COMMON + PICTURE);
	const path = new Float32Array(LONGEST * PLACES.length * 2);
	PLACES.forEach(([period, , , x, y], row) => {
		for (let i = 1, a = 0, b = 0; i < period; i++) {
			[a, b] = [a * a - b * b + x, 2 * a * b + y];
			path.set([a, b], (row * LONGEST + i) * 2);
		}
	});
	const orbit = G.texture(LONGEST, PLACES.length, gl.RG32F, gl.RG, gl.FLOAT, path, { filter: gl.NEAREST });
	// How much work a frame may take, in steps. A fast fall then costs sharpness for a moment and never speed
	const budget = G.slow ? 1.5e6 : G.small ? 2.5e6 : 1e7;
	/** About how many steps a point takes at this depth. Close to a body it is many times more than at the start of a stage. */
	const steps = (depth) => { const s = stageAt(depth); return 10 + 7 * PLACES[s.place][0] * (depth - s.start) / (s.end - s.start); };
	let levels = [], wide = 0, reach = 0;

	/** As many points round as there are pixels round the picture, a little inside its edge. */
	function fit(tall, far) {
		const w = Math.min(G.slow || G.small ? 1024 : 4096, 2 ** Math.ceil(Math.log2(tall * 2.7)));
		if (w === wide && far === reach) return;
		levels.forEach((l) => l.kept.free());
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
		l.kept = G.target(l.across, count + 16);
		gl.bindTexture(gl.TEXTURE_2D, l.kept.tex);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
		l.lo = l.hi = 0;
	}
	const mod = (a, b) => a - Math.floor(a / b) * b;
	/** Work out rings a to b of one level. */
	function work(k, a, b) {
		const l = levels[k], c = levels[k + 1], h = l.kept.h;
		gl.bindFramebuffer(gl.FRAMEBUFFER, l.kept.fb);
		while (a < b) {
			const s = stageAt((a + 0.5) / l.per), period = PLACES[s.place][0], y = mod(a, h);
			const n = Math.min(b - a, h - y, Math.max(1, Math.ceil(s.end * l.per - 0.5) - a));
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
				uOrbit: orbit, uCoarse: c ? c.kept.tex : orbit, uKnown: known, uWide: l.across, uFrom: a / l.per - s.start, uRow: y,
				uTurn: s.turn % (2 * Math.PI), uPlace: s.place, uPeriod: period, uMost: 200 + period * 40
			});
			G.quad();
			a += n;
		}
	}
	const scene = {
		busy: false,
		draw(u, target, f) {
			const depth = f.dive, tall = u.uPy, { turn, at } = view(depth);
			const pole = [at[0], at[1] + 0.05 * u.uWordOn];
			const corner = (x, y) => Math.hypot(((u.uRes[0] / u.uRes[1]) * u.uZoom) / 2 + Math.abs(x), u.uZoom / 2 + Math.abs(y));
			fit(tall, corner(0.35, 0.35));
			const far = Math.min(reach, corner(...pole));
			let left = budget;
			scene.busy = false;
			for (let k = LEVELS - 1; k >= 0; k--) {
				const l = levels[k], one = l.per / tall; // where one point is one pixel
				const outer = k && k !== ROUGH ? Math.min(far, 2 * one) : far, inner = k < LEVELS - 1 ? one / 2 : 1.5 / tall;
				const a = Math.floor((depth - Math.log(outer)) * l.per) - 2, b = Math.ceil((depth - Math.log(Math.min(inner, outer))) * l.per) + 2;
				// rings that have been left behind are kept until they are off the screen, for when a finer level is late
				room(l, Math.ceil(Math.log(Math.max(reach, one) / inner) * l.per) + 8);
				if (b <= l.lo || a >= l.hi) l.lo = l.hi = a;
				const some = (n, row) => {
					const each = l.across * steps(row / l.per);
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
			const body = stageAt(depth + 1.4), size = (PLACES[body.place][1] / FAR) * Math.exp(depth - body.start);
			const next = body.end - depth; // how far down the next set begins
			target.bind();
			picture.use(u, {
				...Object.fromEntries(levels.map((l, i) => [`uS${i}`, l.kept.tex])),
				uRings: levels.flatMap((l) => [l.per, mod(depth * l.per, l.kept.h), l.kept.h, 0]),
				uEnds: levels.flatMap((l) => [body.end, body.start].map((end) => Math.ceil(end * l.per - 0.5) - 0.5 - depth * l.per)),
					uReady: levels.flatMap((l) => [(l.lo + 0.5) / l.per - depth, (l.hi - 0.5) / l.per - depth]),
				uWide: wide, uTurn: turn % (2 * Math.PI), uPole: pole, uBody: size, uSpin: turn + body.after - Math.PI / 2,
				uInner: next, uSince: depth - body.start, uNext: Math.min(1, Math.max(0, (2.8 - next) / 1.3))
			});
			G.quad();
		}
	};
	return scene;
}
