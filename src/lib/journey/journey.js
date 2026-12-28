// @ts-nocheck
// The road from Addis to Langano, seen from the side, drawn as contour lines.
// Everything except the bus is sliced by horizontal lines in world height (a topo map you can drive through).
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ConvexGeometry } from 'three/examples/jsm/geometries/ConvexGeometry.js';
import { createBus, driveBus } from './bus.js';
import { loadCamperVan } from './camper-van.js';
import { createParty } from './party.js';

export const ROAD_LENGTH = 900;
const L = ROAD_LENGTH;
const LANE_Z = 1.7;
const INK = new THREE.Color('#0b0b0a');
const BONE = new THREE.Color('#ece6d9');
const GOLD = new THREE.Color('#e3bf7a');
const FOG = new THREE.Color('#121211');
// light mode is its own drawing, not a negative: warm paper, ink lines, ochre in place of gold
const PAPER = new THREE.Color('#ebe5d8');
const INKL = new THREE.Color('#1b1a17');
const OCHRE = new THREE.Color('#8a6424');
const KEY = new THREE.Vector3(0.35, 0.75, 0.55).normalize();
const MOON = new THREE.Vector3(0.42, 0.2, -1).normalize();

// ------------------------------------------------------------ noise
function rng(seed) {
	return () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
}
function hash(x, y) {
	const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
	return s - Math.floor(s);
}
function vnoise(x, y) {
	const xi = Math.floor(x), yi = Math.floor(y);
	const xf = x - xi, yf = y - yi;
	const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
	const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
	return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x, y, oct = 5) {
	let s = 0, a = 0.5, f = 1, n = 0;
	for (let i = 0; i < oct; i++) {
		s += a * vnoise(x * f, y * f);
		n += a;
		a *= 0.5;
		f *= 2.03;
	}
	return s / n;
}
/** Rests every few milliseconds, so building the world never holds up a tap or a scroll. */
const nextTurn = () => (globalThis.scheduler?.yield ? scheduler.yield() : new Promise((go) => { const c = new MessageChannel(); c.port1.onmessage = go; c.port2.postMessage(0); }));
function pacer(signal, ms = 5) {
	let since = performance.now();
	const tired = () => performance.now() - since > ms;
	async function breathe() {
		await nextTurn();
		signal?.throwIfAborted();
		since = performance.now();
	}
	return { tired, breathe, pause: () => (tired() ? breathe() : undefined) };
}
/** What computeVertexNormals does, but with pauses, for the big sheets of land. */
export async function shade(geometry, pause) {
	const pos = geometry.attributes.position.array, idx = geometry.index.array, out = geometry.attributes.normal.array.fill(0);
	for (let i = 0; i < idx.length; i += 3) {
		if (i % 6144 === 0) await pause();
		const a = idx[i] * 3, b = idx[i + 1] * 3, c = idx[i + 2] * 3;
		const ux = pos[c] - pos[b], uy = pos[c + 1] - pos[b + 1], uz = pos[c + 2] - pos[b + 2];
		const vx = pos[a] - pos[b], vy = pos[a + 1] - pos[b + 1], vz = pos[a + 2] - pos[b + 2];
		const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
		out[a] += x; out[a + 1] += y; out[a + 2] += z;
		out[b] += x; out[b + 1] += y; out[b + 2] += z;
		out[c] += x; out[c + 1] += y; out[c + 2] += z;
	}
	for (let i = 0; i < out.length; i += 3) {
		if (i % 12288 === 0) await pause();
		const l = Math.hypot(out[i], out[i + 1], out[i + 2]) || 1;
		out[i] /= l; out[i + 1] /= l; out[i + 2] /= l;
	}
}
const ss = THREE.MathUtils.smoothstep;
const clamp = THREE.MathUtils.clamp;

// ------------------------------------------------------------ the land
// Real-ish profile: Addis sits high (about 2,350 m), the road drops into the Rift to the lakes (about 1,600 m).
const PROFILE = [
	[-200, 13], [20, 13], [70, 12.4], [130, 9.5], [190, 6.5], [252, 4.6], [330, 3.2], [400, 2.4], [468, 1.9],
	[560, 1.5], [666, 1.2], [760, 1.0], [860, 1.6], [905, 2.4], [1200, 2.4]
];
function profile(x) {
	for (let i = 1; i < PROFILE.length; i++) {
		const [x1, y1] = PROFILE[i];
		if (x <= x1) {
			const [x0, y0] = PROFILE[i - 1];
			const t = (x - x0) / (x1 - x0);
			return y0 + (y1 - y0) * (0.5 - 0.5 * Math.cos(Math.PI * t));
		}
	}
	return PROFILE[PROFILE.length - 1][1];
}
export function roadY(x) {
	const town = Math.min(1, Math.abs(x - 0) / 60);
	return profile(x) + (0.35 * Math.sin(x * 0.029) + 0.22 * Math.sin(x * 0.083 + 1)) * town;
}
const LAKES = [
	{ id: 'ziway', cx: 712, cz: -78, rx: 92, rz: 48, level: () => profile(712) - 0.9, edge: 0.18 },
	{ id: 'langano', cx: 1060, cz: -168, rx: 330, rz: 156, level: () => profile(760) - 0.6, edge: 0.05 }
];
function ellipse(l, x, z, grow = 1) {
	const dx = (x - l.cx) / (l.rx * grow), dz = (z - l.cz) / (l.rz * grow);
	return Math.sqrt(dx * dx + dz * dz);
}
function lakeMask(l, x, z) {
	const away = ellipse(l, x, z);
	if (away > 1.09) return 0; // further out than the shore ever wanders
	const wob = (vnoise(x * 0.05, z * 0.05) - 0.5) * 0.18;
	return 1 - ss(away + wob, 1 - l.edge, 1);
}
const CAMP = { x: 902, z: -5, r: 34 };

export function heightAt(x, z) {
	const r = roadY(x);
	let h;
	if (z < 0) {
		const t = ss(-z, 6, 16);
		let near = 0;
		for (const l of LAKES) near = Math.max(near, 1 - ss(ellipse(l, x, z, 1.9), 0.9, 1.4));
		const mount = 0.3 + 0.7 * ss(x, 40, 520); // the land opens up gradually toward the Rift
		const ridged = t > 0 ? 1 - Math.abs(2 * fbm(x * 0.011 + 3, z * 0.016, 5) - 1) : 0;
		const amp = (2.4 + 13 * ss(-z, 14, 90)) * mount * (1 - 0.8 * near);
		const wall = ss(-z, 95, 150) * (1 - near), shore = ss(-z, 325, 380) * ss(x, 700, 900);
		const escarp = (wall && wall * (16 + 10 * fbm(x * 0.006, 1.3, 3)) * (0.35 + 0.65 * ss(x, 60, 420))) // no walls of hill running down into the lakes
			// and the mountains on the far side of Langano, beyond the open water
			+ (shore && shore * (14 + 12 * fbm(x * 0.01, 4.1, 3)));
		h = r - 0.08 + t * (ridged * ridged * amp + escarp) + (t < 1 ? (1 - t) * (vnoise(x * 0.2, z * 0.3) - 0.5) * 0.25 * ss(-z, 4.5, 6) : 0);
	} else {
		const t = ss(z, 5.5, 22);
		h = r - 0.08 - t * 2.2 + (fbm(x * 0.08, z * 0.12, 3) - 0.5) * 1.1 * ss(z, 6, 11);
	}
	// shallow ditches either side of the road
	h -= 0.35 * (ss(Math.abs(z), 4.6, 5.3) - ss(Math.abs(z), 5.3, 6.4));
	// the camp sits on a low bluff, the lake drops away beneath it
	const camp = 1 - ss(Math.hypot((x - CAMP.x) * 0.8, z - CAMP.z), CAMP.r * 0.4, CAMP.r);
	h += camp * 1.0 * ss(-z, 6, 11);
	for (const l of LAKES) {
		const m = lakeMask(l, x, z);
		if (m > 0) h = THREE.MathUtils.lerp(h, l.level() - 2.5, m);
	}
	return h;
}

// ------------------------------------------------------------ materials
const SHARED = {
	uKey: { value: KEY },
	uMoon: { value: MOON },
	uInk: { value: INK },
	uBone: { value: BONE },
	uGold: { value: GOLD },
	uFog: { value: FOG },
	uLight: { value: 0 },
	uPaper: { value: PAPER },
	uInkL: { value: INKL },
	uOchre: { value: OCHRE },
	uTime: { value: 0 },
	uMoonR: { value: 0.05 },
	uReveal: { value: 0 },
	uEnergy: { value: 0 },
	uKick: { value: 0 },
	uPhase: { value: 0 },
	uBus: { value: new THREE.Vector3() }
};
const VERT = /* glsl */ `
	varying vec3 vW; varying vec3 vN;
	void main(){
		mat4 m = modelMatrix;
		#ifdef USE_INSTANCING
			m = m * instanceMatrix;
		#endif
		vec4 w = m * vec4(position, 1.);
		vW = w.xyz;
		vN = normalize(mat3(m) * normal);
		gl_Position = projectionMatrix * viewMatrix * w;
	}`;
const LINES = /* glsl */ `
	float contour(float h, float width){
		float w = fwidth(h);
		float d = abs(fract(h - .5) - .5);
		return 1. - smoothstep(w * width * .5, w * width * .5 + w, d);
	}`;
function contourMaterial({ density = 6, index = 5, fill = 1, line = 1, rim = 0.35, near = 60, far = 260, glow = 0, tint = null, tintL = null } = {}) {
	return new THREE.ShaderMaterial({
		uniforms: {
			...SHARED,
			uDensity: { value: density },
			uIndex: { value: index },
			uFill: { value: fill },
			uLine: { value: line },
			uRim: { value: rim },
			uNear: { value: near },
			uFar: { value: far },
			uGlow: { value: glow },
			uTint: { value: new THREE.Color(tint || '#000000') },
			uTintL: { value: new THREE.Color(tintL || '#000000') },
			uTintAmt: { value: tint ? 1 : 0 }
		},
		vertexShader: VERT,
		fragmentShader: /* glsl */ `
			uniform vec3 uKey, uMoon, uInk, uBone, uGold, uFog;
			uniform float uDensity, uIndex, uFill, uLine, uRim, uNear, uFar, uGlow, uReveal, uTime, uEnergy, uKick, uPhase;
			uniform vec3 uBus;
			uniform float uLight; uniform vec3 uPaper, uInkL, uOchre;
			uniform vec3 uTint, uTintL; uniform float uTintAmt;
			varying vec3 vW; varying vec3 vN;
			${LINES}
			void main(){
				vec3 N = normalize(vN);
				if (!gl_FrontFacing) N = -N;
				vec3 V = normalize(cameraPosition - vW);
				float lam = max(dot(N, uKey), 0.);
				float h = vW.y * uDensity;
				float l1 = contour(h, 1.0);
				float l5 = contour(h / uIndex, 1.7);
				float crowd = clamp(fwidth(h) * 2.2, 0., 1.);
				float lines = mix(max(l1 * .5, l5), .16, crowd);
				float back = pow(max(dot(-V, uMoon), 0.), 6.);
				float rim = pow(1. - abs(dot(N, V)), 3.5) * uRim * (.35 + back * .4);
				vec3 col = uInk * uFill * (.8 + lam * .7);
				// with sound on the lines breathe with the kick: they dim between beats and flare on each one
				// (only brightness changes; nothing moves or scales)
				float pulse = mix(1., .45 + 1.15 * uKick, uEnergy);
				// a tinted material (the acacias) draws its lines in its own colour and carries a little of it in the fill
				vec3 lineCol = mix(uBone, uTint, uTintAmt);
				col = mix(col, uTint * (.10 + lam * .16), uTintAmt * .5);
				col += lineCol * lines * (.4 + .6 * lam) * uLine * pulse; // lines read from any side, since the camera now circles the van
				float ring = 0.;
				col += uBone * rim;
				col += uGold * uGlow;
				float d = length(vW - cameraPosition);
				float rr = uReveal * uReveal * 950.; float shown = 1. - smoothstep(rr - 60., rr - 10., d);
				col *= mix(.0, 1., shown);
				col = mix(col, uFog, smoothstep(uNear, uFar, d) * shown);
				if (uLight > .5) {
					// paper shaded by the key light, ink lines, a pencil edge on silhouettes
					float fog = smoothstep(uNear, uFar, d);
					vec3 paper = uPaper * (.88 + lam * .16) * mix(1., .95, uFill * (1. - lam));
					paper = mix(paper, mix(paper, uTintL, .12 + lam * .04), uTintAmt);
					vec3 ink = mix(uInkL, uTintL, uTintAmt);
					vec3 lc = mix(paper, ink, clamp(lines * (.62 + .38 * lam) * uLine * (1.05 - fog * .75) * pulse, 0., .95));
					lc = mix(lc, uInkL, clamp(pow(1. - abs(dot(N, V)), 3.) * uRim * .9, 0., .6));
					lc = mix(lc, uOchre, clamp(lines * ring * 1.4 + uGlow * 4., 0., .9));
					lc = mix(lc, uPaper * .97, fog * .7);
					col = mix(uPaper, lc, shown);
				}
				gl_FragColor = vec4(col, 1.);
			}`
	});
}

function skyMaterial() {
	return new THREE.ShaderMaterial({
		side: THREE.BackSide,
		depthWrite: false,
		uniforms: SHARED,
		vertexShader: /* glsl */ `varying vec3 vDir;
			void main(){ vDir = normalize((modelMatrix * vec4(position, 1.)).xyz - cameraPosition); gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.); }`,
		fragmentShader: /* glsl */ `
			uniform vec3 uMoon, uBone, uGold, uFog; uniform float uTime, uMoonR, uEnergy, uReveal, uKick;
			uniform float uLight; uniform vec3 uPaper, uInkL, uOchre;
			varying vec3 vDir;
			float hash3(vec3 p){ return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
			void main(){
				vec3 dir = normalize(vDir);
				float d = acos(clamp(dot(dir, uMoon), -1., 1.));
				float e = dir.y;
				float R = uMoonR;
				vec3 col = mix(uFog * 1.15, vec3(.014, .02, .038), smoothstep(-.02, .45, e)); // a night sky with a hint of blue
				// faint rings around the moon, the contour idea carried into the sky
				float f = d * 120. - uTime * (.4 + 1.6 * uEnergy);
				float w = fwidth(f);
				float ring = 1. - smoothstep(w * .5, w * 1.5, abs(fract(f) - .5) - .0);
				ring = 1. - smoothstep(0., w * 1.2, abs(fract(f) - .5) - .5 + w);
				col += uBone * ring * (.07 + .1 * uEnergy) * uReveal * smoothstep(.9, R * 1.5, d) * smoothstep(-.02, .05, e);
				// stars
				vec3 c = floor(dir * 420.);
				float s = hash3(c);
				col += uBone * step(.9965, s) * (s - .9965) * 220. * smoothstep(.02, .3, e) * smoothstep(R * 2., R * 6., d);
				// corona and the moon
				float beat = uKick * uEnergy;
				col += uGold * (.1 + .12 * beat) * exp(-max(d - R, 0.) * (18. - 8. * beat));
				col += uGold * .55 * exp(-abs(d - R) * (220. - 40. * beat));
				col = mix(col, vec3(.004), smoothstep(R, R - .0015, d));
				col = mix(col, uBone, smoothstep(R + .0022, R + .0006, d) * smoothstep(R - .0018, R, d) * .85);
				if (uLight > .5) {
					// a pale day sky and a black disc: the eclipse itself, with an ochre corona
					vec3 sc = mix(uPaper * 1.01, uPaper * vec3(.9, .9, .88), smoothstep(0., .6, e));
					sc = mix(sc, uInkL, ring * (.1 + .12 * uEnergy) * uReveal * smoothstep(.9, R * 1.5, d) * smoothstep(-.02, .05, e));
					// by day the disc is the sun: a white-hot face, a warm halo and a fine ink edge
					vec3 sunHot = vec3(1., .985, .95);
					sc = mix(sc, uOchre * 1.25, clamp((.22 + .15 * beat) * exp(-max(d - R, 0.) * (9. - 4. * beat)), 0., .5));
					sc = mix(sc, vec3(1., .96, .86), clamp(.8 * exp(-max(d - R, 0.) * 40.), 0., .8));
					sc = mix(sc, sunHot, smoothstep(R + .0006, R - .001, d));
					sc = mix(sc, uOchre * .75, smoothstep(R + .0024, R + .0008, d) * smoothstep(R - .0004, R + .0008, d) * .9);
					col = sc;
				}
				gl_FragColor = vec4(col, 1.);
			}`
	});
}

function waterMaterial() {
	return new THREE.ShaderMaterial({
		uniforms: SHARED,
		vertexShader: VERT,
		fragmentShader: /* glsl */ `
			uniform vec3 uMoon, uBone, uGold, uFog, uInk; uniform float uTime, uEnergy, uReveal, uKick;
			uniform float uLight; uniform vec3 uPaper, uInkL, uOchre;
			varying vec3 vW; varying vec3 vN;
			${LINES}
			void main(){
				vec3 V = normalize(cameraPosition - vW);
				float wave = sin(vW.x * .11 + sin(vW.z * .21 + uTime * .5) * 1.7 + uTime * .9) * .6 + sin(vW.x * .043 - vW.z * .05 + uTime * .35) * .9;
				float rip = contour(vW.z * .9 + wave, 1.0);
				vec3 n = normalize(vec3(sin(vW.x * .7 + uTime * 1.3) * .03, 1., sin(vW.z * 1.9 + vW.x * .2 + uTime * 2.1) * .11 + sin(vW.z * 4.3 - uTime * 3.) * .03));
				vec3 r = reflect(-V, n);
				float glint = smoothstep(.985, 1., dot(r, uMoon));
				float dist = length(vW - cameraPosition);
				// Langano's water is famously brown: keep a hint of that warm silt, not fog grey
				vec3 col = vec3(.07, .044, .024);
				col += mix(uBone, vec3(.88, .64, .42), .5) * rip * .2 * smoothstep(420., 30., dist);
				float beat = uKick * uEnergy;
				col += uGold * glint * (.16 + rip * .7 + beat * .5);
				col += uBone * rip * beat * .08;
				col *= uReveal;
				col = mix(col, vec3(.15, .14, .135), smoothstep(160., 720., dist) * .85); // the warm tint fades to grey toward the horizon
				if (uLight > .5) {
					vec3 wc = uPaper * vec3(.80, .71, .60);
					wc = mix(wc, uInkL, rip * .55 * smoothstep(320., 30., dist));
					wc = mix(wc, uOchre, clamp(glint * (.4 + rip * .6 + beat * .5), 0., .85));
					wc = mix(uPaper, wc, uReveal);
					col = mix(wc, uPaper * vec3(.84, .83, .81), smoothstep(160., 720., dist) * .8);
				}
				gl_FragColor = vec4(col, 1.);
			}`
	});
}

function roadMaterial() {
	return new THREE.ShaderMaterial({
		uniforms: SHARED,
		vertexShader: /* glsl */ `varying vec3 vW; varying vec2 vUv;
			void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
		fragmentShader: /* glsl */ `
			uniform vec3 uBone, uFog; varying vec3 vW; varying vec2 vUv;
			uniform float uLight; uniform vec3 uPaper, uInkL, uOchre;
			void main(){
				float z = vW.z;
				float aw = fwidth(z);
				float edge = 1. - smoothstep(.06, .06 + aw, abs(abs(z) - 3.55));
				float dash = step(.5, fract(vW.x / 6.)) * (1. - smoothstep(.07, .07 + aw, abs(z)));
				float grain = fract(sin(dot(floor(vW.xz * 6.), vec2(12.9, 78.2))) * 43758.5);
				vec3 col = vec3(.11 + grain * .02);
				col += uBone * (edge * .55 + dash * .7);
				float d = length(vW - cameraPosition);
				col = mix(col, uFog, smoothstep(60., 260., d));
				if (uLight > .5) {
					vec3 rc = mix(uInkL, uPaper, .38 + grain * .05);
					rc = mix(rc, uPaper, edge * .8 + dash * .9);
					col = mix(rc, uPaper * .97, smoothstep(60., 260., d));
				}
				gl_FragColor = vec4(col, 1.);
			}`
	});
}

// ------------------------------------------------------------ props
function acaciaGeometry(random) {
	// A flat-topped umbrella thorn: a trunk that forks low, limbs that fan outwards, a thin layered crown.
	const wood = [];
	const crown = [];
	const h = 2.2 + random() * 1.4;
	const lean = (random() - 0.5) * 0.3;
	const top = new THREE.Vector3(lean * h, h, 0);
	const addLimb = (a, b, r0, r1) => {
		const dir = new THREE.Vector3().subVectors(b, a);
		const len = dir.length();
		const g = new THREE.CylinderGeometry(r1, r0, len, 7, 1);
		g.translate(0, len / 2, 0);
		g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize()));
		g.translate(a.x, a.y, a.z);
		wood.push(g);
	};
	addLimb(new THREE.Vector3(), top, 0.17, 0.11);
	const span = 2.6 + random() * 1.8;
	const crownY = h + 1.3 + random() * 0.8;
	const limbs = 3 + Math.floor(random() * 3);
	for (let i = 0; i < limbs; i++) {
		const a = (i / limbs) * Math.PI * 2 + random() * 0.8;
		const reach = span * (0.55 + random() * 0.45);
		const mid = new THREE.Vector3(top.x + Math.cos(a) * reach * 0.45, h + (crownY - h) * 0.55, Math.sin(a) * reach * 0.45);
		addLimb(top, mid, 0.1, 0.07);
		const forks = 2 + Math.floor(random() * 2);
		for (let k = 0; k < forks; k++) {
			const b = a + (random() - 0.5) * 1.1;
			const r2 = reach * (0.75 + random() * 0.35);
			const tip = new THREE.Vector3(top.x + Math.cos(b) * r2, crownY - 0.15 + random() * 0.25, Math.sin(b) * r2);
			addLimb(mid, tip, 0.06, 0.025);
			// crown pads: wide, thin, overlapping
			const pads = 3 + Math.floor(random() * 3);
			for (let j = 0; j < pads; j++) {
				const s = 0.7 + random() * 0.8;
				const pad = new THREE.IcosahedronGeometry(1, 2);
				pad.scale(s * (1.1 + random() * 0.6), 0.16 + random() * 0.1, s);
				pad.translate(tip.x + (random() - 0.5) * 1.3, tip.y + 0.1 + random() * 0.25, tip.z + (random() - 0.5) * 1.3);
				crown.push(pad);
			}
		}
	}
	// a broad single canopy layer ties the pads together into the classic table top
	const sheet = new THREE.IcosahedronGeometry(1, 3);
	sheet.scale(span * 0.95, 0.14, span * 0.8);
	sheet.translate(top.x, crownY + 0.12, 0);
	crown.push(sheet);
	const strip = (g) => {
		const n = g.toNonIndexed ? (g.index ? g.toNonIndexed() : g) : g;
		for (const k of Object.keys(n.attributes)) if (k !== 'position' && k !== 'normal') n.deleteAttribute(k);
		return n;
	};
	return mergeGeometries([...wood.map(strip), ...crown.map(strip)]);
}

function ridgeTentGeometry() {
	const len = 2.3, half = 0.9, hgt = 1.25;
	const shape = new THREE.Shape();
	shape.moveTo(-half, 0);
	shape.quadraticCurveTo(-half * 0.45, hgt * 0.55, 0, hgt);
	shape.quadraticCurveTo(half * 0.45, hgt * 0.55, half, 0);
	shape.lineTo(-half, 0);
	const g = new THREE.ExtrudeGeometry(shape, { depth: len, bevelEnabled: false, curveSegments: 10 });
	g.translate(0, 0, -len / 2);
	g.rotateY(Math.PI / 2);
	return g;
}
function bellTentGeometry() {
	const pts = [];
	const r = 2.1, wall = 0.7, peak = 2.9;
	pts.push(new THREE.Vector2(r, 0), new THREE.Vector2(r, wall));
	for (let i = 1; i <= 12; i++) {
		const t = i / 12;
		pts.push(new THREE.Vector2(r * (1 - t) * (1 - 0.25 * Math.sin(t * Math.PI)) + 0.04, wall + (peak - wall) * Math.pow(t, 0.9)));
	}
	return new THREE.LatheGeometry(pts, 40);
}

function makeBuildingSet(random, list) {
	const geos = [];
	for (const b of list) {
		const g = new THREE.BoxGeometry(b.w, b.h, b.d);
		g.translate(b.x, b.y + b.h / 2, b.z);
		geos.push(g);
		if (b.roof) {
			const r = new THREE.CylinderGeometry(0.01, b.w * 0.72, b.h * 0.35, 4, 1);
			r.rotateY(Math.PI / 4);
			r.scale(1, 1, b.d / b.w);
			r.translate(b.x, b.y + b.h + b.h * 0.175, b.z);
			geos.push(r.index ? r.toNonIndexed() : r);
		}
	}
	geos.forEach((g) => { for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k); });
	return mergeGeometries(geos.map((g) => (g.index ? g.toNonIndexed() : g)));
}


// Addis landmarks, set back on the skyline so each reads whole in silhouette
function makeAddisSkyline(random, lights) {
	const parts = [], crown = [];
	const keep = (g, list = parts) => {
		for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
		list.push(g.index ? g.toNonIndexed() : g);
	};
	const put = (g, x, y, z, { ry = 0, list = parts } = {}) => { if (ry) g.rotateY(ry); g.translate(x, y, z); keep(g, list); };
	const ground = (x, z, r) => {
		let y = Infinity;
		for (const dx of [-r, 0, r]) for (const dz of [-r, 0, r]) y = Math.min(y, heightAt(x + dx, z + dz));
		return y - 0.5;
	};
	// scale everything one landmark added about its base, so sizes can be tuned to the view without rebuilding
	const mark = () => [parts.length, crown.length];
	const shrink = ([p0, c0], x, y, z, k) => {
		for (const g of [...parts.slice(p0), ...crown.slice(c0)]) g.translate(-x, -y, -z).scale(k, k, k).translate(x, y, z);
	};
	const box = (w, h, d) => new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0);
	const cyl = (rt, rb, h, seg = 24) => new THREE.CylinderGeometry(rt, rb, h, seg).translate(0, h / 2, 0);
	const dome = (r, squash = 1) => new THREE.SphereGeometry(r, 28, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, squash, 1);

	// Commercial Bank of Ethiopia: Ethiopia's tallest tower (209 m). Inclined, faceted facades that open and
	// close as you move past, a crown cut off at an angle, on a plinth that breaks into two podium blocks.
	{
		const x = -105, z = -215, y = ground(x, z, 20);
		const m = mark();
		const H = 150, pts = [];
		const plan = (w, d, rot) => [[-1, 0], [-0.55, 1], [0.55, 1], [1, 0], [0.55, -1], [-0.55, -1]].map(([u, v]) => {
			const px = u * w, pz = v * d, c = Math.cos(rot), s = Math.sin(rot);
			return [px * c - pz * s, px * s + pz * c];
		});
		for (const [px, pz] of plan(15, 10, 0)) pts.push(new THREE.Vector3(px, 0, pz));
		// halfway up the facets turn, which is what makes the facade look folded
		for (const [px, pz] of plan(14, 10.5, 0.22)) pts.push(new THREE.Vector3(px, H * 0.55, pz));
		// the angled crown: high on one side, low on the other
		for (const [px, pz] of plan(11.5, 8.5, 0.32)) pts.push(new THREE.Vector3(px, H + px * 1.6, pz));
		put(new ConvexGeometry(pts), x, y + 22, z);
		put(cyl(0.25, 0.6, 26, 6), x + 10.5, y + 22 + H + 17, z + 2);
		put(box(30, 22, 26), x - 26, y, z + 6);
		put(box(26, 22, 22), x + 24, y, z + 2);
		put(box(70, 8, 34), x, y, z + 4);
		for (let k = 0; k < 26; k++) if (random() < 0.5) lights.push(new THREE.Vector3(x + (random() - 0.5) * 5.4, y + (26 + k * 5.4) * 0.31, z + 3.5));
		shrink(m, x, y, z, 0.31);
	}
	// Holy Trinity Cathedral: a long stone nave, the big copper dome on a tall drum, small domed turrets
	{
		const x = -205, z = -150, y = ground(x, z, 18);
		const m = mark();
		const S = 1.9;
		put(box(17 * S, 7.5 * S, 8.5 * S), x, y, z);
		put(box(6 * S, 10 * S, 6 * S), x - 7.4 * S, y, z);
		put(cyl(2.7 * S, 2.9 * S, 4 * S, 28), x + S, y + 7.5 * S, z);
		put(dome(2.9 * S, 1.2), x + S, y + 11.5 * S, z);
		put(cyl(0.45 * S, 0.55 * S, 1.6 * S, 12), x + S, y + 14.9 * S, z);
		put(box(0.2 * S, 1.8 * S, 0.2 * S), x + S, y + 16.5 * S, z);
		put(box(1 * S, 0.2 * S, 0.2 * S), x + S, y + 17.6 * S, z);
		for (const [dx, dz] of [[-9.6, 2.3], [-9.6, -2.3], [-5.2, 2.3], [-5.2, -2.3], [7.6, 3.4], [7.6, -3.4]]) {
			const top = dx < -5 ? 10 : 7.5;
			put(cyl(0.55 * S, 0.6 * S, 2.2 * S, 12), x + dx * S, y + top * S, z + dz * S);
			put(dome(0.6 * S, 1.4), x + dx * S, y + (top + 2.2) * S, z + dz * S);
		}
		shrink(m, x, y, z, 0.75);
	}
	// Tiglachin: the tall obelisk with the star on top, over a stepped plinth
	{
		const x = -40, z = -150, y = ground(x, z, 8);
		const m = mark();
		put(box(16, 2.4, 16), x, y, z);
		put(box(10, 2.4, 10), x, y + 2.4, z);
		put(cyl(1.1, 2.4, 46, 4), x, y + 4.8, z, { ry: Math.PI / 4 });
		const star = new THREE.Shape();
		for (let i = 0; i < 10; i++) {
			const a = Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 1.25 : 3;
			i ? star.lineTo(Math.cos(a) * r, Math.sin(a) * r) : star.moveTo(Math.cos(a) * r, Math.sin(a) * r);
		}
		const sg = new THREE.ExtrudeGeometry(star, { depth: 0.7, bevelEnabled: false }).translate(0, 0, -0.35);
		put(sg, x, y + 53.8, z, { list: crown });
		shrink(m, x, y, z, 0.42);
	}
	// African Union headquarters: the curved 100 m slab and the round conference hall in front of it
	{
		const x = 40, z = -235, y = ground(x, z, 26);
		const m = mark();
		const arc = new THREE.Shape();
		const R = 46, r = 37, a0 = -0.42, a1 = 0.42;
		arc.absarc(0, 0, R, a0, a1, false);
		arc.absarc(0, 0, r, a1, a0, true);
		const slab = new THREE.ExtrudeGeometry(arc, { depth: 96, bevelEnabled: false, curveSegments: 24 });
		slab.rotateX(-Math.PI / 2);
		slab.translate(-41, 0, 0);
		slab.rotateY(Math.PI / 2);
		put(slab, x + 18, y, z - 8);
		put(cyl(24, 25, 12, 48), x - 26, y, z + 14);
		put(dome(24, 0.28), x - 26, y + 12, z + 14);
		put(cyl(5, 5, 4, 24), x - 26, y + 18, z + 14);
		for (let k = 0; k < 16; k++) if (random() < 0.5) lights.push(new THREE.Vector3(x + (18 + (random() - 0.5) * 20) * 0.4, y + (5 + k * 5.6) * 0.4, z + 12));
		shrink(m, x, y, z, 0.4);
	}
	// City Hall: the long civic block on the hill with its slim central tower
	{
		const x = 135, z = -190, y = ground(x, z, 26);
		const m = mark();
		put(box(56, 12, 13), x, y, z);
		put(box(20, 16, 15), x, y, z);
		put(box(6.5, 44, 6.5), x, y, z);
		put(box(8, 3, 8), x, y + 44, z);
		put(box(0.3, 9, 0.3), x, y + 47, z);
		shrink(m, x, y, z, 0.5);
	}
	// and the tower cranes: the city is always being built
	for (const [x, z, h, a] of [[-78, -40, 27, 0.4], [64, -30, 31, -0.3], [92, -74, 25, 0.9], [-24, -74, 21, -0.6], [150, -60, 19, 0.2]]) {
		const y = ground(x, z, 1.5) + 0.2;
		put(box(0.7, h, 0.7), x, y, z);
		const pieces = [
			new THREE.BoxGeometry(18, 0.55, 0.55).translate(7, h + 0.4, 0),
			new THREE.BoxGeometry(6, 0.55, 0.55).translate(-3.5, h + 0.4, 0),
			new THREE.BoxGeometry(1.6, 1.3, 1.1).translate(-5.6, h - 0.2, 0),
			new THREE.BoxGeometry(1, 0.9, 1).translate(0.7, h - 0.6, 0.6),
			new THREE.CylinderGeometry(0.05, 0.45, 3, 4).translate(0, h + 2.1, 0),
			new THREE.BoxGeometry(0.06, 5, 0.06).translate(11, h - 2.2, 0)
		];
		for (const g of pieces) put(g.rotateY(a), x, y, z);
	}
	return { geo: mergeGeometries(parts), star: mergeGeometries(crown) };
}

// ------------------------------------------------------------ stage
/** Resolves once the world is built and its first picture can be drawn. Aborting signal stops it at any point, also later. */
export async function createJourney(canvas, { labels = null, pixelRatio = Math.min(devicePixelRatio, 2), beat = null, bands = null, vanUrl = null, vanFallbackUrl = null, signal = null } = {}) {
	const { tired, breathe, pause } = pacer(signal);
	const themed = [];
	const themeMat = (material, light) => (themed.push({ material, light, dark: material.color.clone() }), material);
	// without a graphics card every picture is drawn by the processor and takes it a good while. Then the world is a
	// picture that moves when you do, instead of an animation that never catches up.
	const wants = { alpha: true, depth: true, stencil: false, antialias: true, powerPreference: 'high-performance' };
	let context = canvas.getContext('webgl2', { ...wants, failIfMajorPerformanceCaveat: true }), calm = !context;
	context ??= canvas.getContext('webgl2', { ...wants, antialias: false });
	if (!context) throw new Error('WebGL2 is not available');
	await breathe();
	const card = context.getExtension('WEBGL_debug_renderer_info');
	calm ||= !!card && /swiftshader|llvmpipe|software|basic render/i.test(context.getParameter(card.UNMASKED_RENDERER_WEBGL));
	const renderer = new THREE.WebGLRenderer({ canvas, context });
	renderer.debug.checkShaderErrors = false; // every check waits for the graphics side
	// Shaders are built on the graphics side. Asking about one too early makes the whole page wait for it, so let that
	// side catch up first.
	const settled = async () => {
		const fence = context.fenceSync(context.SYNC_GPU_COMMANDS_COMPLETE, 0);
		context.flush();
		while (fence && !context.isContextLost() && context.getSyncParameter(fence, context.SYNC_STATUS) !== context.SIGNALED) {
			await new Promise((done) => setTimeout(done, 12));
			signal?.throwIfAborted();
		}
		context.deleteSync(fence);
	};
	const compile = async (what, view, { into = null, target = null } = {}) => {
		const own = context.getExtension('KHR_parallel_shader_compile');
		renderer.setRenderTarget(target); // drawing into a texture takes other shaders than drawing on the screen
		const ready = own ? renderer.compileAsync(what, view, into) : renderer.compile(what, view, into);
		renderer.setRenderTarget(null);
		await (own ? ready : settled());
		signal?.throwIfAborted();
		for (const program of [...renderer.info.programs]) {
			if (tired()) await breathe();
			if (!program.usedTimes) continue;
			program.getUniforms();
			program.getAttributes();
		}
	};
	// Some of the work is only done the first time a thing is drawn, so do that out of sight as well. The target passes for
	// a headset's, because those get the same shaders as the screen.
	const rehearse = async (parts) => {
		const trial = new THREE.WebGLRenderTarget(4, 4, { colorSpace: THREE.SRGBColorSpace });
		trial.isXRRenderTarget = true;
		for (const part of parts) {
			const hidden = scene.children.filter((c) => c !== part && !c.isLight && c.visible);
			for (const c of hidden) c.visible = false;
			renderer.setRenderTarget(trial);
			renderer.render(scene, cam);
			renderer.setRenderTarget(null);
			for (const c of hidden) c.visible = true;
			if (tired()) await breathe();
		}
		trial.dispose();
		await settled();
	};
	let ratio = calm ? 0.75 : pixelRatio;
	renderer.setPixelRatio(ratio);
	renderer.toneMapping = THREE.ACESFilmicToneMapping;
	renderer.toneMappingExposure = 1.0;
	const scene = new THREE.Scene();
	const cam = new THREE.PerspectiveCamera(28, 1, 0.1, 900);
	const random = rng(7);

	await breathe();
	const sky = new THREE.Mesh(new THREE.SphereGeometry(800, 48, 24), skyMaterial());
	sky.renderOrder = -1;
	scene.add(sky);

	// terrain in chunks so the far parts can be culled
	const land = contourMaterial({ density: 3.2, index: 5 });
	const X0 = -120, X1 = L + 260, Z0 = -180, Z1 = 26;
	const CH = 8;
	for (let c = 0; c < CH; c++) {
		const xa = X0 + ((X1 - X0) * c) / CH, xb = X0 + ((X1 - X0) * (c + 1)) / CH;
		const sx = Math.round((xb - xa) / 0.8);
		const geo = new THREE.PlaneGeometry(xb - xa, Z1 - Z0, sx, 220);
		geo.rotateX(-Math.PI / 2);
		const pos = geo.attributes.position;
		for (let i = 0; i < pos.count; i++) {
			if (i % 256 === 0 && tired()) await breathe();
			// bunch rows near the road for detail
			const v = (pos.getZ(i) + (Z1 - Z0) / 2) / (Z1 - Z0); // 0 far .. 1 near
			const k = v < 0.5 ? Math.pow(v * 2, 1.6) / 2 : 1 - Math.pow((1 - v) * 2, 1.0) / 2;
			const z = Z0 + (Z1 - Z0) * k;
			const x = pos.getX(i) + (xa + xb) / 2;
			pos.setXYZ(i, x, heightAt(x, z), z);
		}
		await shade(geo, pause);
		geo.deleteAttribute('uv');
		scene.add(new THREE.Mesh(geo, land));
	}
	// past Langano: a coarse sheet of far land, mostly lake, with the mountains on the far shore
	for (const [xa, xb, za, zb] of [[600, 1700, -470, -179], [L + 259, 1700, -180, 26]]) {
		const geo = new THREE.PlaneGeometry(xb - xa, zb - za, Math.round((xb - xa) / 3), Math.round((zb - za) / 3));
		geo.rotateX(-Math.PI / 2);
		const pos = geo.attributes.position;
		for (let i = 0; i < pos.count; i++) {
			if (i % 256 === 0 && tired()) await breathe();
			const x = pos.getX(i) + (xa + xb) / 2, z = pos.getZ(i) + (za + zb) / 2;
			pos.setXYZ(i, x, heightAt(x, z), z);
		}
		await shade(geo, pause);
		geo.deleteAttribute('uv');
		scene.add(new THREE.Mesh(geo, land));
	}

	// lakes
	const water = waterMaterial();
	for (const l of LAKES) {
		const w = new THREE.Mesh(new THREE.PlaneGeometry(l.rx * 2.4, l.rz * 2.4, 1, 1), water);
		w.rotation.x = -Math.PI / 2;
		w.position.set(l.cx, l.level(), l.cz);
		scene.add(w);
	}

	await breathe();
	// road ribbon
	{
		const end = CAMP.x + 6;
		const segs = 1400;
		const pos = [], uv = [], idx = [];
		for (let i = 0; i <= segs; i++) {
			const x = -120 + ((end + 120) * i) / segs;
			const y = roadY(x) + 0.02;
			pos.push(x, y, -3.7, x, y, 3.7);
			uv.push(i / segs, 0, i / segs, 1);
			if (i < segs) {
				const a = i * 2;
				idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
			}
		}
		const g = new THREE.BufferGeometry();
		g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
		g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
		g.setIndex(idx);
		scene.add(new THREE.Mesh(g, roadMaterial()));
	}

	await breathe();
	// power line along the far side of the road
	{
		const poleMat = contourMaterial({ density: 9, rim: 0.6, near: 50, far: 220 });
		const poles = [];
		const wirePts = [];
		const top = [];
		for (let x = -110; x < CAMP.x - 20; x += 34) {
			const y = roadY(x);
			const p = new THREE.CylinderGeometry(0.07, 0.11, 7.5, 6);
			p.translate(x, y + 3.75, -6.6);
			const arm = new THREE.BoxGeometry(0.12, 0.12, 2.2);
			arm.translate(x, y + 7, -6.6);
			poles.push(p.toNonIndexed(), arm.toNonIndexed());
			top.push(new THREE.Vector3(x, y + 7.05, -7.5), new THREE.Vector3(x, y + 7.05, -5.7));
		}
		poles.forEach((g) => g.deleteAttribute('uv'));
		scene.add(new THREE.Mesh(mergeGeometries(poles), poleMat));
		for (let i = 0; i + 2 < top.length; i += 2) {
			for (const k of [0, 1]) {
				const a = top[i + k], b = top[i + 2 + k];
				for (let s = 0; s < 12; s++) {
					const t0 = s / 12, t1 = (s + 1) / 12;
					const p0 = a.clone().lerp(b, t0); p0.y -= Math.sin(t0 * Math.PI) * 0.9;
					const p1 = a.clone().lerp(b, t1); p1.y -= Math.sin(t1 * Math.PI) * 0.9;
					wirePts.push(p0, p1);
				}
			}
		}
		scene.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(wirePts), themeMat(new THREE.LineBasicMaterial({ color: BONE, transparent: true, opacity: 0.35 }), INKL)));
	}

	await breathe();
	// towns
	const town = contourMaterial({ density: 4.5, rim: 0.45, near: 70, far: 280 });
	const lights = [];
	function cluster(x0, x1, count, { zMin = -10, zMax = -60, hMin = 2.5, hMax = 6, roofs = 0.5, front = 0 } = {}) {
		const list = [];
		for (let i = 0; i < count; i++) {
			const x = x0 + random() * (x1 - x0);
			const far = random();
			const z = zMin + (zMax - zMin) * far;
			const w = 3 + random() * 6, d = 3 + random() * 6;
			const h = hMin + (hMax - hMin) * Math.pow(random(), 1.4) * (0.6 + far * 0.8);
			let y = Infinity;
			for (const dx of [-w / 2, w / 2]) for (const dz of [-d / 2, d / 2]) y = Math.min(y, heightAt(x + dx, z + dz));
			if (LAKES.some((l) => lakeMask(l, x, z) > 0.01)) continue;
			list.push({ x, z, w, d, h, y: y - 0.3, roof: h < 5 && random() < roofs });
			const wins = Math.floor(h / 2.6);
			for (let k = 0; k < wins; k++) if (random() < 0.35) lights.push(new THREE.Vector3(x + (random() - 0.5) * w * 0.8, y + 1.3 + k * 2.6, z + d / 2 + 0.05));
		}
		for (let i = 0; i < front; i++) {
			const x = x0 + random() * (x1 - x0);
			const z = 7 + random() * 5;
			const w = 3 + random() * 4, d = 3 + random() * 3, h = 2.2 + random() * 1.8;
			list.push({ x, z, w, d, h, y: heightAt(x, z) - 0.3, roof: random() < 0.6 });
		}
		scene.add(new THREE.Mesh(makeBuildingSet(random, list), town));
	}
	// Addis: lower blocks around a handful of real landmarks
	cluster(-110, 190, 90, { zMin: -18, zMax: -75, hMin: 3, hMax: 9, roofs: 0.25 });
	{
		const sky = makeAddisSkyline(random, lights);
		// far away, so it needs its own fog distances to stay crisp
		scene.add(new THREE.Mesh(sky.geo, contourMaterial({ density: 1.6, index: 5, rim: 0.55, near: 220, far: 820 })));
		scene.add(new THREE.Mesh(sky.star, contourMaterial({ density: 4, rim: 0.8, near: 220, far: 820, glow: 0.18 })));
	}
	await breathe();
	cluster(228, 280, 26, { zMin: -14, zMax: -40, hMin: 2.4, hMax: 7 });
	cluster(640, 690, 22, { zMin: -14, zMax: -28, hMin: 2.4, hMax: 6 });
	await breathe();
	// the pickup: Atmosphere, a low lounge with a canopy
	scene.add(new THREE.Mesh(makeBuildingSet(random, [
		{ x: 6, z: -11.5, w: 14, d: 7, h: 4.2, y: roadY(6) - 0.2 },
		{ x: 6, z: -7.4, w: 10, d: 1.6, h: 0.25, y: roadY(6) + 3.1 }
	]), contourMaterial({ density: 6, rim: 0.6, glow: 0.02 })));
	lights.push(...[-1, 2, 5, 8, 11].map((dx) => new THREE.Vector3(dx, roadY(6) + 1.6, -7.95)));
	{
		const g = new THREE.BufferGeometry().setFromPoints(lights);
		scene.add(new THREE.Points(g, themeMat(new THREE.PointsMaterial({ color: GOLD, size: 0.22, sizeAttenuation: true, transparent: true, opacity: 0.9 }), OCHRE)));
	}

	await breathe();
	// acacias: a handful of shapes, many instances
	// the one bit of colour in the landscape: just a hint of sage on the acacias, by night and by day
	const treeMat = contourMaterial({ density: 7, rim: 0.55, near: 50, far: 260, tint: '#b9c4a2', tintL: '#56604a' });
	const variants = [];
	while (variants.length < 7) {
		variants.push(acaciaGeometry(random));
		await breathe();
	}
	const placements = variants.map(() => []);
	const tryTree = (x, z, s) => {
		if (LAKES.some((l) => lakeMask(l, x, z + 2) > 0.001)) return;
		if (Math.abs(z) < 7) return;
		const m = new THREE.Matrix4().compose(
			new THREE.Vector3(x, heightAt(x, z) - 0.1, z),
			new THREE.Quaternion().setFromEuler(new THREE.Euler(0, random() * Math.PI * 2, 0)),
			new THREE.Vector3(s, s * (0.85 + random() * 0.3), s)
		);
		placements[Math.floor(random() * variants.length)].push(m);
	};
	for (let i = 0; i < 650; i++) {
		const x = 90 + random() * (L + 140);
		const density = ss(x, 160, 640);
		if (random() > density) continue;
		const z = -10 - Math.pow(random(), 1.3) * 110;
		if (tired()) await breathe();
		tryTree(x, z, 0.85 + random() * 0.6);
	}
	// a grove around the camp
	for (let i = 0; i < 16; i++) {
		const a = random() * Math.PI * 2, r = 14 + random() * 34;
		const x = CAMP.x + Math.cos(a) * r, z = CAMP.z - 4 + Math.sin(a) * r * 0.5;
		if (z > 2) continue;
		tryTree(x, z, 1 + random() * 0.5);
	}
	// now and then something passes between the camera and the bus: a building in town, an acacia in the Rift
	{
		// (only trees now: the camera swings round the van, and a building this close could hide it)
		const front = [[150, 't'], [212, 't'], [338, 't'], [420, 't'], [560, 't'], [628, 't'], [748, 't'], [820, 't']];
		const list = [];
		for (const [x, kind] of front) {
			const z = 10 + random() * 3.5;
			if (kind === 'b') {
				const w = 5 + random() * 4, d = 3 + random() * 2, h = 3.2 + random() * 3;
				let y = Infinity;
				for (const dx of [-w / 2, w / 2]) for (const dz of [-d / 2, d / 2]) y = Math.min(y, heightAt(x + dx, z + dz));
				list.push({ x, z, w, d, h, y: y - 0.3, roof: random() < 0.6 });
			} else {
				placements[Math.floor(random() * variants.length)].push(new THREE.Matrix4().compose(
					new THREE.Vector3(x, heightAt(x, z) - 0.1, z),
					new THREE.Quaternion().setFromEuler(new THREE.Euler(0, random() * Math.PI * 2, 0)),
					new THREE.Vector3(1.15, 1.1, 1.15)
				));
			}
		}
		if (list.length) scene.add(new THREE.Mesh(makeBuildingSet(random, list), town));
	}

	await breathe();
	variants.forEach((g, i) => {
		const list = placements[i];
		if (!list.length) return;
		const im = new THREE.InstancedMesh(g, treeMat, list.length);
		list.forEach((m, k) => im.setMatrixAt(k, m));
		im.frustumCulled = false;
		scene.add(im);
	});

	await breathe();
	// the camp: ridge tents and bell tents on the bluff, lit from inside
	{
		const fabric = contourMaterial({ density: 9, rim: 0.7, near: 40, far: 220, glow: 0.05 });
		const ridge = ridgeTentGeometry();
		const bell = bellTentGeometry();
		const tents = [];
		const glowPts = [];
		const spots = [];
		for (let i = 0; i < 26; i++) {
			const x = CAMP.x - 26 + random() * 46;
			const z = CAMP.z - 3 - random() * 16;
			if (spots.some((s) => Math.hypot(s.x - x, s.z - z) < 4.2)) continue;
			if (LAKES.some((l) => lakeMask(l, x, z) > 0.001)) continue;
			spots.push({ x, z });
			const isBell = random() < 0.3;
			const g = (isBell ? bell : ridge).clone();
			const s = isBell ? 0.9 + random() * 0.2 : 0.95 + random() * 0.15;
			g.scale(s, s, s);
			g.rotateY(-0.4 + random() * 0.8);
			g.translate(x, heightAt(x, z) - 0.05, z);
			for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
			tents.push(g.index ? g.toNonIndexed() : g);
			glowPts.push(new THREE.Vector3(x, heightAt(x, z) + 0.5, z + 1));
		}
		scene.add(new THREE.Mesh(mergeGeometries(tents), fabric));
		scene.add(new THREE.Points(new THREE.BufferGeometry().setFromPoints(glowPts), themeMat(new THREE.PointsMaterial({ color: GOLD, size: 0.5, transparent: true, opacity: 0.75 }), OCHRE)));
		const warm = new THREE.PointLight(GOLD, 30, 40, 1.6);
		warm.position.set(CAMP.x, heightAt(CAMP.x, CAMP.z) + 3, CAMP.z - 8);
		scene.add(warm);
	}

	await breathe();
	const pm = new THREE.PMREMGenerator(renderer), room = new RoomEnvironment();
	const indoors = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType });
	await compile(room, cam, { target: indoors });
	scene.environment = pm.fromScene(room, 0.04, 0.1, 100, { size: 128 }).texture;
	indoors.dispose();
	pm.dispose();
	room.dispose();
	await settled();
	await breathe();
	// the bus
	// the procedural van shows straight away; the accurate model replaces it once it has loaded
	let bus = await createBus({ lower: '#121212', upper: '#ece6d9', envIntensity: 0.55, rackLuggage: true, pause });
	scene.add(bus);
	// at night the bus is a party: coloured light inside, spilling onto the road
	const party = createParty();
	party.attach(bus);
	// the detailed van is about 1 MB: it waits until the road is on screen and the browser has nothing better to do
	const fetchVan = () => {
		const look = { upper: '#ece6d9', lower: '#141414', rim: '#ece6d9', bumper: '#d9d3c6', roofRack: true, headlights: 0.8, envIntensity: 0.6, shadows: false };
		// the compressed model needs a WebAssembly decoder; where a page blocks that, fall back to the plain copy
		loadCamperVan(vanUrl, look)
			.catch((err) => (vanFallbackUrl ? loadCamperVan(vanFallbackUrl, look) : Promise.reject(err)))
			.then(async (van) => {
				await compile(van, cam, { into: scene });
				van.position.copy(bus.position);
				van.rotation.copy(bus.rotation);
				scene.add(van);
				const drawn = rehearse([van]);
				scene.remove(van); // it is not on the road until all of it is ready
				await drawn;
				van.position.copy(bus.position);
				van.rotation.copy(bus.rotation);
				scene.remove(bus);
				bus = van;
				scene.add(bus);
				party.attach(bus);
				stale = true;
			})
			.catch((err) => signal?.aborted || console.warn('van model did not load', err));
	};
	await breathe();
	const keyLight = new THREE.DirectionalLight('#f3eee4', 1.5);
	keyLight.position.copy(KEY).multiplyScalar(30);
	scene.add(keyLight, keyLight.target);
	const rimLight = new THREE.DirectionalLight(GOLD, 1.2);
	scene.add(rimLight, rimLight.target);
	scene.add(new THREE.HemisphereLight('#8a8780', '#0a0a0a', 0.55));
	const headlight = new THREE.SpotLight('#fff1d6', 60, 40, 0.42, 0.6, 1.4);
	scene.add(headlight, headlight.target);

	// labels
	const anchors = [];
	function label(text, x, y, z, cls = '') {
		if (!labels) return;
		const el = document.createElement('div');
		el.className = `jl ${cls}`;
		el.innerHTML = text;
		labels.appendChild(el);
		anchors.push({ el, p: new THREE.Vector3(x, y, z) });
	}

	// ------------------------------------------------------------ motion
	const state = { end: 0, endTarget: 0, time: 0, energy: 0, p: 0, target: 0, dist: 0, last: performance.now(), t0: performance.now(), mode: 'side', modeT: 0, modeTarget: 0, running: true, w: 1, h: 1 };
	let stale = true; // something other than the scroll has changed the picture
	const camPos = new THREE.Vector3(), camLook = new THREE.Vector3();
	// the cursor nudges the camera around the bus, just enough to show the world has depth
	const tilt = { x: 0, y: 0, tx: 0, ty: 0 };
	const pivot = new THREE.Vector3(), orbit = new THREE.Quaternion(), tiltE = new THREE.Euler();
	const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
	const onPointer = (e) => {
		if (e.pointerType !== 'mouse' || still) return;
		tilt.tx = (e.clientX / innerWidth) * 2 - 1;
		tilt.ty = (e.clientY / innerHeight) * 2 - 1;
	};
	const onLeave = () => { tilt.tx = 0; tilt.ty = 0; };
	addEventListener('pointermove', onPointer, { passive: true });
	// on phones, tilting the phone swings the camera the same way the mouse does on a desktop.
	// The rest angle follows slowly, so whatever way you hold the phone becomes the centre.
	let rest = null;
	const onTilt = (e) => {
		if (e.beta == null || e.gamma == null || still) return;
		const portrait = !screen.orientation || screen.orientation.type.startsWith('portrait');
		const side = portrait ? e.gamma : e.beta, fwd = portrait ? e.beta : e.gamma;
		if (!rest) rest = { side, fwd };
		rest.side += (side - rest.side) * 0.004;
		rest.fwd += (fwd - rest.fwd) * 0.004;
		// a few degrees of hand wobble do nothing, and a full swing needs a deliberate ~45 degree tilt
		const soft = (d) => Math.sign(d) * Math.max(0, Math.abs(d) - 4);
		tilt.tx = clamp(soft(side - rest.side) / 42, -1, 1) * 0.75;
		tilt.ty = clamp(soft(fwd - rest.fwd) / 42, -1, 1) * 0.75;
		tilt.phone = true;
	};
	addEventListener('deviceorientation', onTilt);
	document.addEventListener('mouseleave', onLeave);
	const tmp = new THREE.Vector3();

	function busPose(p) {
		const x = p * L;
		const y = roadY(x);
		const ahead = roadY(x + 1.2), behind = roadY(x - 1.2);
		return { x, y, pitch: Math.atan2(ahead - behind, 2.4) };
	}
	function framing(p, out, look) {
		const { x, y } = busPose(p);
		// the camera follows the scroll around the van: low and in front of it in Addis,
		// swinging round the side, and high behind it by Langano
		const t = ss(p, 0, 1);
		const portrait = state.w / state.h < 0.8;
		// a phone sees a narrow slice, so it starts closer to side-on to keep the skyline in view
		const yaw = (portrait ? 0.38 : 0.62) - (portrait ? 1.5 : 1.75) * t; // radians from side-on; + is toward the front of the van
		const dist = (portrait ? 26 : 24) + 6 * t;
		const rise = (portrait ? 6.5 : 4.5) + 9 * t * t;
		const sideOut = Math.sin(yaw) * dist, sideZ = Math.cos(yaw) * dist;
		const ride = { x: x + sideOut, y: y + rise, z: LANE_Z + sideZ };
		// aim a little past the van, toward where it is going, and a little above the road
		const ahead = 2 + 10 * t;
		const rideLook = { x: x + ahead * 0.6, y: y + 4.6 - 1.4 * t, z: LANE_Z - ahead * 0.5 }; // aim a little above the van early on, so the skyline fits
		// the text-free Langano stretch still opens out over the lake
		const arrive = ss(p, 0.93, 1) * 0.5;
		const e = ss(state.end, 0, 1);
		const end = Math.max(arrive * 0.4, e);
		const sway = Math.sin(state.time * 0.15) * 2 * e;
		const endPos = { x: x - 7 + sway, y: y + 13.2, z: 44 };
		const endLook = { x: x + 37, y: y + 9.6, z: -72 };
		out.set(ride.x + (endPos.x - ride.x) * end, ride.y + (endPos.y - ride.y) * end, ride.z + (endPos.z - ride.z) * end);
		look.set(rideLook.x + (endLook.x - rideLook.x) * end, rideLook.y + (endLook.y - rideLook.y) * end, rideLook.z + (endLook.z - rideLook.z) * end);
	}

	function resize() {
		const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight;
		if (w === state.w && h === state.h) return;
		state.w = w; state.h = h;
		stale = true;
		renderer.setSize(w, h, false);
		cam.aspect = w / h;
		// keep the bus a sensible size on tall phones
		cam.fov = w / h < 0.8 ? 50 : w / h < 1.2 ? 40 : 30;
		cam.updateProjectionMatrix();
	}

	function frame(now, snap = false) {
		const dt = clamp((now - state.last) / 1000, 0, 0.05) || 0; // rAF and performance.now clocks can disagree; a negative step would blow up the easing
		state.last = now;
		const prev = state.p;
		state.p = snap ? state.target : state.p + (state.target - state.p) * (1 - Math.exp(-dt * 4));
		if (Math.abs(state.target - state.p) < 1e-5) state.p = state.target;
		const moved = (state.p - prev) * L;
		state.dist += moved;
		const time = (now - state.t0) / 1000;
		state.time = time;
		state.end = snap ? state.endTarget : state.end + (state.endTarget - state.end) * (1 - Math.exp(-dt * 3));
		state.first ??= time;
		SHARED.uReveal.value = calm ? 1 : Math.min(1, ss(time - state.first, 0.3, 5.5));
		SHARED.uEnergy.value = state.energy;
		const phase = beat?.() ?? ((time * 124) / 60) % 1;
		SHARED.uKick.value = Math.exp(-phase * 5.5);
		SHARED.uPhase.value = phase;
		SHARED.uTime.value = time;
		SHARED.uMoonR.value = 0.04 + 0.035 * ss(state.p, 0.2, 1) + 0.02 * ss(state.end, 0, 1);

		const pose = busPose(state.p);
		bus.position.set(pose.x, pose.y + 0.07, LANE_Z); // sit the tyres on the road surface (which rides 2 cm above the ground line)
		SHARED.uBus.value.copy(bus.position);
		bus.rotation.set(0, 0, pose.pitch);
		party.update({ dt, time, music: bands?.() ?? null, energy: state.energy, light: SHARED.uLight.value > 0.5 });
		driveBus(bus, state.dist, time, Math.abs(moved) / Math.max(dt, 1e-3) > 0.5 ? 1 : 0);
		headlight.position.set(pose.x + 2.2, pose.y + 0.8, LANE_Z);
		headlight.target.position.set(pose.x + 14, pose.y - 0.5, LANE_Z);
		keyLight.target.position.set(pose.x, pose.y, 0);
		keyLight.position.copy(KEY).multiplyScalar(30).add(keyLight.target.position);
		rimLight.target.position.set(pose.x, pose.y, 0);
		rimLight.position.copy(MOON).multiplyScalar(30).add(rimLight.target.position);

		framing(state.p, camPos, camLook);
		const k = 1 - Math.exp(-dt * (tilt.phone ? 1.6 : 3)); // the phone eases in slower, so sensor jitter never shows
		tilt.x += (tilt.tx - tilt.x) * k;
		tilt.y += (tilt.ty - tilt.y) * k;
		// orbit the whole camera rig around the van, so the van holds its place and the land swings behind it
		pivot.set(pose.x, pose.y + 1.2, LANE_Z);
		orbit.setFromEuler(tiltE.set(-tilt.y * 0.16, -tilt.x * 0.5, 0, 'YXZ')); // smaller now that the scroll drives the main swing
		camPos.sub(pivot).applyQuaternion(orbit).add(pivot);
		camLook.sub(pivot).applyQuaternion(orbit).add(pivot);
		cam.position.copy(camPos);
		cam.lookAt(camLook);
		sky.position.copy(cam.position);
		renderer.render(scene, cam);

		for (const a of anchors) {
			tmp.copy(a.p).project(cam);
			const vis = tmp.z < 1 && tmp.x > -1.2 && tmp.x < 1.2;
			a.el.style.opacity = vis ? String(1 - ss(Math.abs(tmp.x), 0.8, 1.1)) : '0';
			if (vis) a.el.style.transform = `translate(${((tmp.x + 1) / 2) * state.w}px, ${((1 - tmp.y) / 2) * state.h}px)`;
		}
	}

	// How long a picture takes decides how many pixels it gets, and in the end whether there is time to animate at all.
	let spent = 0, counted = 0;
	function pace(gap) {
		if (calm || gap > 500) return;
		spent += gap;
		if (++counted < 40) return;
		const ms = spent / counted;
		spent = counted = 0;
		if (ms < 40) return;
		if (ratio > 1) ratio = Math.max(1, ratio * 0.75);
		else if (ms > 70) { ratio = 0.75; calm = stale = true; }
		else return;
		renderer.setPixelRatio(ratio);
	}
	let raf = 0;
	let paused = false;
	const loop = (now) => {
		if (state.running) raf = requestAnimationFrame(loop);
		if (paused) state.last = now;
		else if (!calm) {
			pace(now - state.last);
			frame(now);
		} else if (stale || state.p !== state.target || state.end !== state.endTarget) {
			stale = false;
			frame(now, true);
		}
	};
	const sized = new ResizeObserver(resize);
	sized.observe(canvas);
	resize();
	framing(0, camPos, camLook);
	cam.position.copy(camPos);
	cam.lookAt(camLook);
	await compile(scene, cam);
	await rehearse(scene.children.filter((c) => !c.isLight && c.visible));
	state.last = state.t0 = performance.now();
	raf = requestAnimationFrame(loop);
	if (vanUrl) ('requestIdleCallback' in window ? requestIdleCallback : setTimeout)(() => signal?.aborted || fetchVan());

	return {
		scene,
		label,
		setProgress(p, { immediate = false } = {}) {
			state.target = clamp(p, 0, 1);
			if (immediate) {
				state.p = state.target;
				stale = true;
			}
		},
		setEnd(e) {
			state.endTarget = clamp(e, 0, 1);
		},
		// iOS only hands out motion after asking, and only from a tap: call this from one
		enableMotion() {
			const D = window.DeviceOrientationEvent;
			if (D && typeof D.requestPermission === 'function') D.requestPermission().catch(() => {});
		},
		// stop drawing while something covers the whole screen (the menu)
		setPaused(v) {
			paused = !!v;
		},
		setTheme(t) {
			const light = t === 'light';
			SHARED.uLight.value = light ? 1 : 0;
			for (const m of themed) m.material.color.copy(light ? m.light : m.dark);
			stale = true;
		},
		setEnergy(v) {
			state.energy = clamp(v, 0, 1);
		},
		get progress() {
			return state.p;
		},
		renderNow() {
			state.p = state.target;
			state.end = state.endTarget;
			state.t0 = performance.now() - 5000;
			frame(performance.now(), true);
		},
		stop() {
			state.running = false;
			cancelAnimationFrame(raf);
		},
		dispose() {
			state.running = false;
			cancelAnimationFrame(raf);
			sized.disconnect();
			removeEventListener('pointermove', onPointer);
			removeEventListener('deviceorientation', onTilt);
			document.removeEventListener('mouseleave', onLeave);
			renderer.dispose();
		}
	};
}
