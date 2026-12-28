// @ts-nocheck
// The Mandelbulb scene: the Mandelbrot set's cousin in three dimensions, and a camera that flies over it for ever.
// There are no polygons. The formula itself says how far any point is from the surface, so every ray can step safely
// through the dark until it lands. To keep that quick, one ray goes ahead for every block of pixels, and the picture is
// smoothed over several frames, each looking a fraction of a pixel to the side.
import { COMMON } from './common.glsl.js';
import { QUAD } from './gl.js';
import { LENS } from './flight.js';

const BLOCK = 8; // pixels to a block, each way
const FAR = 5; // nothing of it is further away than this

const BULB = `
uniform vec3 uEye, uRight, uUp, uAhead;
uniform vec4 uSpin; // two slow turns inside the formula: the shape is never the same twice
uniform vec2 uShake; // this frame's fraction of a pixel
const float LENS = ${LENS.toFixed(2)}, FAR = ${FAR.toFixed(1)};
vec2 sq(vec2 v){ return vec2(v.x * v.x - v.y * v.y, 2. * v.x * v.y); }
// How far p is from the surface. Each round raises the point to the eighth power, turns it and adds where it began.
// seen: how near it came to the three middle planes, and to the middle
float bulb(vec3 p, int rounds, out vec4 seen){
	vec3 w = p;
	float m = dot(w, w), grow = 1.;
	seen = vec4(9.);
	for (int i = 0; i < rounds; i++) {
		grow = 8. * m * m * m * sqrt(m) * grow + 1.;
		float out_ = max(length(w.xy), 1e-9);
		vec2 a = sq(sq(sq(vec2(w.z, out_)))), b = sq(sq(sq(w.xy / out_)));
		vec3 v = vec3(a.y * b, a.x);
		v.yz = vec2(uSpin.z * v.y - uSpin.w * v.z, uSpin.w * v.y + uSpin.z * v.z);
		w = vec3(uSpin.x * v.x - uSpin.y * v.y, uSpin.y * v.x + uSpin.x * v.y, v.z) + p;
		m = dot(w, w);
		seen = min(seen, vec4(abs(w), m));
		if (m > 64.) break;
	}
	return .25 * log(m) * sqrt(m) / grow;
}
vec3 ray(vec2 p){ return normalize(uAhead * LENS + uRight * p.x + uUp * p.y); }
`;
// one ray for a block of pixels, as thick as the block. It stops where the surface may touch any part of it
const SCOUT = COMMON + BULB + `
void main(){
	vec2 at = (floor(gl_FragCoord.xy) + .5) * ${BLOCK}.;
	vec3 d = ray((at / uRes - .5) * vec2(uRes.x / uRes.y, 1.) * uZoom);
	float thick = ${(BLOCK * 0.75).toFixed(1)} * uZoom / (uRes.y * LENS), t = 0.;
	vec4 no;
	for (int i = 0; i < 70 && t < FAR; i++) {
		float h = bulb(uEye + d * t, 6, no) - t * thick;
		if (h < t * thick * .5) break;
		t += h * .95;
	}
	o = vec4(t);
}`;
const LAND = COMMON + BULB + `
uniform sampler2D uStart;
uniform float uHeight;
uniform int uCare;
void main(){
	vec2 at = gl_FragCoord.xy + uShake;
	vec3 d = ray((at / uRes - .5) * vec2(uRes.x / uRes.y, 1.) * uZoom);
	float px = uZoom / (uRes.y * LENS), t = texelFetch(uStart, ivec2(gl_FragCoord.xy) / ${BLOCK}, 0).r, h = 1.;
	vec4 seen, no;
	bool hit = false;
	for (int i = 0; i < 90 && t < FAR; i++) {
		h = bulb(uEye + d * t, 6, seen);
		if (h < px * t * .6) { hit = true; break; }
		t += h * .95;
	}
	vec3 col = uDeep * .55;
	if (hit || t < FAR) {
		vec3 p = uEye + d * t;
		float e = px * t;
		// which way the surface faces
		vec2 k = vec2(1., -1.);
		vec3 n = normalize(k.xyy * bulb(p + k.xyy * e, 6, no) + k.yyx * bulb(p + k.yyx * e, 6, no) + k.yxy * bulb(p + k.yxy * e, 6, no) + k.xxx * bulb(p + k.xxx * e, 6, no));
		// how closed in it is here, by how near the surface still is a little way out
		float shut = 0., share = .55, reach = .02 * mix(uHeight, t, .5) + e;
		for (int i = 0; i < 3; i++) {
			shut += share * max(reach - bulb(p + n * reach, 5, no), 0.) / reach;
			share *= .62;
			reach *= 4.;
		}
		float open = clamp(1. - shut, 0., 1.);
		// a low light from the side, and the shadows it throws
		vec3 L = normalize(uRight * .75 + uUp * .62 + uAhead * .1);
		float sun = max(dot(n, L), 0.);
		if (sun > 0.) {
			float x = e * 3., lit = 1.;
			for (int i = 0; i < uCare; i++) {
				float g = bulb(p + n * e * 2. + L * x, 5, no);
				lit = min(lit, 9. * g / x);
				x += clamp(g, .05 * uHeight, .6 * uHeight + .1 * x);
				if (lit < .02 || x > 1.2) break;
			}
			sun *= smoothstep(0., 1., lit);
		}
		// Deep in the folds it is hot, and that heat is the music: the deepest folds are the bass, the outermost the hats
		float deep = sqrt(seen.w), tone = clamp((deep - .3) / .75, 0., 1.), heat = spec(.03 + .8 * tone);
		float vein = exp(-seen.z * 14.), thread = exp(-min(seen.x, seen.y) * 30.), back = pow(1. - max(dot(n, -d), 0.), 4.);
		vec3 rock = mix(uHot * .2, uLine * .62, smoothstep(.35, 1.05, deep));
		col = rock * uLine * (sun * (1.7 + .5 * uLoud + .7 * uHit) + .06 * open);
		col += (mix(uHot, uGlow, vein) * vein * 1.1 + uHot * thread * .5) * (.3 + .7 * smoothstep(1.05, .55, deep)) * (.22 + .5 * uLoud + 2.4 * heat + .7 * uHit * (1. - tone));
		col += uGlow * back * .2 * open;
		col = mix(col, uDeep * .55 + mix(uHot, uGlow, .2) * (.006 + .02 * uLoud), 1. - exp(-t * t * .11 / (.05 + uHeight * uHeight)));
	}
	o = vec4(max(col, 0.), min(t, FAR));
}`;
// Lays this frame over the ones before it, each seen from where the camera is now
const BLEND = COMMON + BULB + `
uniform sampler2D uNew, uOld;
uniform vec3 uWas[4]; // the camera a frame ago: eye, right, up, ahead
uniform float uFresh;
vec3 squeeze(vec3 c){ return c / (1. + max(c.r, max(c.g, c.b))); }
vec3 old(vec2 uv){
	// along smooth curves, or it would grow softer with every frame
	vec2 p = uv * uRes, c = floor(p - .5) + .5, f = p - c;
	vec2 w0 = f * (-.5 + f * (1. - .5 * f)), w1 = 1. + f * f * (-2.5 + 1.5 * f), w2 = f * (.5 + f * (2. - 1.5 * f)), w3 = f * f * (-.5 + .5 * f);
	vec2 w12 = w1 + w2, a = (c - 1.) / uRes, b = (c + w2 / w12) / uRes, d = (c + 2.) / uRes;
	vec4 s = vec4(textureLod(uOld, vec2(b.x, a.y), 0.).rgb, 1.) * w12.x * w0.y + vec4(textureLod(uOld, vec2(a.x, b.y), 0.).rgb, 1.) * w0.x * w12.y + vec4(textureLod(uOld, b, 0.).rgb, 1.) * w12.x * w12.y
		+ vec4(textureLod(uOld, vec2(d.x, b.y), 0.).rgb, 1.) * w3.x * w12.y + vec4(textureLod(uOld, vec2(b.x, d.y), 0.).rgb, 1.) * w12.x * w3.y;
	return s.rgb / s.w;
}
void main(){
	ivec2 at = ivec2(gl_FragCoord.xy), top = ivec2(uRes) - 1;
	vec3 mid = vec3(0.), sum = vec3(0.), sum2 = vec3(0.);
	float t = 99., all_ = 0.;
	for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
		vec4 c = texelFetch(uNew, clamp(at + ivec2(x, y), ivec2(0), top), 0);
		vec3 s = squeeze(c.rgb);
		vec2 off = vec2(x, y) - uShake;
		float w = exp(-dot(off, off) * 2.3);
		mid += s * w;
		all_ += w;
		sum += s;
		sum2 += s * s;
		t = min(t, c.a);
	}
	mid /= all_;
	sum /= 9.;
	vec3 wide = sqrt(max(sum2 / 9. - sum * sum, 0.)) * 1.25;
	// where this point was in the last frame
	vec3 p = uEye + ray((gl_FragCoord.xy / uRes - .5) * vec2(uRes.x / uRes.y, 1.) * uZoom) * t - uWas[0];
	float z = dot(p, uWas[3]);
	vec2 uv = vec2(dot(p, uWas[1]), dot(p, uWas[2])) / max(z, 1e-4) * LENS / (vec2(uRes.x / uRes.y, 1.) * uZoom) + .5;
	float fresh = z > 0. && uv == clamp(uv, 0., 1.) ? uFresh : 1.;
	vec3 c = fresh < 1. ? mix(clamp(old(uv), sum - wide, sum + wide), mid, fresh) : mid;
	o = vec4(max(c, 0.), 1.);
}`;
const SHOW = COMMON + `
uniform sampler2D uPicture, uLand;
void main(){
	vec2 p = (vUv - .5) * vec2(uRes.x / uRes.y, 1.) * uZoom;
	vec3 c = texelFetch(uPicture, ivec2(gl_FragCoord.xy), 0).rgb;
	vec3 col = c / max(1. - max(c.r, max(c.g, c.b)), .02);
	// the letters stand low in the picture, cut from the same rock, and a breakdown eats them away along its folds
	float grain = .55 * clamp(max(c.r, max(c.g, c.b)) * 1.6, 0., 1.) + .45 * noise(vec3(p * 9., 2.));
	vec2 n = word(p - vec2(0., -.335 + uWordSize * uWordBase)) * smoothstep(-.12, .02, grain - gone() * 1.12);
	col *= 1. - .85 * clamp(n.y * 2.6, 0., 1.);
	col = mix(col, mix(uGlow, uLine, .5) * (.85 + .35 * uLoud + .4 * uHit), n.x);
	o = vec4(col, 0.);
}`;

export function mandelbulb(G) {
	const { gl } = G;
	const scout = G.program(QUAD, SCOUT), land = G.program(QUAD, LAND), blend = G.program(QUAD, BLEND), show = G.program(QUAD, SHOW);
	const halton = (i, base) => { let f = 1, r = 0; for (; i > 0; i = Math.floor(i / base)) { f /= base; r += f * (i % base); } return r - 0.5; };
	let start, now, kept, next, was = null, count = 0, seen = '';
	const scene = {
		busy: true,
		draw(u, target, f) {
			const { w, h } = target, c = f.flight;
			if (now?.w !== w || now.h !== h) {
				[start, now, kept, next].forEach((t) => t?.free());
				start = G.target(Math.ceil(w / BLOCK), Math.ceil(h / BLOCK), 'color', { filter: gl.NEAREST });
				now = G.target(w, h, 'color', { filter: gl.NEAREST });
				kept = G.target(w, h);
				next = G.target(w, h);
				was = null;
			}
			const here = [...c.eye, ...c.right, ...c.up, ...c.ahead];
			// it takes a few frames for the edges to settle after the last movement
			const same = `${here}`;
			count = was === null || same !== seen ? 0 : count + 1;
			seen = same;
			scene.busy = count < 24;
			scene.turn = ((scene.turn ?? 0) + 1) % 16;
			const eye = { uEye: c.eye, uRight: c.right, uUp: c.up, uAhead: c.ahead, uSpin: c.spin, uShake: [halton(scene.turn + 1, 2), halton(scene.turn + 1, 3)], uHeight: c.height };
			start.bind();
			scout.use(u, eye);
			G.quad();
			now.bind();
			land.use(u, eye, { uStart: start.tex, uCare: G.slow || G.small ? 8 : 16 });
			G.quad();
			next.bind();
			blend.use(u, eye, { uNew: now.tex, uOld: kept.tex, uWas: was ?? here, uFresh: was ? 0.1 : 1 });
			G.quad();
			[kept, next] = [next, kept];
			was = here;
			target.bind();
			show.use(u, { uPicture: kept.tex });
			G.quad();
		}
	};
	return scene;
}
