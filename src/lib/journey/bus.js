// @ts-nocheck
// Procedural split-window camper bus. Plain three.js so it works in Threlte (<T is={bus} />) or vanilla.
// Units are metres. The bus faces +X, sits on y = 0, centred on x/z.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

const L = 4.28; // length
const W = 1.75; // width
const H = 1.94; // height
const CLEAR = 0.3; // ground clearance
const WHEEL_R = 0.36;
const WHEELBASE = 2.4;
const BELT = 1.08; // two-tone line
const V_BOTTOM = 0.6; // tip of the V on the nose

/** pause is called between the parts, so whoever asks for a bus can spread the work out. */
export async function createBus({
	lower = '#c8442b',
	upper = '#f1e6cf',
	rackLuggage = true,
	envIntensity = 1,
	iridescence = 0,
	pause = () => {}
} = {}) {
	const bus = new THREE.Group();
	bus.name = 'camper-bus';
	const body = new THREE.Group();
	bus.add(body);

	// ---------- materials
	const paint = paintMaterial(lower, upper, envIntensity);
	if (iridescence) Object.assign(paint, { iridescence, iridescenceIOR: 1.6, iridescenceThicknessRange: [200, 900] });
	const chrome = new THREE.MeshPhysicalMaterial({ color: '#e8ecef', metalness: 1, roughness: 0.12, envMapIntensity: envIntensity * 1.3 });
	const rubber = new THREE.MeshStandardMaterial({ color: '#141414', roughness: 0.85 });
	const glass = new THREE.MeshPhysicalMaterial({
		name: 'Glass',
		color: '#0d1a22',
		metalness: 0.1,
		roughness: 0.04,
		clearcoat: 1,
		clearcoatRoughness: 0.02,
		envMapIntensity: envIntensity * 1.6
	});
	const tireMat = new THREE.MeshStandardMaterial({ color: '#1a1a1a', roughness: 0.92 });
	const whitewall = new THREE.MeshStandardMaterial({ color: '#f4f1ea', roughness: 0.6 });
	const lens = new THREE.MeshPhysicalMaterial({ color: '#fff8e0', emissive: '#ffe9a8', emissiveIntensity: 0.25, roughness: 0.05, clearcoat: 1 });
	const amber = new THREE.MeshPhysicalMaterial({ color: '#ff9a1a', emissive: '#ff7a00', emissiveIntensity: 0.15, roughness: 0.1, clearcoat: 1 });
	const red = new THREE.MeshPhysicalMaterial({ color: '#b3121b', emissive: '#7a0000', emissiveIntensity: 0.2, roughness: 0.1, clearcoat: 1 });
	const dark = new THREE.MeshStandardMaterial({ color: '#0a0a0a', roughness: 1 });
	const seamLine = new THREE.MeshStandardMaterial({ color: '#2a1a14', roughness: 1 });

	await pause();
	// ---------- shell: side profile extruded across the width, bevelled for soft edges
	const b = 0.14; // bevel
	const x0 = -L / 2 + b, x1 = L / 2 - b;
	const y0 = CLEAR + b, y1 = H - b;
	const s = new THREE.Shape();
	s.moveTo(x0 + 0.1, y0);
	s.lineTo(x1 - 0.25, y0);
	s.quadraticCurveTo(x1, y0, x1, y0 + 0.28); // front lower corner
	s.bezierCurveTo(x1 + 0.03, y0 + 0.7, x1 + 0.02, y1 - 0.75, x1 - 0.12, y1 - 0.42); // the bulging nose
	s.quadraticCurveTo(x1 - 0.3, y1, x1 - 0.75, y1); // windshield-to-roof curve
	s.lineTo(x0 + 0.55, y1);
	s.quadraticCurveTo(x0 + 0.02, y1, x0, y1 - 0.5); // rear roof curve
	s.lineTo(x0, y0 + 0.2);
	s.quadraticCurveTo(x0, y0, x0 + 0.1, y0);
	const shellGeo = new THREE.ExtrudeGeometry(s, {
		depth: W - 2 * b,
		bevelEnabled: true,
		bevelThickness: b,
		bevelSize: b,
		bevelSegments: 6,
		curveSegments: 24
	});
	shellGeo.translate(0, 0, -(W - 2 * b) / 2);
	await pause();
	shellGeo.computeVertexNormals();
	const shell = new THREE.Mesh(shellGeo, paint);
	shell.castShadow = true;
	shell.receiveShadow = true;
	body.add(shell);

	const halfW = W / 2;
	const side = halfW + 0.003;

	await pause();
	// ---------- wheel wells (dark recesses the tyres sit in)
	for (const x of [WHEELBASE / 2, -WHEELBASE / 2]) {
		for (const z of [side, -side]) {
			const well = new THREE.Mesh(new THREE.CircleGeometry(WHEEL_R + 0.07, 48, 0, Math.PI), dark);
			well.position.set(x, CLEAR + 0.02, z);
			if (z < 0) well.rotation.y = Math.PI;
			body.add(well);
		}
	}

	await pause();
	// ---------- side windows with rubber seals
	const winY = 1.43, winH = 0.36;
	const sideWins = [
		[1.22, 0.5], // cab door
		[0.55, 0.62],
		[-0.15, 0.62],
		[-0.85, 0.62],
		[-1.5, 0.42]
	];
	for (const [x, w] of sideWins) {
		await pause();
		for (const z of [side, -side]) {
			addPane(body, x, winY, z, w, winH, z > 0 ? 0 : Math.PI, glass, rubber);
		}
	}
	// rear window
	addPane(body, -L / 2 - 0.005, 1.46, 0, 0.9, 0.3, -Math.PI / 2, glass, rubber);

	await pause();
	// ---------- the split windshield, tilted to follow the nose
	const upperPaint = new THREE.MeshPhysicalMaterial({ color: upper, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: envIntensity });
	for (const z of [0.34, -0.34]) {
		const pane = paneMesh(0.56, 0.34, glass, rubber);
		pane.position.set(L / 2 - 0.1, 1.47, z * 0.95);
		pane.rotation.order = 'YXZ';
		pane.rotation.set(-0.0, Math.PI / 2 + (z > 0 ? 0.08 : -0.08), 0);
		pane.rotateX(-0.28);
		body.add(pane);
		// wiper
		const wiper = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.34, 0.012), dark);
		wiper.position.set(L / 2 + 0.005, 1.44, z * 0.7);
		wiper.rotation.set(0.9 * Math.sign(z), 0, -0.2);
		body.add(wiper);
	}
	// centre pillar
	const pillar = new THREE.Mesh(new RoundedBoxGeometry(0.05, 0.42, 0.05, 2, 0.02), upperPaint);
	pillar.position.set(L / 2 - 0.035, 1.5, 0);
	pillar.rotation.z = -0.2;
	body.add(pillar);

	// ---------- chrome belt trim along the two-tone line
	for (const z of [side + 0.004, -side - 0.004]) {
		const trim = new THREE.Mesh(new RoundedBoxGeometry(3.6, 0.025, 0.012, 2, 0.006), chrome);
		trim.position.set(-0.15, BELT, z);
		body.add(trim);
	}

	await pause();
	// ---------- nose: badge ring (left blank), headlights, indicators, vent
	const badge = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.018, 16, 48), chrome);
	badge.position.set(L / 2 + 0.005, 0.98, 0);
	badge.rotation.y = Math.PI / 2;
	body.add(badge);
	for (const z of [0.6, -0.6]) {
		const ring = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.022, 16, 48), chrome);
		ring.position.set(L / 2 + 0.04, 0.86, z * 0.95);
		ring.rotation.y = Math.PI / 2;
		body.add(ring);
		const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.1, 32, 16, 0, Math.PI), lens);
		lamp.position.copy(ring.position);
		lamp.rotation.y = Math.PI / 2;
		lamp.scale.z = 0.45;
		body.add(lamp);
		// bullet indicators above the headlights
		const ind = new THREE.Mesh(new THREE.SphereGeometry(0.045, 24, 12), amber);
		ind.scale.set(1.6, 1, 1);
		ind.position.set(L / 2 + 0.0, 1.22, z * 1.08);
		body.add(ind);
	}
	// fresh-air vent under the windshield
	const vent = new THREE.Mesh(new RoundedBoxGeometry(0.02, 0.025, 0.8, 2, 0.01), new THREE.MeshStandardMaterial({ color: '#3a3330', roughness: 0.8 }));
	vent.position.set(L / 2 + 0.035, 1.24, 0);
	body.add(vent);

	await pause();
	// ---------- rear: engine louvres, tail lights, engine lid seam
	for (const z of [side, -side]) {
		for (let i = 0; i < 9; i++) {
			const louver = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.012, 0.012), dark);
			louver.position.set(-1.65, 1.0 + i * 0.03, z + (z > 0 ? 0.004 : -0.004));
			louver.rotation.x = z > 0 ? -0.5 : 0.5;
			body.add(louver);
		}
	}
	for (const z of [0.7, -0.7]) {
		const tail = new THREE.Mesh(new THREE.SphereGeometry(0.06, 24, 12), red);
		tail.scale.set(0.5, 1.4, 1);
		tail.position.set(-L / 2 - 0.0, 0.92, z);
		body.add(tail);
	}
	// engine lid outline + handle
	for (const [y, h, z, d] of [[0.95, 0.012, 0, 1.0], [0.45, 0.012, 0, 1.0], [0.7, 0.5, 0.5, 0.012], [0.7, 0.5, -0.5, 0.012]]) {
		const edge = new THREE.Mesh(new THREE.BoxGeometry(0.01, h, d), seamLine);
		edge.position.set(-L / 2 - 0.11, y, z);
		body.add(edge);
	}
	const lidHandle = new THREE.Mesh(new RoundedBoxGeometry(0.03, 0.04, 0.16, 2, 0.012), chrome);
	lidHandle.position.set(-L / 2 - 0.12, 0.86, 0);
	body.add(lidHandle);
	// licence plate (blank)
	const plate = new THREE.Mesh(new RoundedBoxGeometry(0.01, 0.12, 0.36, 2, 0.01), new THREE.MeshStandardMaterial({ color: '#f4f1ea', roughness: 0.5 }));
	plate.position.set(-L / 2 - 0.12, 0.58, 0);
	body.add(plate);

	await pause();
	// ---------- doors: seams, handles, hinges
	const seamMat = new THREE.MeshStandardMaterial({ color: '#2a1a14', roughness: 1 });
	const seams = [
		[1.48, 1.08, 1.06], // cab door front
		[0.95, 1.08, 1.06], // cab door rear
		[0.25, 1.08, 1.06],
		[-0.55, 1.08, 1.06]
	];
	for (const [x, y, h] of seams) {
		for (const z of [side + 0.001, -side - 0.001]) {
			const seam = new THREE.Mesh(new THREE.BoxGeometry(0.008, h, 0.004), seamMat);
			seam.position.set(x, y + 0.02, z);
			body.add(seam);
		}
	}
	for (const [x] of [[1.02], [0.33], [-0.47]]) {
		for (const z of [side + 0.01, -side - 0.01]) {
			const handle = new THREE.Mesh(new RoundedBoxGeometry(0.14, 0.03, 0.025, 2, 0.01), chrome);
			handle.position.set(x, 1.0, z);
			body.add(handle);
		}
	}

	await pause();
	// ---------- mirrors
	for (const z of [1, -1]) {
		const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.32, 8), chrome);
		arm.position.set(L / 2 - 0.3, 1.32, z * (halfW + 0.12));
		arm.rotation.x = z * 1.1;
		body.add(arm);
		const mirror = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.02, 24), chrome);
		mirror.position.set(L / 2 - 0.3, 1.45, z * (halfW + 0.25));
		mirror.rotation.z = Math.PI / 2;
		body.add(mirror);
		const face = new THREE.Mesh(new THREE.CircleGeometry(0.055, 24), glass);
		face.position.set(L / 2 - 0.311, 1.45, z * (halfW + 0.25));
		face.rotation.y = -Math.PI / 2;
		body.add(face);
	}

	await pause();
	// ---------- bumpers with over-riders
	for (const x of [L / 2 + 0.06, -L / 2 - 0.06]) {
		const bar = new THREE.Mesh(new RoundedBoxGeometry(0.09, 0.11, W + 0.05, 4, 0.04), chrome);
		bar.position.set(x, 0.42, 0);
		bar.castShadow = true;
		body.add(bar);
		for (const z of [0.45, -0.45]) {
			const rider = new THREE.Mesh(new RoundedBoxGeometry(0.07, 0.28, 0.06, 3, 0.025), chrome);
			rider.position.set(x + Math.sign(x) * 0.02, 0.48, z);
			body.add(rider);
		}
	}

	await pause();
	// ---------- roof rack + luggage
	const rack = new THREE.Group();
	rack.position.y = H + 0.06;
	const tube = (len, axis) => {
		const m = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, len, 10), chrome);
		if (axis === 'x') m.rotation.z = Math.PI / 2;
		if (axis === 'z') m.rotation.x = Math.PI / 2;
		return m;
	};
	for (const z of [0.68, -0.68]) {
		const rail = tube(2.6, 'x');
		rail.position.set(-0.1, 0.06, z);
		rack.add(rail);
	}
	for (let i = 0; i < 6; i++) {
		const bar = tube(1.36, 'z');
		bar.position.set(-1.35 + i * 0.5, 0.06, 0);
		rack.add(bar);
		for (const z of [0.68, -0.68]) {
			const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.1, 8), chrome);
			leg.position.set(-1.35 + i * 0.5, 0.0, z);
			rack.add(leg);
		}
	}
	if (rackLuggage) {
		const bags = [
			[-0.9, 0.0, 0.55, 0.34, 0.55, '#5b3420'],
			[-0.3, 0.2, 0.7, 0.26, 0.45, '#24484c'],
			[0.35, -0.15, 0.6, 0.3, 0.5, '#a87b2f'],
			[0.85, 0.3, 0.45, 0.22, 0.4, '#6e2630']
		];
		for (const [x, z, w, h, d, c] of bags) {
			const leather = new THREE.MeshStandardMaterial({ color: c, roughness: 0.7 });
			const bag = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, 0.04), leather);
			bag.position.set(x, 0.08 + h / 2, z);
			bag.rotation.y = (x * 7) % 0.3;
			bag.castShadow = true;
			rack.add(bag);
			const strap = new THREE.Mesh(new THREE.BoxGeometry(0.04, h + 0.01, d + 0.01), new THREE.MeshStandardMaterial({ color: '#2b2118', roughness: 0.9 }));
			strap.position.copy(bag.position);
			strap.rotation.copy(bag.rotation);
			rack.add(strap);
		}
		// rolled rug
		const rug = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 1.1, 24), new THREE.MeshStandardMaterial({ color: '#b8442f', roughness: 0.95 }));
		rug.rotation.x = Math.PI / 2;
		rug.position.set(-1.4, 0.19, 0.1);
		rack.add(rug);
	}
	body.add(rack);

	await pause();
	// ---------- wheels
	const wheels = [];
	for (const x of [WHEELBASE / 2, -WHEELBASE / 2]) {
		for (const z of [halfW - 0.12, -(halfW - 0.12)]) {
			await pause();
			const wheel = createWheel(tireMat, whitewall, chrome);
			wheel.position.set(x, WHEEL_R, z);
			if (z < 0) wheel.rotation.y = Math.PI;
			bus.add(wheel);
			wheels.push(wheel);
		}
	}

	bus.userData.wheels = wheels;
	bus.userData.body = body;
	bus.userData.wheelRadius = WHEEL_R;
	return bus;
}

/** Spin the wheels and give the body a little suspension bob. Call every frame. */
export function driveBus(bus, distance, time = 0, speed = 0) {
	const r = bus.userData.wheelRadius;
	for (const w of bus.userData.wheels) {
		w.userData.spin.rotation.z = -distance / r;
	}
	bus.userData.body.position.y = speed > 0.01 ? Math.sin(time * 14) * 0.012 : 0;
	bus.userData.body.rotation.z = speed > 0.01 ? Math.sin(time * 9) * 0.004 : 0;
}

function createWheel(tireMat, whitewall, chrome) {
	const wheel = new THREE.Group();
	const spin = new THREE.Group();
	wheel.add(spin);
	wheel.userData.spin = spin;
	// tyre profile, lathed around Y then turned to face sideways
	const pts = [];
	const r = WHEEL_R, inner = 0.2, half = 0.1;
	pts.push(new THREE.Vector2(inner, -half));
	for (let i = 0; i <= 16; i++) {
		const a = -Math.PI / 2 + (i / 16) * Math.PI;
		pts.push(new THREE.Vector2(r - 0.05 + Math.cos(a) * 0.05, Math.sin(a) * half));
	}
	pts.push(new THREE.Vector2(inner, half));
	const tire = new THREE.Mesh(new THREE.LatheGeometry(pts, 48), tireMat);
	tire.rotation.x = Math.PI / 2;
	tire.castShadow = true;
	spin.add(tire);
	// whitewall ring on the outer sidewall
	const ww = new THREE.Mesh(new THREE.RingGeometry(0.22, 0.29, 48), whitewall);
	ww.position.z = half + 0.002;
	spin.add(ww);
	// steel rim and domed hubcap
	const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.18, 32), new THREE.MeshStandardMaterial({ color: '#f1e6cf', roughness: 0.4, metalness: 0.2 }));
	rim.rotation.x = Math.PI / 2;
	spin.add(rim);
	const cap = new THREE.Mesh(new THREE.SphereGeometry(0.13, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), chrome);
	cap.rotation.x = Math.PI / 2;
	cap.scale.y = 0.45;
	cap.position.z = half + 0.005;
	spin.add(cap);
	// lug bolts so the spin reads
	for (let i = 0; i < 5; i++) {
		const a = (i / 5) * Math.PI * 2;
		const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.02, 8), chrome);
		bolt.rotation.x = Math.PI / 2;
		bolt.position.set(Math.cos(a) * 0.16, Math.sin(a) * 0.16, half + 0.004);
		spin.add(bolt);
	}
	return wheel;
}

function paneMesh(w, h, glass, rubber) {
	const g = new THREE.Group();
	const seal = new THREE.Mesh(new RoundedBoxGeometry(w + 0.05, h + 0.05, 0.012, 3, 0.04), rubber);
	const pane = new THREE.Mesh(new RoundedBoxGeometry(w, h, 0.018, 3, 0.035), glass);
	pane.position.z = 0.004;
	g.add(seal, pane);
	return g;
}

function addPane(parent, x, y, z, w, h, rotY, glass, rubber) {
	const p = paneMesh(w, h, glass, rubber);
	p.position.set(x, y, z);
	p.rotation.y = rotY;
	if (Math.abs(rotY) === Math.PI / 2) p.rotation.y = rotY;
	parent.add(p);
	return p;
}

/** Car paint with clearcoat, split into two tones with the classic V on the nose. */
function paintMaterial(lower, upper, envIntensity) {
	const m = new THREE.MeshPhysicalMaterial({
		color: '#ffffff',
		metalness: 0.05,
		roughness: 0.32,
		clearcoat: 1,
		clearcoatRoughness: 0.06,
		envMapIntensity: envIntensity
	});
	const uniforms = {
		uLower: { value: new THREE.Color(lower) },
		uUpper: { value: new THREE.Color(upper) },
		uBelt: { value: BELT },
		uVBottom: { value: V_BOTTOM },
		uNoseX: { value: L / 2 - 0.42 },
		uHalfW: { value: W / 2 }
	};
	m.onBeforeCompile = (shader) => {
		Object.assign(shader.uniforms, uniforms);
		shader.vertexShader = shader.vertexShader
			.replace('#include <common>', '#include <common>\nvarying vec3 vBusPos;')
			.replace('#include <begin_vertex>', '#include <begin_vertex>\nvBusPos = position;');
		shader.fragmentShader = shader.fragmentShader
			.replace(
				'#include <common>',
				`#include <common>
				varying vec3 vBusPos;
				uniform vec3 uLower; uniform vec3 uUpper;
				uniform float uBelt; uniform float uVBottom; uniform float uNoseX; uniform float uHalfW;`
			)
			.replace(
				'vec4 diffuseColor = vec4( diffuse, opacity );',
				`float line = uBelt;
				if (vBusPos.x > uNoseX) {
					float t = clamp(abs(vBusPos.z) / (uHalfW * 0.78), 0.0, 1.0);
					float vLine = mix(uVBottom, uBelt + 0.05, t);
					float k = smoothstep(uNoseX, uNoseX + 0.18, vBusPos.x);
					line = mix(uBelt, vLine, k);
				}
				float isUpper = smoothstep(line - 0.004, line + 0.004, vBusPos.y);
				vec4 diffuseColor = vec4( mix(uLower, uUpper, isUpper), opacity );`
			);
	};
	m.customProgramCacheKey = () => `bus-paint-${lower}-${upper}`;
	return m;
}
