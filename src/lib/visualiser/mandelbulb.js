// @ts-nocheck
// The Mandelbulb scene: the Mandelbrot set's cousin in three dimensions, and a camera that falls into it for ever (plunge.js).
// There are no polygons. The formula itself says how far any point is from the surface, so every ray can step safely
// through the dark until it lands. To keep that quick, one ray goes ahead for every block of pixels, and the picture is
// smoothed over several frames, each looking a fraction of a pixel to the side.
import { COMMON } from './common.glsl.js';
import { QUAD } from './gl.js';
import { LENS, FOOT, LEVELS, ROUNDS } from './plunge.js';

const BLOCK = 6; // rays to a block, each way
const SHARE = 0.5, MOST = 6e5; // rays are sent for this much of the picture's width and height, and no more than this many. The rest is filled in over the next frames
const FAR = 6; // nothing further away than this can be seen

const BULB = `
uniform vec3 uEye, uRight, uUp, uAhead;
uniform vec2 uShake, uRays; // this frame's fraction of a ray's own patch, and how many rays there are across and up
// Where the point in the middle has got to after each round, how space has been turned and stretched around it (see plunge.js),
// and how near to it that is good enough
uniform vec4 uAt[${LEVELS}], uHome; // uHome: the point itself, and the size of the picture
uniform vec4 uSpin; // two turns inside the formula: another shape every time
uniform mat3 uMap[${LEVELS}];
uniform float uGood[${LEVELS}];
const int LEVELS = ${LEVELS}, ROUNDS = ${ROUNDS};
const float LENS = ${LENS.toFixed(2)}, FAR = ${FAR.toFixed(1)};
vec2 sq(vec2 v){ return vec2(v.x * v.x - v.y * v.y, 2. * v.x * v.y); }
// How far q is from the surface, measured in sizes of the picture. Each round raises the point to the eighth power, turns it
// and adds where it began. The first rounds are skipped, as many as this near to the middle can be.
// seen: how near it came on its way to the upright planes, the level one and a ball half as large, and to the middle
int level = 0; // where the last look began. The next one is mostly close by
float bulb(vec3 q, int rounds, out vec4 seen){
	float l = dot(q, q);
	while (level + 1 < LEVELS && l < uGood[level + 1]) level++;
	while (level > 0 && l >= uGood[level]) level--;
	int k = level;
	bool more = k + 1 < LEVELS && uGood[k + 1] > 0.;
	float far = more ? smoothstep(uGood[k + 1], min(6. * uGood[k + 1], uGood[k]), l) : 1.; // passes over from one beginning to the next
	vec3 w = uAt[k].xyz + uMap[k] * q;
	float m = dot(w, w), grow = uAt[k].w;
	seen = vec4(9.);
	for (int i = 0; i < rounds; i++) {
		float out_ = max(length(w.xy), 1e-9);
		vec2 a = sq(sq(sq(vec2(w.z, out_)))), b = sq(sq(sq(w.xy / out_)));
		// near its poles a round stretches space up to eight times as much sideways as along, and rays that do not allow for that
		// jump through the surface and leave crumbs and holes. A part of it is enough, and keeps the finest detail
		float along = m * m * m * sqrt(m);
		grow = 8. * along * sqrt(sqrt(max(1., abs(a.y) / (out_ * along + 1e-20)))) * grow + uHome.w;
		vec3 v = vec3(a.y * b, a.x);
		v.yz = vec2(uSpin.z * v.y - uSpin.w * v.z, uSpin.w * v.y + uSpin.z * v.z);
		w = vec3(uSpin.x * v.x - uSpin.y * v.y, uSpin.y * v.x + uSpin.x * v.y, v.z) + uHome.xyz + q * uHome.w;
		float part = i == ROUNDS - 1 ? 1. - far : 1.;
		if (i == 0 && more) {
			w = mix(uAt[k + 1].xyz + uMap[k + 1] * q, w, far);
			grow = mix(uAt[k + 1].w, grow, far);
			part = far;
		}
		m = dot(w, w);
		seen = min(seen, mix(vec4(9.), vec4(min(abs(w.x), abs(w.y)), abs(w.z), abs(m - .3), m), part));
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
	vec3 d = ray((at / uRays - .5) * vec2(uRes.x / uRes.y, 1.) * uZoom);
	float thick = ${(BLOCK * 0.85).toFixed(1)} * uZoom / (uRays.y * LENS), t = 0.;
	vec4 no;
	for (int i = 0; i < 70 && t < FAR; i++) {
		float h = bulb(uEye + d * t, ROUNDS, no) * .85 - t * thick;
		if (h < t * thick * .5) break; // too close to go on together
		t += h * .95;
	}
	o = vec4(t);
}`;
const LAND = COMMON + BULB + `
uniform sampler2D uStart;
uniform float uTurn;
uniform int uCare;
void main(){
	vec2 at = gl_FragCoord.xy + uShake;
	vec3 d = ray((at / uRays - .5) * vec2(uRes.x / uRes.y, 1.) * uZoom);
	float px = uZoom / (uRes.y * LENS), t = texelFetch(uStart, ivec2(gl_FragCoord.xy) / ${BLOCK}, 0).r, h = 1.;
	// The distance is nearly always understated, so rays take longer steps. One that lands much nearer to the surface than it set out
	// may have jumped through something thin: it goes back to where it knew the way was free, and on from there with care
	float bold = 1.6, went = 0.;
	vec4 seen, no;
	bool hit = false;
	for (int i = 0; i < 120 && t < FAR; i++) {
		h = bulb(uEye + d * t, ROUNDS, seen);
		if (bold > 1. && h < .2 * went) { t -= went * (1. - 1. / bold); bold = .9; continue; }
		if (h < px * t) { hit = true; break; }
		t += went = h * bold;
	}
	vec3 col = uDeep * .55;
	if (hit || t < FAR) {
		vec3 p = uEye + d * t;
		float e = px * t;
		// which way the surface faces
		vec3 n = normalize(vec3(bulb(p + vec3(e, 0., 0.), ROUNDS, no), bulb(p + vec3(0., e, 0.), ROUNDS, no), bulb(p + vec3(0., 0., e), ROUNDS, no)) - h);
		// how closed in it is here, by how near the surface still is a little way out. Each frame looks at other distances
		float luck = fract(52.9829189 * fract(dot(gl_FragCoord.xy + uTurn * 5.588238, vec2(.06711056, .00583715))));
		float shut = 0., share = .72, reach = ((.012 + .008 * t) + e) * exp2(2. * luck);
		for (int i = 0; i < 2; i++) {
			shut += share * max(reach - bulb(p + n * reach, ROUNDS - 2, no), 0.) / reach;
			share *= .5;
			reach *= 5.;
		}
		float open = clamp(1. - shut, 0., 1.);
		// a low light from the side, and the shadows it throws
		vec3 L = normalize(uRight * .75 + uUp * .62 + uAhead * .1);
		float sun = max(dot(n, L), 0.);
		if (sun > 0.) {
			float x = e * 3. + .012, lit = 1., last = 1e9;
			for (int i = 0; i < uCare; i++) {
				// how near the way to the light passes, worked out between the last two steps as well, so few steps leave no bands
				float g = bulb(p + n * e * 2. + L * x, ROUNDS - 2, no), y = g * g / (2. * last);
				lit = min(lit, 7. * sqrt(max(g * g - y * y, 0.)) / max(x - y, 1e-5));
				last = g;
				x += clamp(g, .5 * x, 1.5 * x);
				if (lit < .02 || x > 1.2) break;
			}
			sun *= smoothstep(0., 1., lit);
		}
		// Deep in the folds it is hot, and that heat is the music: the deepest folds are the bass, the outermost the hats
		float deep = sqrt(seen.w), tone = clamp((deep - .3) / .75, 0., 1.), heat = spec(.03 + .8 * tone);
		float vein = exp(-seen.y * 14.), thread = exp(-seen.x * 30.) + .8 * exp(-seen.z * 45.), back = pow(1. - max(dot(n, -d), 0.), 4.);
		vec3 rock = mix(uHot * .2, uLine * .62, smoothstep(.35, 1.05, deep));
		col = rock * uLine * (sun * (1.7 + .5 * uLoud + .7 * uHit) + .06 * open);
		col += (mix(uHot, uGlow, vein) * vein * 1.1 + uHot * (thread * .5 + .4 * smoothstep(.85, .3, deep))) * (.3 + .7 * smoothstep(1.05, .55, deep)) * (.22 + .5 * uLoud + 2.4 * heat + .7 * uHit * (1. - tone));
		col += uGlow * back * .2 * open;
		col = mix(col, uDeep * .55 + mix(uHot, uGlow, .2) * (.006 + .02 * uLoud) * smoothstep(FAR, 2.5, t), 1. - exp(-t * t * .12));
	}
	o = vec4(max(col, 0.), min(t, FAR));
}`;
// Lays this frame over the ones before it, each seen from where the camera is now
const BLEND = COMMON + BULB + `
uniform sampler2D uNew, uOld;
uniform vec3 uWas[4]; // the camera a frame ago: eye, right, up, ahead
uniform float uKeep, uFoot, uCloser; // uCloser: how much smaller the picture was made since
vec3 squeeze(vec3 c){ return c / (1. + max(c.r, max(c.g, c.b))); }
vec4 old(vec2 uv){
	// along smooth curves, or it would grow softer with every frame
	vec2 p = uv * uRes, c = floor(p - .5) + .5, f = p - c;
	vec2 w0 = f * (-.5 + f * (1. - .5 * f)), w1 = 1. + f * f * (-2.5 + 1.5 * f), w2 = f * (.5 + f * (2. - 1.5 * f)), w3 = f * f * (-.5 + .5 * f);
	vec2 w12 = w1 + w2, a = (c - 1.) / uRes, b = (c + w2 / w12) / uRes, d = (c + 2.) / uRes;
	vec4 s = vec4(textureLod(uOld, vec2(b.x, a.y), 0.).rgb, 1.) * w12.x * w0.y + vec4(textureLod(uOld, vec2(a.x, b.y), 0.).rgb, 1.) * w0.x * w12.y + vec4(textureLod(uOld, b, 0.).rgb, 1.) * w12.x * w12.y
		+ vec4(textureLod(uOld, vec2(d.x, b.y), 0.).rgb, 1.) * w3.x * w12.y + vec4(textureLod(uOld, vec2(b.x, d.y), 0.).rgb, 1.) * w12.x * w3.y;
	return vec4(s.rgb / s.w, textureLod(uOld, uv, 0.).a);
}
void main(){
	// the rays that fell nearest to this pixel, and how near they came to its middle
	vec2 here = gl_FragCoord.xy / uRes * uRays, size_ = uRes / uRays;
	ivec2 at = ivec2(here), top = ivec2(uRays) - 1;
	vec3 mid = vec3(0.), soft = vec3(0.), sum = vec3(0.), sum2 = vec3(0.);
	float t = 99., all_ = 0., weight = 0., before = 0., most = 0., least = 1.; // before: how much of this pixel is land in front of the text
	for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
		ivec2 i = at + ivec2(x, y);
		vec4 c = texelFetch(uNew, clamp(i, ivec2(0), top), 0);
		vec3 s = squeeze(c.rgb);
		vec2 off = (vec2(i) + .5 + uShake - here) * size_;
		float w = exp(-dot(off, off) * 2.3) + 1e-5;
		mid += s * w;
		all_ += w;
		float v = exp(-dot(off, off) * .55);
		soft += s * v;
		weight += v;
		sum += s;
		sum2 += s * s;
		t = min(t, c.a);
		float near = step(c.a, uFoot);
		before += near * v;
		most = max(most, near);
		least = min(least, near);
	}
	mid /= all_;
	soft /= weight;
	before /= weight;
	sum /= 9.;
	vec3 wide = sqrt(max(sum2 / 9. - sum * sum, 0.)) * 1.25;
	// where this point was in the last frame
	vec3 p = (uEye + ray((gl_FragCoord.xy / uRes - .5) * vec2(uRes.x / uRes.y, 1.) * uZoom) * t) * uCloser - uWas[0];
	float z = dot(p, uWas[3]);
	vec2 uv = vec2(dot(p, uWas[1]), dot(p, uWas[2])) / max(z, 1e-4) * LENS / (vec2(uRes.x / uRes.y, 1.) * uZoom) + .5;
	float fresh = z > 0. && uv == clamp(uv, 0., 1.) ? mix(1., .16 * min(all_, 1.) + .004, uKeep) : 1.;
	vec4 was = fresh < 1. ? old(uv) : vec4(0.);
	vec3 like = clamp(was.rgb, sum - wide, sum + wide);
	// something that was hidden a moment ago has no past, and what rushes by has little, so those start from the rays around them, softly
	float lost = fresh < 1. ? max(smoothstep(.04, .3, length(was.rgb - like)), .8 * smoothstep(3., 14., length((uv - gl_FragCoord.xy / uRes) * uRes))) : 1.;
	o = vec4(max(mix(like, mix(mid, soft, lost), max(fresh, .5 * lost)), 0.), mix(clamp(was.a, least, most), before, max(fresh, .5 * lost)));
}`;
const SHOW = COMMON + `
const float FOOT = ${FOOT};
uniform sampler2D uPicture, uLand;
void main(){
	vec2 p = (vUv - .5) * vec2(uRes.x / uRes.y, 1.) * uZoom;
	vec4 c = texelFetch(uPicture, ivec2(gl_FragCoord.xy), 0);
	vec3 col = c.rgb / max(1. - max(c.r, max(c.g, c.b)), .02);
	// The letters stand on the land, and what rises in front of their feet hides them. A breakdown burns them away along its folds
	float up = (p.y - FOOT) / uWordSize, grain = .55 * clamp(max(c.r, max(c.g, c.b)) * 1.6, 0., 1.) + .45 * noise(vec3(p * 9., 2.));
	vec2 n = word(p - vec2(0., FOOT + uWordSize * uWordBase)) * smoothstep(-.12, .02, grain - gone() * 1.12);
	float hidden = c.a * smoothstep(.33, .21, up);
	col *= 1. - .8 * clamp(n.y * 2.6, 0., 1.) * (1. - hidden);
	col += mix(uHot, uGlow, .5) * n.y * hidden * (.25 + .3 * uLoud + .4 * uHit); // they light it from behind
	col = mix(col, mix(uGlow, uLine, smoothstep(-.1, .6, up)) * (.85 + .35 * uLoud + .4 * uHit), n.x * (1. - hidden));
	o = vec4(col, 0.);
}`;

export function mandelbulb(G) {
	const { gl } = G;
	const scout = G.program(QUAD, SCOUT), land = G.program(QUAD, LAND), blend = G.program(QUAD, BLEND), show = G.program(QUAD, SHOW);
	const halton = (i, base) => { let f = 1, r = 0; for (; i > 0; i = Math.floor(i / base)) { f /= base; r += f * (i % base); } return r - 0.5; };
	let start, now, kept, next, rays, was = null, before = 0, count = 0, seen = '';
	const scene = {
		busy: true,
		draw(u, target, f) {
			const { w, h } = target, c = f.plunge, v = c.view();
			if (kept?.w !== w || kept.h !== h) {
				[start, now, kept, next].forEach((t) => t?.free());
				const share = Math.min(SHARE, Math.sqrt(MOST / (w * h)));
				rays = [Math.ceil(w * share), Math.ceil(h * share)];
				start = G.target(Math.ceil(rays[0] / BLOCK), Math.ceil(rays[1] / BLOCK), 'color', { filter: gl.NEAREST });
				now = G.target(...rays, 'color', { filter: gl.NEAREST });
				kept = G.target(w, h);
				next = G.target(w, h);
				was = null;
			}
			const here = [...v.eye, ...v.right, ...v.up, ...v.ahead];
			// it takes a few frames for the edges to settle after the last movement
			const same = `${here} ${v.deep}`;
			count = was === null || same !== seen ? 0 : count + 1;
			seen = same;
			scene.busy = count < 24;
			scene.turn = ((scene.turn ?? 0) + 1) % 16;
			const eye = { uEye: v.eye, uRight: v.right, uUp: v.up, uAhead: v.ahead, uAt: v.at, uMap: v.map, uGood: v.good, uSpin: v.spin, uHome: v.home, uRays: rays, uShake: [halton(scene.turn + 1, 2), halton(scene.turn + 1, 3)] };
			start.bind();
			scout.use(u, eye);
			G.quad();
			now.bind();
			land.use(u, eye, { uStart: start.tex, uCare: G.slow || G.small ? 6 : 9, uTurn: scene.turn });
			G.quad();
			next.bind();
			blend.use(u, eye, { uNew: now.tex, uOld: kept.tex, uWas: was ?? here, uCloser: was ? Math.exp(v.deep - before) : 1, uKeep: was ? 1 : 0, uFoot: (c.foot || 0.8) * 0.84 });
			G.quad();
			[kept, next] = [next, kept];
			was = here;
			before = v.deep;
			target.bind();
			show.use(u, { uPicture: kept.tex });
			G.quad();
		}
	};
	return scene;
}
