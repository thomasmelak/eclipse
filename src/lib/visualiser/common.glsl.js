// Shared by every scene: the frame's numbers, noise, the eclipse itself, and the name on screen.
export const COMMON = `#version 300 es
precision highp float;
precision highp sampler2D;
uniform vec2 uRes;
// uHit jumps with every sound that starts, uLoud follows the volume, the rest are slower or one part of the range.
// There is no clock here that runs by itself: uFlow, uTide and uBeat only move while there is music.
uniform float uFlow, uTide, uPlay, uLow, uMid, uHigh, uLevel, uLoud, uHit, uReact, uBeat;
// the story: breakdown, riser (0 to .95, and the drop does the rest), drop, seconds since it, how far the moon is off the sun
uniform float uBreak, uRise, uDrop, uWave, uOpen;
uniform vec3 uDeep, uLine, uGlow, uHot;
uniform sampler2D uSpec, uHist, uWord;
uniform float uZoom, uPy, uHead, uWordOn, uWordSize, uWordBase, uWordWide, uApart;
in vec2 vUv;
out vec4 o;
const float PI = 3.14159265;

float h21(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float h31(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float noise(vec3 p){
	vec3 i = floor(p), f = fract(p);
	f = f * f * f * (f * (f * 6. - 15.) + 10.);
	return mix(
		mix(mix(h31(i), h31(i + vec3(1,0,0)), f.x), mix(h31(i + vec3(0,1,0)), h31(i + vec3(1,1,0)), f.x), f.y),
		mix(mix(h31(i + vec3(0,0,1)), h31(i + vec3(1,0,1)), f.x), mix(h31(i + vec3(0,1,1)), h31(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float fbm(vec3 p){ float s = 0., a = .5; for (int i = 0; i < 4; i++) { s += a * noise(p); p = p * 2.03 + 7.1; a *= .5; } return s / .9375; }

float spec(float x){ return min(texture(uSpec, vec2(x, .5)).r * uReact, 1.3); }
// what the spectrum was, age 0 (now) to 1 (four seconds ago)
float past(float x, float age){ return min(texture(uHist, vec2(x, uHead - age)).r * uReact, 1.3); }
// the same, smoothed into long curves for lines to follow
float drift(float x, float age){ return min(texture(uHist, vec2(x, uHead - age)).g * uReact, 1.3); }
// the way round from the top of a circle to the bottom, the same on both sides, with no corner where the sides meet
float round_(vec2 q){ return .5 - .5 * q.y / max(length(q), 1e-4); }
// a crisp line wherever f crosses a whole number; w is how fast f changes per pixel
float lineAt(float f, float w, float px){ float d = abs(fract(f - .5) - .5) / max(w, 1e-5); return 1. - smoothstep(px * .5, px * .5 + 1., d); }

// letters (x) and their halo (y) at q, measured from the middle of the name
vec2 word(vec2 q){
	vec2 uv = q / (uWordSize * vec2(4., 1.)) + .5;
	if (uWordOn < .003 || uv.x < 0. || uv.x > 1. || uv.y < 0. || uv.y > 1.) return vec2(0.);
	// the mip level is worked out, not left to the graphics card, which guesses wrong along the edge of the rectangle and draws it as a thin frame
	return textureLod(uWord, uv, max(log2(512. / (uWordSize * uPy)), 0.)).rg;
}
// How far the name has left the picture: 0 is all there, 1 is gone. It arrives and leaves in the scene's own way
// (out of the lake, off the loom), and a breakdown takes it apart until the drop.
float gone(){ return 1. - uWordOn * (1. - uApart); }
// the same name standing on the line y = floor_, sinking below it as it goes; only ask above that line
// and each letter stretched by its own part of the spectrum
vec2 standing(vec2 p, float floor_){
	float x = p.x / max(uWordWide * uWordSize, .01) + .5;
	float tall = 1. + spec(.05 + .7 * clamp(x, 0., 1.)) * .42 + .08 * uHit;
	return word(vec2(p.x, floor_ + (p.y - floor_) / tall) - vec2(0., floor_ + uWordSize * (uWordBase - gone() * (uWordBase + .5))));
}

// everything behind the moon goes dark; multiply a background by this before adding the eclipse
float behind(vec2 q, float R){ return smoothstep(R - 1.5 / uPy, R + 1.5 / uPy, length(q)); }

// The eclipse, laid over bg. q is measured from the middle of the sun, R is its radius, and far is how strong its light
// stays away from the rim.
// The moon's place is the music's: over the sun in a groove, off it in a breakdown, sliding back as a riser climbs.
// It comes in from the lower left, so the last of the sun to go is the diamond, upper right, as on the posters.
float hold = 1.; // how much light may linger on this pixel: none on the moon or on land, whose edges have to stay clean
const vec2 AWAY = vec2(-.639, -.769);
vec3 eclipse(vec3 bg, vec2 q, float R, float detail, float far){
	float d = length(q), px = 1.5 / uPy;
	vec2 dir = q / max(d, 1e-4);
	float x = max(d - R, 0.) / R;
	float a = round_(q);
	float s = spec(.03 + .8 * a), whole = 1. - uOpen;
	vec2 m = q - AWAY * R * 1.22 * uOpen;
	float md = length(m), Rm = R * 1.006;
	vec3 col = vec3(0.);
	if (md > Rm - 2. * px) { // nothing below shows through the moon
		// long streamers, bent slightly as they leave the sun
		float bend = .16 * x * sin(dir.x * 3. + dir.y * 2.);
		vec2 dd = mat2(cos(bend), -sin(bend), sin(bend), cos(bend)) * dir;
		float stream = fbm(vec3(dd * 2.6, x * .22 - uFlow * .13));
		stream = smoothstep(.34, .74, stream);
		float fine = noise(vec3(dd * 13., x * .5 - uFlow * .4)) * .6 + (detail > .5 ? noise(vec3(dd * 41., x * .7 - uFlow * .55)) * .4 : 0.);
		fine = mix(.62, smoothstep(.18, .86, fine) * 1.25, .85);
		float reach = .10 + (.25 + .75 * stream) * (.05 + 1.7 * s) + .30 * uHit + .20 * uLoud + 1.1 * uDrop;
		float cor = exp(-x / reach * 1.55) * fine * (.5 + .5 * stream) * (.35 + 1.1 * s);
		cor += .7 * exp(-x * 9.) + .05 / (1. + x * x * 9.);
		cor *= (.30 + .14 * uPlay + .50 * uHit + .34 * uLoud + 1.7 * uDrop) * mix(.12, 1., whole * whole) * mix(1., far, smoothstep(0., .6, x));
		// contour lines ride the spectrum round the sun, each a moment older than the one inside it
		float waves = 0.;
		if (detail > .5 && x < 2.) for (int i = 0; i < 4; i++) {
			float k = float(i), at = .07 + .15 * k + (.45 + .1 * k) * drift(.03 + .8 * a, .008 + .03 * k);
			waves += exp(-abs(x - at) * uPy * R * .5) * (.85 - .18 * k);
		}
		vec3 tint = mix(uLine, uGlow, smoothstep(.0, .22, x));
		tint = mix(tint, uHot, smoothstep(.35, 1.9, x) * .75);
		col = tint * cor * 1.15;
		col += mix(uLine, uGlow, .35) * waves * (.7 * uLoud + .5 * uHit) * whole;
		// the thin red edge of the sun and a few loops of fire standing on it
		float loops = x < .25 ? smoothstep(.62, .8, noise(vec3(dir * 5.5, uFlow * .08))) * (.01 + .22 * uMid) : 0.;
		col += uLine * smoothstep(px * 2.5, 0., abs(d - R) - R * .006) * (.8 + 1.3 * uHit);
		col += uHot * 1.6 * smoothstep(loops + .012, loops * .3, x) * step(.004, loops) * whole;
		// the drop sends one ring of light across the sky
		float shock = uWave * 2.6;
		col += mix(uLine, uGlow, .4) * exp(-abs(x - shock) * (14. / (1. + shock))) * exp(-uWave * 1.5) * 1.3 * step(uWave, 4.);
		col = bg * behind(q, R) + col * step(R - px, d);
		// the sun itself, whenever the moon is not over it. Its lines are the sound too, and it whitens as the riser climbs
		float disc = smoothstep(R + px, R - px, d);
		if (uOpen > .0005) {
			float r = d / R, sound = drift(.03 + .85 * r, .02), lf = r * 8. + sound * 5. - uTide * .55;
			float lines = lineAt(lf, 8. / (uPy * R) * 1.6, 1.3) * detail;
			vec3 face = mix(uHot, uGlow, clamp(.35 + 1.1 * sqrt(max(1. - r * r, 0.)) * (.45 + sound), 0., 1.));
			face = face * (.55 + .9 * sound + .7 * uHit) + uLine * lines * (.35 + 1.1 * sound);
			face = mix(face, vec3(1., .96, .88) * (1.3 + 1.2 * uHit), uRise * uRise);
			col = mix(col, face, disc);
			// daylight round it, going as the moon returns
			col += mix(uGlow, uHot, .4) * exp(-x * 1.7) * (1. - disc) * uOpen * (.10 + .30 * uLoud + .35 * uHit);
		}
	}
	// the moon
	float moon = smoothstep(Rm + px, Rm - px, md);
	hold = 1. - moon;
	float lit = pow(max(dot(m / max(md, 1e-4), -AWAY), 0.), 3.) * smoothstep(Rm * .93, Rm, md);
	col = mix(col, uDeep * .55 * uOpen + mix(uHot, uGlow, .5) * lit * uOpen * .22, moon);
	// the last of the sun, broken into beads by the mountains of the moon
	float last = smoothstep(.22, .03, uOpen) * smoothstep(.0, .02, uOpen);
	if (last > 0.) col += vec3(1., .95, .86) * smoothstep(.42, .72, noise(vec3(dir * 15., floor(uBeat * 4.) * .37))) * last * exp(-abs(d - R) / R * 34.) * pow(max(dot(dir, -AWAY), 0.), 5.) * (1.2 + 3. * uHit);
	// and the diamond
	vec2 dq = (q + R * AWAY) / R;
	float dl = length(dq);
	float flare = (.10 + .12 * uPlay + .8 * uHit) * whole * whole + (1.2 + 2.2 * uHit) * last * uRise + 5. * uDrop;
	float star = .018 / (dl * dl * 6. + .012) + .55 * exp(-abs(dq.y) * 60.) * exp(-abs(dq.x) * 2.6) + .3 * exp(-abs(dq.x) * 70.) * exp(-abs(dq.y) * 4.5);
	return col + mix(uLine, vec3(1.), .5) * star * flare * .8;
}
`;
