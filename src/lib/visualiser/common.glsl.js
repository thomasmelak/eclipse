// Shared by every scene: the frame's numbers, noise, the eclipse itself, and the name on screen.
export const COMMON = `#version 300 es
precision highp float;
precision highp sampler2D;
uniform vec2 uRes;
uniform float uTime, uFlow, uLow, uMid, uHigh, uLevel, uKick, uBeat, uDrop, uBreak;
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

float spec(float x){ return texture(uSpec, vec2(x, .5)).r; }
// what the spectrum was, age 0 (now) to 1 (four seconds ago)
float past(float x, float age){ return texture(uHist, vec2(x, uHead - age)).r; }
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
vec2 standing(vec2 p, float floor_){ return word(p - vec2(0., floor_ + uWordSize * (uWordBase - gone() * (uWordBase + .5)))); }

// everything behind the moon goes dark; multiply a background by this before adding the eclipse
float behind(vec2 q, float R){ return smoothstep(R - 1.5 / uPy, R + 1.5 / uPy, length(q)); }

// Total eclipse. q is measured from the middle of the moon, R is its radius.
// In a breakdown the moon slides off and a blade of sun appears; on the drop it slams back and the diamond flares.
vec3 eclipse(vec2 q, float R, float detail){
	float d = length(q);
	vec2 dir = q / max(d, 1e-4);
	float x = max(d - R, 0.) / R;
	float a = abs(atan(q.x, q.y)) / PI;
	float s = spec(.03 + .8 * a);
	// long streamers, bent slightly as they leave the sun
	float bend = .16 * x * sin(dir.x * 3. + dir.y * 2.);
	vec2 dd = mat2(cos(bend), -sin(bend), sin(bend), cos(bend)) * dir;
	float stream = fbm(vec3(dd * 2.6, x * .22 - uFlow * .10));
	stream = smoothstep(.34, .74, stream);
	float fine = noise(vec3(dd * 13., x * .5 - uFlow * .35)) * .6 + noise(vec3(dd * 41., x * .7 - uFlow * .5)) * .4 * detail;
	fine = mix(.62, smoothstep(.18, .86, fine) * 1.25, .85);
	float reach = .20 + .85 * stream * (.45 + .9 * s) + .22 * uKick * uLow + .7 * uDrop;
	float cor = exp(-x / reach * 1.55) * fine * (.55 + .5 * stream) * (.75 + .5 * s);
	cor += .75 * exp(-x * 9.) + .05 / (1. + x * x * 9.);
	cor *= (.85 + .55 * uKick * uLow + 1.6 * uDrop) * (1. - .55 * uBreak);
	vec3 tint = mix(uLine, uGlow, smoothstep(.0, .22, x));
	tint = mix(tint, uHot, smoothstep(.35, 1.9, x) * .75);
	vec3 col = tint * cor * 1.15;
	// the thin red edge of the sun and a few loops of fire standing on it
	float px = 1.5 / uPy;
	float loops = smoothstep(.62, .8, noise(vec3(dir * 5.5, uFlow * .06))) * (.03 + .09 * uMid);
	float rim = smoothstep(px * 2.5, 0., abs(d - R) - R * .006);
	col += uLine * rim * (1.1 + uKick * uLow) * (1. - .5 * uBreak);
	col += uHot * 1.6 * smoothstep(loops + .012, loops * .3, x) * step(R, d) * step(.004, loops) * (1. - uBreak);
	// moon
	float moon = smoothstep(R + px, R - px, d);
	col *= 1. - moon;
	if (uBreak > .002) {
		vec2 slide = normalize(vec2(-.86, -.5)) * R * .52 * smoothstep(0., 1., uBreak);
		float face = smoothstep(R * .985 + px, R * .985 - px, d);
		float cover = smoothstep(R * 1.01 - px, R * 1.01 + px, length(q - slide));
		col += mix(uGlow, vec3(1., .97, .9), .75) * face * cover * 3.2;
	}
	// the diamond, upper right, as on the posters
	vec2 dq = (q - R * normalize(vec2(.64, .77))) / R;
	float dl = length(dq);
	float flare = (.30 + .75 * uKick * uLow + 4.5 * uDrop) * (1. - uBreak);
	float star = .018 / (dl * dl * 6. + .012) + .55 * exp(-abs(dq.y) * 60.) * exp(-abs(dq.x) * 2.6) + .3 * exp(-abs(dq.x) * 70.) * exp(-abs(dq.y) * 4.5);
	col += mix(uLine, vec3(1.), .5) * star * flare * .8;
	return col;
}
`;
