// @ts-nocheck
// The scenes. Four are about the same place: an eclipse, a lake in the Rift, and the camp beside it. The last two, in
// mandelbrot.js and mandelbulb.js, are pure mathematics.
import { COMMON } from './common.glsl.js';
import { QUAD } from './gl.js';
import { paintShore, acacia, rng } from './nature.js';
import { VAN_POINTS } from './van-points.js';
import { wordPoints } from './word.js';
import { mandelbrot } from './mandelbrot.js';
import { mandelbulb } from './mandelbulb.js';

/** A scene that is one full-screen shader. */
function painted(G, fs, extra = () => ({})) {
	const prog = G.program(QUAD, COMMON + fs);
	return { draw(u, target, f, dt) { target.bind(); prog.use(u, extra(u, f, dt)); G.quad(); } };
}

// ------------------------------------------------------------------ 1. the eclipse over Langano, seen from the camp
const TOTALITY = `
uniform sampler2D uShore;
const float H = -.2;
float R(){ return .182 * (1. + .085 * uHit + .045 * uLow + .07 * uDrop); }
vec2 C(){ return vec2(0., .135 + .05 * uWordOn); }
float ridge(float x){ return .012 + .055 * fbm(vec3(x * 2.1 + 3., 1.7, 0.)) * smoothstep(.02, .9, abs(x) + .25) + .008 * noise(vec3(x * 19., 0., 0.)); }
vec3 sky(vec2 p, float detail){
	vec2 q = p - C();
	float d = length(q), r = R();
	vec3 col = mix(uDeep * 1.7, uDeep * .55, smoothstep(H, .5, p.y));
	// day comes back while the sun is bare, and goes as the moon closes
	col = mix(col, mix(uHot, uGlow, .3) * mix(.17, .05, smoothstep(H, .5, p.y)), uOpen * .75);
	col += mix(uHot, uGlow, .4) * exp(-(p.y - H) * 6.5) * exp(-p.x * p.x * 1.3) * (.06 + .16 * uLoud + .10 * uHit);
	// the site's contour rings, carrying the last few seconds of sound outward. In a riser they run back in to the sun
	float x = max(d - r, 0.);
	float wob = drift(.04 + .75 * round_(q), min(x * .8, .95)) * 2.3;
	float f = x * 30. - uTide * .5 + wob * smoothstep(.0, .12, x);
	float line = lineAt(f, detail > .5 ? fwidth(f) : 40. / uPy, 1.1);
	col += mix(uGlow, uLine, .45) * line * (.05 + .20 * uLoud + .34 * uHit + .25 * uRise * uRise) * smoothstep(1.15, .1, x) * smoothstep(0., .05, x);
	// a few stars, the way they come out at totality
	vec2 g = p * 95., gi = floor(g);
	float st = h21(gi);
	vec2 at = vec2(h21(gi + 3.1), h21(gi + 8.7)) * .6 + .2;
	col += uLine * step(.982, st) * exp(-dot(g - gi - at, g - gi - at) * 90.) * (.16 + 2. * spec(.55 + .4 * fract(st * 77.)) + 1.2 * uHigh * step(.5, fract(st * 77. + floor(uBeat * 2.) * .5))) * smoothstep(.12, .5, x) * detail * (1. - .85 * uOpen);
	col = eclipse(col, q, r, detail, 1.);
	// the far shore
	float m = H + ridge(p.x);
	float px = 1.2 / uPy;
	float land = smoothstep(m + px, m - px, p.y);
	vec3 hill = uDeep * .8 + mix(uHot, uGlow, .3) * .05 * exp(-abs(p.x) * 2.5);
	hill += uGlow * lineAt((p.y - H) * 70. + fbm(vec3(p.x * 5., p.y * 20., 2.)) * 1.6, 70. / uPy, 1.) * .07 * exp(-abs(p.x) * 1.6);
	hill += uGlow * smoothstep(px * 3., 0., abs(p.y - m)) * .35 * exp(-abs(p.x) * 2.);
	return mix(col, hill, land);
}
// the name stands in the shallows and is lit by the eclipse: bright under the sun, burning down to embers at the ends
vec3 letters(vec2 p, float soft){
	vec2 w = standing(p, H - .004);
	if (w.x + w.y < .004) return vec3(0.);
	vec2 to = C() - p;
	float near = exp(-length(to) * 2.1), up = (p.y - H) / uWordSize;
	// the corona catches the edges that face it
	float edge = clamp(w.x - standing(p + normalize(to) * .0055, H - .004).x, 0., 1.);
	vec3 face = mix(uHot * .55, mix(uGlow, uLine, smoothstep(.05, .5, up)), clamp(.30 + near * 1.5, 0., 1.));
	face *= .55 + .7 * uHit + .5 * uLoud;
	// the sky's contour rings run on across the letters
	float x = length(to) - R();
	face *= .72 + .5 * lineAt(x * 30. - uTide * .5, 30. / uPy, 1.2);
	// wet at the waterline, where the light gathers
	face = mix(face, uLine * (.8 + .8 * uHit), .75 * exp(-(p.y - H) * 70.));
	return (face + uLine * edge * (.9 + 1.2 * uHit + 2. * uDrop)) * w.x + mix(uHot, uGlow, .5) * w.y * (.12 + .4 * near + .4 * uHit) * soft;
}
void main(){
	float asp = uRes.x / uRes.y;
	vec2 p = (vUv - .5) * vec2(asp, 1.) * uZoom;
	vec3 col;
	if (p.y > H) {
		col = sky(p, 1.);
		float w = standing(p, H - .004).x;
		col = mix(col, col * .12, w) + letters(p, 1.);
	} else {
		float dy = H - p.y;
		float z = .13 / (dy + .004), X = p.x * z / .13;
		// chop, plus rings that leave the far shore on every beat
		float lz = log(z);
		vec2 wv = vec2(noise(vec3(p.x * 5. / (.4 + dy * 3.), lz * 13. + uFlow * .5, uFlow * .45)), noise(vec3(p.x * 9. / (.4 + dy * 3.) + 9., lz * 24. - uFlow * .4, uFlow * .6))) - .5;
		// the bass itself, spreading over the water: what is far from the middle was heard a moment ago
		float src = length(vec2(X, z - 3.2)), age = src * .085;
		float ring = (past(.05, age) - past(.05, age + .012) + (past(.3, age) - past(.3, age + .012)) * .6) * 2.2 * exp(-src * .22);
		vec2 off = wv * vec2(.10, .16) * (.35 + dy * 2.2) * (.45 + 1.7 * uMid + 1.4 * uHit) + vec2(0., ring * .07);
		vec2 rp = vec2(p.x + off.x, H + dy * 1.05 + off.y * .9 + .002);
		float fres = mix(.85, .34, smoothstep(0., .34, dy));
		vec3 ref = sky(rp, 0.);
		// the water is brown with silt here, and drawn in lines like the land
		col = mix(uDeep, uHot, .05) * .7 + ref * fres;
		float lf = lz * 15. + wv.y * 1.1 + ring * 1.2 - uTide * .2;
		float lw = 15. / (dy + .004) / uPy;
		float line = lineAt(lf, lw * 1.3, 1.1) * smoothstep(.55, .15, lw);
		float lum = dot(ref, vec3(.4));
		col += mix(uGlow, uLine, .3) * line * (.02 + lum * (.5 + .9 * uLoud) + .07 * uLoud);
		col += uGlow * max(ring, 0.) * .22 * exp(-src * .35);
		col *= 1. - .35 * smoothstep(.1, .3, dy);
		vec2 lp = vec2(p.x + off.x * .7, H + dy * .95 + off.y * .55);
		col += letters(lp, .6) * .55 * smoothstep(.3, .02, dy);
	}
	// the bank we are standing on: acacias and tents, edged by the light
	float sx = (vUv.x - .5) * asp;
	vec2 suv = vec2((sx + asp * .5) * .5, vUv.y), suv2 = vec2(1. - (asp * .5 - sx) * .5, vUv.y);
	float sway = (noise(vec3(suv.x * 9., suv.y * 5., uFlow * .45)) - .5) * .0042 * smoothstep(.1, .7, suv.y) * (.8 + 3.2 * uMid + 2. * uHit);
	// each half of the picture is pinned to its own edge of the screen, whatever the screen's shape
	float tuck = max(0., 1. - asp) * .16; // on a phone the trees step back so they don't cover the sun
	suv.x = min(suv.x + sway + tuck, .5);
	suv2.x = max(suv2.x + sway - tuck, .5);
	vec2 sh = max(texture(uShore, suv).rg, texture(uShore, suv2).rg);
	vec2 to = normalize(C() - p);
	float px = 1.6 / uPy;
	vec2 toward = to * vec2(.5, 1.) * px * 2.2;
	float edge = clamp(max(textureLod(uShore, suv, 1.).r, textureLod(uShore, suv2, 1.).r) - max(textureLod(uShore, suv + toward, 2.).r, textureLod(uShore, suv2 + toward, 2.).r), 0., 1.);
	float dl = length(C() - p);
	vec3 land = uDeep * .28 + uGlow * edge * edge * (.22 + .35 * uLoud + .85 * uHit + 1.5 * uDrop) * exp(-dl * 1.6) * 1.3;
	land += mix(uHot, uGlow, .62) * sh.g * (.38 + .5 * uLoud * noise(vec3(uFlow * 2., suv.x * 30., 0.)) + 1.5 * uHit) * 1.1;
	col = mix(col, land, sh.r);
	o = vec4(col, hold * (1. - sh.r));
}`;

// ------------------------------------------------------------------ 2. flying down the Rift, the land made of the last four seconds
// bright edges only come out smooth if the light is squeezed into 0 to 1 before samples are averaged; G.smooth lets it out again
const SQUEEZE = `vec3 squeeze(vec3 c){ return c / (1. + max(c.r, max(c.g, c.b))); }`;
const RIFT_SKY = SQUEEZE + `
void main(){
	float asp = uRes.x / uRes.y;
	vec2 p = (vUv - .5) * vec2(asp, 1.) * uZoom;
	float H = -.06;
	vec2 c = vec2(0., .10 + .05 * uWordOn);
	float r = .206 * (1. + .08 * uHit + .045 * uLow + .07 * uDrop);
	vec2 q = p - c;
	float d = length(q), x = max(d - r, 0.);
	vec3 col = mix(uDeep * 1.6, uDeep * .5, smoothstep(H, .5, p.y));
	col = mix(col, mix(uHot, uGlow, .3) * mix(.17, .05, smoothstep(H, .5, p.y)), uOpen * .75);
	col += mix(uHot, uGlow, .4) * exp(-abs(p.y - H) * 7.) * exp(-p.x * p.x * .9) * (.08 + .22 * uLoud + .12 * uHit);
	float f = x * 26. - uTide * .5 + drift(.04 + .75 * round_(q), min(x * .8, .95)) * 2.2 * smoothstep(0., .12, x);
	col += mix(uGlow, uLine, .4) * lineAt(f, fwidth(f), 1.) * (.04 + .16 * uLoud + .2 * uHit + .2 * uRise * uRise) * smoothstep(1., .1, x) * smoothstep(0., .04, x);
	col = eclipse(col, q, r, 1., 1.);
	o = vec4(squeeze(col), hold);
}`;
// the name is a cliff in the valley: the same contour lines, moved by the same sound, with the near hills in front of it
const RIFT_FOOT = `
float foot(){ return -.085 - uWordSize * uWordBase; }
`;
const RIFT_NAME_VERT = QUAD.replace('0., 1.); }', '(2.4 - .5) / 46. * 1.9 - 1., 1.); }'); // close enough that only the nearest banks cross it
const RIFT_NAME = SQUEEZE + RIFT_FOOT + `
void main(){
	vec2 p = (vUv - .5) * vec2(uRes.x / uRes.y, 1.) * uZoom;
	float up = p.y - foot();
	if (up < 0.) discard;
	vec2 w = standing(p, foot());
	float along = clamp(abs(p.x) / max(uWordWide * uWordSize * .5, .01), 0., 1.);
	float e = past(.03 + .7 * along, clamp(up / uWordSize, 0., 1.) * .35);
	float cut = .16 + .84 * lineAt(up * 70. - uTide * .8 + e * 2.4, 70. / uPy, uPy / 125.);
	vec3 ink = mix(mix(uGlow, uLine, smoothstep(0., .5, up / uWordSize)), uHot, smoothstep(.35, .95, e) * .55);
	vec3 col = ink * w.x * cut * (.5 + .6 * e + .3 * uLoud + .6 * uHit);
	col += mix(uHot, uGlow, .5) * w.y * (.10 + .3 * uHit);
	// its foot stands in the haze of the valley
	float mist = smoothstep(0., .05, up);
	o = vec4(squeeze(col), clamp(w.x + w.y * .75, 0., 1.)) * mix(.35, 1., mist);
}`;
const RIFT_VERT = COMMON.replace('in vec2 vUv;\nout vec4 o;', '') + `
layout(location = 0) in vec2 aGrid;
uniform float uScroll;
out vec3 vW; out float vHeat; out float vFar;
const float LEN = 46., ROUND = 4096.; // how far the flight goes before it meets its own beginning
float rnd(vec2 p){ return noise(vec3(p, .5)); }
float land(vec2 p){
	float n = 0., a = .55; vec2 q = p * .17;
	for (int i = 0; i < 4; i++) { float r = 1. - abs(2. * rnd(q) - 1.); n += a * r * r; q = q * 2.1 + 5.3; a *= .47; }
	return n;
}
void main(){
	float v = aGrid.y * aGrid.y * .92 + aGrid.y * .08;
	float z = v * LEN + .55;
	float spread = 1.5 + z * .62;
	float x = sign(aGrid.x) * pow(abs(aGrid.x), 1.35) * (spread + 7.);
	float wz = z + uScroll;
	// where the two ends of the land meet everything is level, so the join passes like any other bend in the valley
	float join = smoothstep(0., 6., abs(wz - ROUND)) * smoothstep(0., 6., wz);
	if (wz > ROUND) wz -= ROUND;
	float mid = (rnd(vec2(wz * .07, 3.)) - .5) * 2.6 * join * smoothstep(3., 16., z);
	float ax = abs(x - mid);
	float shore = .95 + .75 * mix(.5, rnd(vec2(wz * .22, x > mid ? 1. : 8.)), join);
	float age = 1. - (z - .55) / LEN;
	float bin = clamp(.02 + (ax - shore) * .075, .02, .85);
	float e = past(bin, age * .97);
	float rise = smoothstep(shore, shore + 6.5, ax);
	float bank = smoothstep(shore, shore + .8, ax);
	// the mountains are as high as the music was loud when they were made
	float made = drift(.03 + .22 * mix(.5, rnd(vec2(wz * .05, x > mid ? 4. : 9.)), join), age * .97);
	float h = rise * (join * land(vec2(x, wz)) * (1.7 + 11. * made) + .3) + bank * (.10 + e * e * 2.4 * (1. - .35 * rise));
	// the ground close by jumps with the sound now
	h += bank * (.22 * uHit + 1.5 * pow(spec(bin), 1.5)) * exp(-z * .14) * (.5 + rise);
	// the drop runs out along the valley as one great swell
	float front = (z - uWave * 15.) / 3.2;
	h += bank * (.5 + 1.2 * rise) * 2.2 * exp(-front * front) * exp(-uWave * .7) * step(uWave, 5.);
	h -= (1. - bank) * .25;
	vW = vec3(x, h, z);
	vHeat = e * bank;
	vFar = z / LEN;
	// the flight: up over the valley in a breakdown, down to the water as the riser climbs, flat out on the drop
	float asp = uRes.x / uRes.y, foc = .86 * (1. + .045 * uHit + .16 * uRise * uRise - .10 * uDrop);
	float cam = mix(1.25, 3.1, uBreak * (1. - uRise)) - .5 * uRise * uRise + .06 * sin(uFlow * .5) + .10 * uHit;
	float roll = sin(uFlow * .2) * (.035 + .05 * uRise);
	vec2 s = vec2(x - mid * .25, h - cam) * foc;
	s = mat2(cos(roll), sin(roll), -sin(roll), cos(roll)) * s;
	s.y += -.06 * z;
	s /= uZoom;
	gl_Position = vec4(s.x * 2. / asp, s.y * 2., (z - .5) / LEN * z * 1.9 - z, z);
}`;
const RIFT_FRAG = COMMON + SQUEEZE + RIFT_FOOT + `
in vec3 vW; in float vHeat; in float vFar; uniform vec3 uRows; // how far the waves have come, each within its own cycle so that hours of flying stay exact
void main(){
	float h = vW.y;
	vec2 g = vec2(dFdx(h), dFdy(h));
	float hw = length(g);
	vec3 n = normalize(cross(dFdx(vW), dFdy(vW)));
	if (n.y < 0.) n = -n;
	vec3 col = vec3(0.), lake = vec3(0.);
	float fog = smoothstep(.35, 1., vFar);
	float wet = clamp(.5 - h / max(hw, 1e-4), 0., 1.); // the shoreline, half in and half out of a pixel
	if (wet > 0.) {
		// the lakes along the valley floor
		float wv = sin(vW.x * 3. + sin(vW.z * 1.3 + uRows.z + uFlow * .8) * 1.2) * .4 + noise(vec3(vW.x * 2., vW.z * 1.4 + uRows.y, uFlow * .5)) * (.7 + 1.6 * uLoud);
		float f = vW.z * 1.7 + uRows.x + wv;
		float fw = fwidth(f), line = mix(.3, lineAt(f, fw, 1.1), smoothstep(.42, .16, fw)); // far off the lines run together into a sheen
		vec2 p = (gl_FragCoord.xy / uRes - .5) * vec2(uRes.x / uRes.y, 1.) * uZoom;
		float path = exp(-pow(p.x / (.09 + .22 * (.0 - p.y)), 2.));
		lake = uDeep * .7 + mix(uGlow, uLine, .25) * path * (.10 + line * (.45 + .6 * uLoud + 1.3 * uHit)) + uLine * line * .07;
		// the name, broken up in the water at its foot
		vec2 m = vec2(p.x + (wv - .6) * .012, foot() + (foot() - p.y) * .8);
		if (m.y > foot()) { vec2 w = standing(m, foot()); lake += (mix(uGlow, uLine, .3) * w.x * (.25 + .5 * line) + uGlow * w.y * .12) * exp(-(m.y - foot()) * 7.) * (.7 + .5 * uHit); }
	}
	if (wet < 1.) {
		float f = h * 5.5;
		float w = max(hw * 5.5, 1e-4);
		float l1 = lineAt(f, w, 1.), l5 = lineAt(f / 5., w / 5., 2.);
		float crowd = clamp(w * 1.6, 0., 1.);
		float lines = mix(max(l1 * .42, l5), .2, crowd);
		float back = pow(max(dot(n, normalize(vec3(-vW.x * .12, .35, 1.))), 0.), 2.);
		vec3 ink = mix(uLine, mix(uGlow, uHot, smoothstep(.55, 1., vHeat)), smoothstep(.12, .62, vHeat));
		col = uDeep * (.45 + .5 * n.y) + mix(uHot, uGlow, .5) * back * .035;
		col += ink * lines * (.24 + .6 * vHeat + vHeat * vHeat * 1.6) * (.55 + .4 * uLoud + .65 * uHit) * (1. + .5 * uOpen);
		col += mix(uHot, uGlow, .4) * vHeat * vHeat * .16;
	}
	col = mix(col, lake, wet);
	vec3 haze = uDeep * 1.4 + mix(uHot, uGlow, .4) * (.05 + .13 * uLoud + .10 * uOpen);
	col = mix(col, haze, fog * fog * .92);
	col += uGlow * uDrop * .035 * (1. - vFar);
	o = vec4(squeeze(col), 0.);
}`;
function rift(G) {
	const { gl } = G;
	const sky = G.program(QUAD, COMMON + RIFT_SKY);
	const land = G.program(RIFT_VERT, RIFT_FRAG), name = G.program(RIFT_NAME_VERT, COMMON + RIFT_NAME);
	const NX = G.small ? 220 : 420, NY = G.small ? 160 : 300;
	const vao = gl.createVertexArray();
	gl.bindVertexArray(vao);
	const pts = new Float32Array((NX + 1) * (NY + 1) * 2), idx = new Uint32Array(NX * NY * 6);
	let k = 0;
	for (let y = 0; y <= NY; y++) for (let x = 0; x <= NX; x++) { pts[k++] = (x / NX) * 2 - 1; pts[k++] = y / NY; }
	k = 0;
	for (let y = 0; y < NY; y++) for (let x = 0; x < NX; x++) {
		const a = y * (NX + 1) + x, b = a + NX + 1;
		idx.set([a, a + 1, b, a + 1, b + 1, b], k);
		k += 6;
	}
	gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
	gl.bufferData(gl.ARRAY_BUFFER, pts, gl.STATIC_DRAW);
	gl.enableVertexAttribArray(0);
	gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
	gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
	gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
	gl.bindVertexArray(G.vao);
	let fine; // the ridges against the sun need smooth edges
	return {
		depth: true,
		draw(u, target, f) {
			if (fine?.w !== target.w || fine.h !== target.h) { fine?.free(); fine = G.smooth(target.w, target.h); }
			fine.bind();
			gl.clear(gl.DEPTH_BUFFER_BIT);
			sky.use(u);
			G.quad();
			gl.enable(gl.DEPTH_TEST);
			gl.bindVertexArray(vao);
			// the hills travel at exactly the speed the sound does
			const gone = ((f.rows + f.rowFrac) * 46 * 0.97) / 128;
			land.use(u, { uScroll: gone % 4096, uRows: [(gone * 1.7) % 1, (gone * 1.4) % 4096, (gone * 1.3) % (2 * Math.PI)] });
			gl.drawElements(gl.TRIANGLES, idx.length, gl.UNSIGNED_INT, 0);
			gl.bindVertexArray(G.vao);
			if (u.uWordOn > 0.003) {
				gl.enable(gl.BLEND);
				gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
				name.use(u);
				G.quad();
				gl.disable(gl.BLEND);
			}
			gl.disable(gl.DEPTH_TEST);
			fine.resolve(target);
		}
	};
}

// ------------------------------------------------------------------ 3. tibeb: the woven borders of Ethiopian cloth, turning around the moon
const WEAVE = `
uniform float uTurns[16], uSash;
const float TH = 11.; // threads across one motif
float ease(float x){ return 1. - pow(1. - clamp(x * 2.6, 0., 1.), 4.); }
// Woven motifs on an 11 by 11 count. x is the cloth, y is which yarn: 0 ground, 1 light, 2 accent
float motif(int k, vec2 g){
	vec2 a = abs(g);
	float m = a.x + a.y;
	if (k == 0) return m < 1.5 ? 2. : m < 3.5 ? 0. : m < 5.5 ? 1. : 0.;                       // diamond in a diamond
	if (k == 1) return (a.x < .5 || a.y < .5) && m < 5.5 ? 1. : abs(a.x - a.y) < .5 && m < 7. ? 2. : 0.; // the eight-armed cross
	if (k == 2) return mod(g.y + abs(g.x) + 11., 5.) < 2. ? 1. : 0.;                           // zigzag
	if (k == 3) return a.y > a.x + .5 ? 1. : a.x < 1.5 && a.y < 1.5 ? 2. : 0.;                 // hourglass
	if (k == 4) return m > 6.5 ? 1. : m < 2.5 ? 1. : abs(m - 4.) < .6 ? 2. : 0.;               // lozenge with corners
	if (k == 5) return mod(floor((g.x + 5.5) / 2.) + floor((g.y + 5.5) / 2.), 2.) < .5 ? 1. : 0.; // chequer
	return a.y < .5 ? 2. : a.y > 3.5 ? 1. : 0.;                                                 // stripes
}
vec3 yarn(float y, float id, float s, float hit){
	vec3 light = uLine * (.12 + 1.05 * s + .85 * hit);
	vec3 accent = mix(uGlow, uHot, step(.5, fract(id * .5))) * (.22 + 1.5 * s + 1.2 * hit);
	return y < .5 ? uDeep * .9 + uGlow * .012 : y < 1.5 ? light : accent;
}
vec3 clothAt(vec2 q, float R){
	float d = length(q);
	float ang = atan(q.y, q.x) / (2. * PI) + .5;
	const float N = 28., W = 2. * PI / N;
	float l = log(max(d, 1e-4) / R) / W;
	// the cloth swells outward with every sound, like a skin
	float t = l - uTide * .20 + (.55 * past(.05, min(l * .02, .9)) + .40 * past(.35, min(l * .02, .9)) + .20 * uHit * exp(-l * .1)) * smoothstep(0., 2., l);
	float id = floor(t), v = fract(t);
	float k = mod(id, 7.);
	// every ring listens to its own part of the sound, and steps round one motif when something starts there
	float own = mod(id, 16.), s = spec(.02 + .055 * own);
	float turn = uTurns[int(own)] * (mod(id, 2.) < 1. ? 1. : -1.);
	float cx = ang * N + turn * .5 + (mod(id, 2.) < 1. ? .3 : -.3) * s;
	float cell = mod(floor(cx), N);
	vec2 th = vec2(fract(cx), v) * TH;
	vec2 g = floor(th) - 5.;
	// a sequencer runs round each ring and lights the motif it lands on
	float seq = mod(floor(uBeat * 4.) * (mod(id, 2.) < 1. ? 1. : -1.) + floor(id * 5.), N);
	float hit = step(mod(cell - seq, 7.), .5) * (1. - fract(uBeat * 4.)) * smoothstep(.15, .6, s + uLoud * .4);
	hit = max(hit, step(.9 - .12 * uHigh, h21(vec2(cell + floor(uBeat * 4.) * 7., id))) * uHigh * 1.1); // hats pick out motifs at random
	float y = motif(int(k), g);
	float px = d * W * uPy / TH; // pixels per thread
	hit *= uPlay;
	vec3 cloth = yarn(y, id, s, hit);
	// twisted threads, over and under
	vec2 f = fract(th) - .5;
	float over = mod(g.x + g.y + 40., 2.);
	float tw = over < .5 ? cos(f.y * PI) * (.86 + .14 * cos((f.x + f.y * .5) * 12.)) : cos(f.x * PI) * (.86 + .14 * cos((f.y + f.x * .5) * 12.));
	cloth *= mix(.8, .38 + .75 * tw, smoothstep(2.5, 7., px));
	// a breakdown unravels it to the bare warp, which shivers like the strings of a krar. The riser weaves it again,
	// from the edge of the cloth in to the moon, and the drop ties the last ring
	float weaving = smoothstep(0., .3, uRise * 1.3 - clamp(1. - l / 8.5, 0., 1.));
	float bare = smoothstep(-.06, .06, uBreak * 1.1 * (1. - weaving) - h21(vec2(cell, id) + .7) - .02);
	if (bare > .001) {
		float pluck = th.x + sin(l * 9. - uFlow * 7.) * s * 2.2, string = cos((fract(pluck) - .5) * PI);
		string = mix(.5, pow(string, 6.), smoothstep(1.5, 5., px)) * step(.5, mod(floor(pluck), 2.));
		cloth = mix(cloth, uDeep * .5 + mix(uGlow, uLine, .5) * string * (.05 + 1.3 * s), bare);
	}
	// a plain band and a gold cord between the borders
	float gap = smoothstep(.06, .03, min(v, 1. - v));
	cloth = mix(cloth, mix(uDeep, uGlow, .30 + .3 * uLoud + .5 * uHit) * .8, gap * .8 * (1. - bare));
	float x = max(d - R, 0.) / R;
	float light = (.28 + 1.15 * exp(-x * .42)) * (.42 + .4 * uHit + .45 * uLoud + .8 * uDrop) * smoothstep(0., .14, x) * smoothstep(7.5, 3., x);
	return cloth * light;
}
// a sash across the cloth, with the name in it. sp is measured from its middle, hh is half its height without the borders,
// and wide is how much of that is open right now
vec3 sashAt(vec2 sp, float hh, float wide, float asp){
	float thp = hh * 2. / 46., edge = abs(sp.y) - wide;
	vec2 tg = floor(sp / thp), tf = fract(sp / thp) - .5;
	vec3 band;
	if (edge > 0.) {
		float e2 = floor(edge / thp);
		float zig = mod(tg.x + e2 * sign(sp.y) + floor(uBeat) * 2. + 4000., 8.);
		band = yarn(abs(zig - 4.) < e2 * .8 ? 1. : e2 < 1.5 ? 2. : 0., floor(tg.x / 8.), uMid, 0.);
	} else {
		// as it goes, each row of thread is pulled out to one side or the other
		float pull = gone(), side = mod(tg.y, 2.) < 1. ? 1. : -1., own = h21(vec2(tg.y, 4.));
		float slip = side * pow(clamp(pull * 1.5 - own * .5, 0., 1.), 2.) * asp * 1.1;
		float w = word((tg + .5) * thp - vec2(floor(slip / thp) * thp, 0.)).x;
		// the shuttle runs through on the beat and lights the threads it passes
		float shuttle = exp(-abs(sp.x / asp - side * (fract(uBeat * .5 + own * .12) - .5) * 1.3) * 16.);
		vec3 lit = mix(uGlow, uLine, .6 + .4 * uHit) * (.45 + .3 * uLoud + .4 * uHit + 1.1 * shuttle * uLoud);
		band = w > .45 ? lit : mix(uDeep, uHot, .07) * (.9 + 1.4 * shuttle * uLoud * step(.6, own));
	}
	float tw = cos((mod(tg.x + tg.y + 4000., 2.) < .5 ? tf.y : tf.x) * PI);
	return band * mix(.85, .42 + .72 * tw, smoothstep(2., 5., thp * uPy)) * (1. - .35 * smoothstep(.3, 1., abs(sp.x) / (asp * .5)));
}
void main(){
	float asp = uRes.x / uRes.y;
	vec2 p = (vUv - .5) * vec2(asp, 1.) * uZoom;
	vec2 q = p - vec2(0., .07 * uWordOn);
	float R = .133 * (1. + .10 * uHit + .04 * uLow + .10 * uDrop);
	vec2 sp = p - vec2(0., -.285);
	float hh = uWordSize * (uWordBase + .055) + .012, on = uWordOn * uSash, wide = hh * on, reach = (wide + .034) * smoothstep(0., .25, on);
	float px = 1. / uPy, sash = smoothstep(reach + px * .5, reach - px * .5, abs(sp.y)) * min(reach / px, 1.);
	// threads and motifs have hard edges, so each pixel looks in four places
	vec2 near[4] = vec2[4](vec2(.125, .375), vec2(-.375, .125), vec2(.375, -.125), vec2(-.125, -.375));
	vec3 col = vec3(0.);
	if (sash < 1.) {
		if (length(q) > R * .97) for (int i = 0; i < 4; i++) col += min(clothAt(q + near[i] * px, R), vec3(4.)) * .25;
		col = eclipse(col, q, R, 1., .4);
		if (on > .003) col *= 1. - .6 * on * exp(-max(abs(sp.y) - reach, 0.) * 30.);
	}
	// the name is woven too
	if (sash > 0.) {
		vec3 band = vec3(0.);
		for (int i = 0; i < 4; i++) band += sashAt(sp + near[i] * px, hh, wide, asp) * .25;
		col = mix(col, band, sash);
	}
	o = vec4(col, hold);
}`;

// ------------------------------------------------------------------ 4. embers: sparks from the fire that gather into the things we came with
const EMBER_CURL = COMMON.replace('out vec4 o;', 'layout(location=0) out vec4 oPos; layout(location=1) out vec4 oVel;') + `
uniform sampler2D uPos, uVel, uFrom, uTo, uWordPts; uniform float uDt, uMorph, uYaw, uYawTo, uThrow, uSpin;
vec3 curl(vec3 p){
	const float e = .15;
	float a = noise(p + vec3(0., e, 0.)) - noise(p - vec3(0., e, 0.)), b = noise(p + vec3(0., 0., e) + 31.) - noise(p - vec3(0., 0., e) + 31.);
	float c = noise(p + vec3(0., 0., e) + 7.) - noise(p - vec3(0., 0., e) + 7.), d = noise(p + vec3(e, 0., 0.) + 31.) - noise(p - vec3(e, 0., 0.) + 31.);
	float g = noise(p + vec3(e, 0., 0.) + 53.) - noise(p - vec3(e, 0., 0.) + 53.), h = noise(p + vec3(0., e, 0.) + 7.) - noise(p - vec3(0., e, 0.) + 7.);
	return vec3(a - b, c - d, g - h) / (2. * e);
}
`;
const SMOULDER = `
float smoulder(float r1, float r2){ return r2 < .15 ? fract(uFlow * (.10 + .17 * r1) + r1 * 17.) : 0.; }
`;
const EMBER_SIM = EMBER_CURL + SMOULDER + `
vec3 turn(vec3 p, float a){ return vec3(p.x * cos(a) + p.z * sin(a), p.y, -p.x * sin(a) + p.z * cos(a)); }
void main(){
	ivec2 at = ivec2(gl_FragCoord.xy);
	vec4 P = texelFetch(uPos, at, 0), V = texelFetch(uVel, at, 0);
	vec4 A = texelFetch(uFrom, at, 0), B = texelFetch(uTo, at, 0);
	float r1 = h21(vec2(at) + .5), r2 = h21(vec2(at.yx) + 91.5);
	// w tells flat things (the sun) from solid ones: only solid things turn
	vec3 ta = turn(A.xyz, uYaw * A.w), tb = turn(B.xyz, uYawTo * B.w);
	float mine = smoothstep(r1 * .7, r1 * .7 + .3, uMorph);
	vec3 T = mix(ta, tb, step(.5, mine));
	float flat_ = mix(A.w, B.w, step(.5, mine)) < .5 ? 1. : 0.;
	float ang = abs(atan(T.x, T.y)) / PI, rad = length(T.xy);
	float s = spec(.03 + .8 * ang);
	T.xy *= 1. + flat_ * ((s - .18) * 1.7 * smoothstep(.29, .40, rad) + .13 * uHit);
	// solid things bounce: the van on its springs, the acacia in its crown
	T *= 1. + (1. - flat_) * .09 * uHit;
	T.y += (1. - flat_) * .08 * uHit * smoothstep(-.3, .2, T.y);
	T += (1. - flat_) * (vec3(r1, r2, fract(r1 * 7.)) - .5) * .20 * spec(.05 + .8 * r2);
	T.y += .10 + .06 * uWordOn;
	T *= 1. - .10 * uWordOn * (1. - flat_ * .5);
	bool letter = r2 < .42 * step(.02, uWordOn);
	float hold = 1. - .985 * smoothstep(.15, .9, uBreak);
	hold *= smoothstep(0., .25, abs(mine - .5)) * .85 + .15;
	if (letter) {
		vec2 w = texelFetch(uWordPts, at, 0).xy;
		float tall = 1. + spec(.05 + .7 * clamp(w.x / max(uWordWide, .1) + .5, 0., 1.)) * .5 + .08 * uHit;
		T = vec3(w.x, (w.y + uWordBase) * tall - uWordBase, 0.) * uWordSize - vec3(0., .305, 0.);
		// fire crosses the name whenever the sparks let go: in a breakdown, and as they change shape
		float along = clamp(w.x / max(uWordWide, .1) + .5 + (noise(vec3(w * 7., 3.)) - .5) * .5, 0., 1.);
		float burn = smoothstep(along * .7, along * .7 + .3, uApart);
		burn = max(burn, smoothstep(along * .5, along * .5 + .12, uMorph) * (1. - smoothstep(along * .5 + .36, along * .5 + .5, uMorph)));
		// and it always smoulders: sparks lift off the letters, die, and light again where they began
		float life = smoulder(r1, r2);
		burn = max(burn, smoothstep(.45, .55, life));
		if (life > 0. && life < uDt * .4 && uApart < .5) { P.xyz = T; V.xyz = vec3(0.); }
		hold = 1. - .985 * burn;
	}
	float loose = step(.93, r2) * (letter ? 0. : 1.); // a few never settle
	vec3 pos = P.xyz, vel = V.xyz;
	vec3 acc = (T - pos) * 110. * hold * (1. - loose);
	// the air only moves with the music: when it stops, every spark hangs where it is
	float air = uPlay * (.35 + 1.3 * uLoud);
	acc += curl(pos * 2.3 + vec3(0., -uFlow * .11, uFlow * .06)) * ((letter ? .1 : .2 + 1.5 * uMid) + 3. * (1. - hold) + 2.6 * loose) * air;
	acc.y += (1. - hold * (1. - loose)) * (.35 + .5 * r1) * (letter ? 1.8 : 1.) * air;
	acc -= (pos - vec3(0., .05, 0.)) * vec3(.9, .55, .9) * (1. - hold) * (1. - loose) * air; // adrift, but still around the fire
	// a riser winds them into a ring that spins faster and closes in, until the drop lets it all go
	if (uRise > 0. && !letter) {
		float lane = pow(r1, 2.), way = fract(r2 * 7. + r1 * 3.) * 2. * PI + uSpin * (1.25 - .5 * lane);
		vec3 ring = vec3(vec2(cos(way), sin(way)) * mix(.80, .24, uRise) * (1. + lane * (.9 - .7 * uRise) + .25 * spec(.05 + .8 * r2)), 0.);
		acc += (ring + vec3(0., .10 + .06 * uWordOn, 0.) - pos) * (3. + 75. * uRise) * smoothstep(0., .15, uRise) * uPlay;
	}
	float drag = mix(mix(5., 1.3 + 5. * uRise, uPlay), 12., hold * (1. - loose));
	vel += acc * uDt;
	// each kick throws some of them off
	vec3 out_ = normalize(vec3(pos.xy - vec2(0., .1), pos.z + (r1 - .5) * .4) + 1e-4);
	vel += out_ * uThrow * (letter ? .35 : 1.) * (pow(r1, 5.) * 3.2 + .05) * (r2 < .5 ? 1. : .3);
	vel *= exp(-drag * uDt);
	pos += vel * uDt;
	// sparks that drift off come back up from the fire
	if (pos.y > .85 || abs(pos.x) > 1.5 || length(pos) > 2.4) { pos = vec3((r1 - .5) * .5, -.62, (r2 - .5) * .4); vel = vec3(0., .2, 0.); }
	oPos = vec4(pos, letter ? 1. + smoothstep(.01, .22, length(pos - T)) : 0.); // 1 is part of a letter, 2 has burned free of it
	oVel = vec4(vel, mix(V.w, length(vel), .2));
}`;
const EMBER_VERT = COMMON.replace('in vec2 vUv;\nout vec4 o;', '') + SMOULDER + `
uniform sampler2D uPos, uVel; uniform int uSide;
out vec3 vCol; out float vSoft;
void main(){
	ivec2 at = ivec2(gl_VertexID % uSide, gl_VertexID / uSide);
	vec4 P = texelFetch(uPos, at, 0); vec4 V = texelFetch(uVel, at, 0);
	float r = h21(vec2(at) + 3.5), r2 = h21(vec2(at) + 17.5);
	float asp = uRes.x / uRes.y;
	float persp = 1. / (1. - P.z * .32);
	vec2 s = P.xy * persp / uZoom;
	gl_Position = vec4(s.x * 2. / asp, s.y * 2., 0., 1.);
	float heat = clamp(V.w * .9, 0., 1.);
	float size = (.7 + 1.5 * r * r * r) * persp * uRes.y / 620. * (256. / float(uSide)) * (.75 + .3 * uLoud + .6 * uHit + .5 * uDrop);
	gl_PointSize = max(size, 1.);
	float dim = min(size, 1.); dim *= dim;
	vec3 c = mix(uGlow, uLine, smoothstep(.55, 1., r2));
	float letter = step(.5, P.w), loose = letter * (P.w - 1.);
	c = mix(c, uHot, smoothstep(.12, .7, heat) * .85 * (1. - letter));
	// letters glow like coals: brightest at the top, red where a spark has just left
	c = mix(c, mix(mix(uGlow, uLine, .05 + .55 * r2 * r2), uHot, loose * .85), letter);
	float ash = letter * smoothstep(.72, .98, smoulder(h21(vec2(at) + .5), h21(vec2(at.yx) + 91.5)));
	float tw = .6 + .4 * sin(uFlow * (3. + 9. * r) + r2 * 40.);
	vCol = c * dim * tw * (letter > .5 ? mix(.55, .4, loose) * (1. - ash) : mix(.12, .66, smoothstep(.93, 1.08, persp))) * (.34 + .8 * uLoud + .75 * uHit + .5 * uRise + 1.4 * uDrop);
	vSoft = size;
}`;
const EMBER_FRAG = `#version 300 es
precision highp float; in vec3 vCol; in float vSoft; out vec4 o;
void main(){ float d = length(gl_PointCoord - .5) * 2.; o = vec4(vCol * (vSoft < 2. ? 1. : smoothstep(1., .25, d)), 1.); }`;
const EMBER_BACK = `
void main(){
	vec2 p = (vUv - .5) * vec2(uRes.x / uRes.y, 1.) * uZoom;
	vec3 col = uDeep * mix(1., .35, smoothstep(.1, 1., length(p)));
	// firelight from below the frame
	float fl = .35 + 1.3 * uLoud * (.6 + .4 * noise(vec3(uFlow * 2.6, 0., 0.)));
	col += uHot * .16 * exp(-length((p - vec2(0., -.62)) * vec2(.8, 1.4)) * 3.2) * fl * (1. + uHit);
	o = vec4(col, 1.);
}`;
function shapes(side) {
	const n = side * side, r = rng(99);
	const make = (fill) => { const d = new Float32Array(n * 4); for (let i = 0; i < n; i++) d.set(fill(i), i * 4); return d; };
	// the eclipse: a tight bright rim and rays of uneven length
	const RAYS = 170;
	const ray = Array.from({ length: RAYS }, () => 0.10 + 0.95 * r() ** 3);
	const sun = make(() => {
		const a = r() * 6.283;
		if (r() < 0.4) { const d = 0.262 + r() ** 3 * 0.02; return [Math.cos(a) * d, Math.sin(a) * d, (r() - 0.5) * 0.02, 0]; }
		const k = Math.floor(r() * RAYS), b = ((k + (r() - 0.5) * 0.45) / RAYS) * 6.283, d = 0.27 + r() ** 1.7 * 0.36 * ray[k];
		return [Math.cos(b) * d, Math.sin(b) * d, (r() - 0.5) * 0.05, 0];
	});
	const t = acacia(23, 1.25);
	const total = [];
	let sum = 0;
	for (const [a, b, w] of t.branches) total.push((sum += Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) * (0.35 + w * 26)));
	const tree = make(() => {
		const s = 0.78, y0 = -0.44;
		if (r() < 0.42) {
			const x = r() * sum;
			let lo = 0, hi = total.length - 1;
			while (lo < hi) { const m = (lo + hi) >> 1; total[m] < x ? (lo = m + 1) : (hi = m); }
			const [a, b, w] = t.branches[lo], u = r(), th = r() * 6.283, d = w * 0.5;
			return [(a[0] + (b[0] - a[0]) * u + Math.cos(th) * d) * s, (a[1] + (b[1] - a[1]) * u) * s + y0, (a[2] + (b[2] - a[2]) * u + Math.sin(th) * d) * s, 1];
		}
		if (r() < 0.06) { const a = r() * 6.283, d = Math.sqrt(r()) * 0.75; return [Math.cos(a) * d, y0 + (r() - 0.5) * 0.008, Math.sin(a) * d, 1]; }
		const l = t.leaves[Math.floor(r() * t.leaves.length)];
		return [l[0] * s, l[1] * s + y0, l[2] * s, 1];
	});
	const bytes = Uint8Array.from(atob(VAN_POINTS), (c) => c.charCodeAt(0));
	const vp = new Int16Array(bytes.buffer), vn = vp.length / 3;
	const van = make(() => {
		const k = Math.floor(r() * vn) * 3, s = 0.56 / 32000, j = () => (r() - 0.5) * 0.0035;
		return [vp[k] * s + j(), vp[k + 1] * s + j() - 0.06, vp[k + 2] * s + j(), 1];
	});
	// the lake at night: rows of small waves
	const lake = make(() => {
		const row = Math.floor(r() * 34), z = 0.7 - row * 0.062, x = (r() - 0.5) * 2.5;
		return [x, -0.30 + 0.018 * Math.sin(x * 9 + row * 1.7) + 0.012 * Math.sin(x * 21 - row * 2.3), z, 1];
	});
	return { sun, tree, van, lake };
}
function embers(G) {
	const { gl } = G;
	const side = G.small ? 128 : 256;
	const sim = G.program(QUAD, EMBER_SIM), dots = G.program(EMBER_VERT, EMBER_FRAG), back = G.program(QUAD, COMMON + EMBER_BACK);
	const set = shapes(side);
	const order = ['sun', 'van', 'sun', 'tree'];
	const tex = Object.fromEntries(Object.entries(set).map(([k, d]) => [k, G.texture(side, side, gl.RGBA32F, gl.RGBA, gl.FLOAT, d, { filter: gl.NEAREST })]));
	const letters = G.texture(side, side, gl.RG32F, gl.RG, gl.FLOAT, new Float32Array(side * side * 2), { filter: gl.NEAREST });
	let a = G.target(side, side, 'float4', { count: 2 }), b = G.target(side, side, 'float4', { count: 2 });
	// start in place, so the scene is itself from its first frame
	gl.bindTexture(gl.TEXTURE_2D, a.texs[0]);
	gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, side, side, gl.RGBA, gl.FLOAT, set.sun);
	let at = 0, morph = 1, phrase = null, kick = -1, hitWas = 1, wordCanvas = null, spin = 0, whirl = 0, dropSeen = null;
	return {
		/** Which shape the sparks are making, for the thumbnails and tests. */
		show(name) { at = order.indexOf(name); morph = 1; },
		draw(u, target, f, dt) {
			if (G.word.canvas !== wordCanvas) {
				wordCanvas = G.word.canvas;
				gl.bindTexture(gl.TEXTURE_2D, letters);
				gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, side, side, gl.RG, gl.FLOAT, wordPoints(wordCanvas, side * side));
			}
			// a new shape every eight bars, and one on every drop: whatever the fire was, it lands as something else
			const now = Math.floor(f.beat / 32), dropped = dropSeen !== null && f.dropId !== dropSeen;
			dropSeen = f.dropId;
			phrase ??= now;
			if (dropped || (now !== phrase && morph >= 1 && f.brk < 0.3 && !f.rise)) { phrase = now; at = (at + 1) % order.length; morph = dropped ? 1 : 0; }
			morph = Math.min(1, morph + (dt * Math.max(f.play, f.drop)) / 2.6);
			const from = order[(at + order.length - 1) % order.length], to = order[at];
			spin += dt * Math.max(f.play, f.drop) * (0.1 + 0.6 * f.loud + 1.1 * f.hit);
			whirl += dt * f.play * (0.6 + 6 * f.rise * f.rise + 1.5 * f.hit);
			const yaw = (n) => (n === 'van' ? 0.25 + 0.75 * Math.sin(spin * 0.7) : spin * 0.8);
			// every new sound throws some of them, a kick the most
			const jump = Math.max(0, f.hit - hitWas), toss = dropped ? 7 : jump > 0.12 ? jump * u.uReact * (f.kickId !== kick ? 1.7 : 1) : 0;
			hitWas = f.hit;
			kick = f.kickId;
			gl.disable(gl.BLEND);
			b.bind();
			sim.use(u, { uPos: a.texs[0], uVel: a.texs[1], uFrom: tex[morph >= 1 ? to : from], uTo: tex[to], uWordPts: letters, uDt: Math.min(dt, 1 / 30), uMorph: morph, uYaw: yaw(morph >= 1 ? to : from), uYawTo: yaw(to), uThrow: toss, uSpin: whirl });
			G.quad();
			[a, b] = [b, a];
			target.bind();
			back.use(u);
			G.quad();
			gl.enable(gl.BLEND);
			gl.blendFunc(gl.ONE, gl.ONE);
			dots.use(u, { uPos: a.texs[0], uVel: a.texs[1], uSide: side });
			gl.drawArrays(gl.POINTS, 0, side * side);
			gl.disable(gl.BLEND);
		}
	};
}

/** An empty sash has no place in a breakdown: it folds shut once its name has been pulled out, and springs open on the drop. */
function weave(G) {
	let sash = null;
	return painted(G, WEAVE, (u, f, dt) => {
		const goal = f.rise > 0 || f.brk > (sash > 0.5 ? 0.6 : 0.4) ? 0 : 1;
		sash = sash === null ? goal : sash + (goal - sash) * (1 - Math.exp(-dt * Math.max(f.play, f.drop) * (goal ? 14 : 3.5)));
		return { uTurns: f.turns, uSash: sash < 0.004 ? 0 : sash };
	});
}

// paint, where a scene has it, is work to do in pieces beforehand; make gets what comes out of it
export const SCENES = [
	{ id: 'totality', name: 'Totality', line: 'The eclipse over the lake, from camp', paint: (G) => paintShore(G.small ? 1024 : 2048), make(G, canvas) { const shore = G.picture(canvas); return painted(G, TOTALITY, () => ({ uShore: shore })); } },
	{ id: 'rift', name: 'Rift', line: 'Flying down the valley, hills made of sound', make: rift },
	{ id: 'weave', name: 'Weave', line: 'Tibeb cloth, every ring stepping to its own sound', make: weave },
	{ id: 'embers', name: 'Embers', line: 'Sparks that build the van, the acacia, the sun', needs: 'float', make: embers },
	{ id: 'mandelbrot', name: 'Mandelbrot', line: 'An endless fall, its lines plucked like strings', steady: true, make: mandelbrot },
	{ id: 'mandelbulb', name: 'Mandelbulb', line: 'The same set in 3D, its folds glowing with the sound', steady: true, make: mandelbulb }
];
