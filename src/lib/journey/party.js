// @ts-nocheck
// The party bus: at night the windows glow in shifting colours and two big speakers on the roof
// push rings of sound out into the dark. With the soundtrack on, everything lands on the kick.
import * as THREE from 'three';

const HUES = ['#ff3da8', '#3de0ff', '#9b6bff', '#ffb43d'].map((c) => new THREE.Color(c));
const WAVES = 5;

function glowMaterial() {
	return new THREE.ShaderMaterial({
		transparent: true,
		depthWrite: false,
		blending: THREE.AdditiveBlending,
		polygonOffset: true,
		polygonOffsetFactor: -4,
		uniforms: { uColor: { value: new THREE.Color() }, uAmt: { value: 0 } },
		vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
		fragmentShader: `uniform vec3 uColor; uniform float uAmt; varying vec2 vUv;
			void main(){ vec2 p = (vUv - .5) * 2.; float r = length(p); float a = pow(max(1. - r, 0.), 2.2);
				gl_FragColor = vec4(uColor * a * uAmt, 1.); }`
	});
}

function speaker(ringMats) {
	const g = new THREE.Group();
	const cab = new THREE.Mesh(
		new THREE.BoxGeometry(0.78, 0.62, 0.62),
		new THREE.MeshStandardMaterial({ color: '#161616', roughness: 0.7 })
	);
	g.add(cab);
	const grey = new THREE.MeshStandardMaterial({ color: '#3a3a3a', roughness: 0.5, metalness: 0.3 });
	const black = new THREE.MeshStandardMaterial({ color: '#070707', roughness: 0.9 });
	const cones = [];
	for (const side of [1, -1]) {
		const face = new THREE.Group();
		face.position.z = side * 0.312;
		face.rotation.y = side > 0 ? 0 : Math.PI;
		// woofer: surround, cone, dust cap, and an LED ring that takes the party colour
		const surround = new THREE.Mesh(new THREE.RingGeometry(0.19, 0.25, 40), grey);
		const led = new THREE.Mesh(new THREE.RingGeometry(0.255, 0.275, 48), ringMats.led);
		const cone = new THREE.Mesh(new THREE.ConeGeometry(0.19, 0.08, 36, 1, true), black);
		cone.rotation.x = -Math.PI / 2;
		cone.position.z = 0.005;
		const cap = new THREE.Mesh(new THREE.CircleGeometry(0.06, 24), grey);
		cap.position.z = 0.045;
		const woofer = new THREE.Group();
		woofer.add(cone, cap);
		woofer.position.y = -0.06;
		surround.position.y = led.position.y = -0.06;
		// tweeter above it
		const tw = new THREE.Mesh(new THREE.CircleGeometry(0.05, 20), grey);
		tw.position.set(0, 0.21, 0.002);
		const twLed = new THREE.Mesh(new THREE.RingGeometry(0.055, 0.067, 24), ringMats.led);
		twLed.position.copy(tw.position);
		surround.position.z = led.position.z = 0.001;
		face.add(surround, led, woofer, tw, twLed);
		g.add(face);
		cones.push(woofer);
	}
	return { group: g, cones };
}

export function createParty() {
	const root = new THREE.Group();
	root.name = 'party';
	const led = new THREE.MeshBasicMaterial({ color: '#ff3da8', toneMapped: false });
	const speakers = [speaker({ led }), speaker({ led })];
	speakers[0].group.position.set(-0.75, 0, 0);
	speakers[1].group.position.set(0.75, 0, 0);
	const rig = new THREE.Group();
	speakers.forEach((s) => rig.add(s.group));
	root.add(rig);

	// rings of sound, out of each side of the stack, toward the camera and away from it
	const ringGeo = new THREE.RingGeometry(0.92, 1, 72);
	const waves = [];
	for (const side of [1, -1]) {
		for (let i = 0; i < WAVES; i++) {
			const m = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false });
			const ring = new THREE.Mesh(ringGeo, m);
			ring.userData = { side, i };
			ring.renderOrder = 5;
			root.add(ring);
			waves.push(ring);
		}
	}

	// coloured light spilling out under and around the bus
	const glow = new THREE.Mesh(new THREE.PlaneGeometry(11, 7), glowMaterial());
	glow.rotation.x = -Math.PI / 2;
	glow.renderOrder = 4;
	root.add(glow);

	let glass = [];
	let roof = 2;
	let beats = 0, lastPhase = 0, idle = 0;
	const col = new THREE.Color(), next = new THREE.Color();

	return {
		root,
		// hang the party on a bus (the procedural one first, the detailed one when it arrives)
		attach(bus) {
			root.removeFromParent();
			glass = [];
			const seen = new Set();
			bus.traverse((n) => {
				if (!n.isMesh || n.parent === root || root.getObjectById(n.id)) return;
				if (n.material?.name === 'Glass' && !seen.has(n.material)) {
					seen.add(n.material);
					n.material.userData.baseEmissive ??= n.material.emissive.clone();
					glass.push(n.material);
				}
			});
			bus.add(root);
			const luggage = bus.getObjectByName('RoofRack_Luggage');
			if (luggage) luggage.visible = false;
			// stand the stack on whatever the roof is
			const saved = bus.rotation.clone();
			bus.rotation.set(0, 0, 0);
			bus.remove(root);
			bus.updateMatrixWorld(true);
			const box = new THREE.Box3().setFromObject(bus, true);
			bus.add(root);
			bus.rotation.copy(saved);
			roof = (box.max.y - bus.position.y) / (bus.scale.y || 1);
			rig.scale.setScalar(1.3);
			rig.position.set(-0.1, roof + 0.33, 0);
			glow.position.y = 0.04;
		},
		update({ dt, time, phase, energy, light }) {
			const night = light ? 0 : 1;
			root.visible = !!night;
			// with sound on the beat clock drives everything; without it a slow idle pulse stands in
			if (energy > 0.01) {
				if (phase < lastPhase - 0.5) beats++;
				lastPhase = phase;
			}
			if (Number.isFinite(dt)) idle += dt * 1.6;
			const on = energy > 0.01;
			let clock = on ? beats + phase : idle;
			if (!Number.isFinite(clock)) clock = 0;
			const kick = on && Number.isFinite(phase) ? Math.exp(-phase * 5.5) : 0.5 + 0.5 * Math.sin(idle * Math.PI * 2) * 0.5;
			const k = Math.floor(clock);
			const f = on ? THREE.MathUtils.smoothstep(clock - k, 0, 0.15) : clock - k;
			const n = HUES.length;
			col.copy(HUES[((k % n) + n) % n]).lerp(next.copy(HUES[(((k + 1) % n) + n) % n]), f);

			const level = on ? 0.35 + 0.65 * energy : 0.35;
			for (const m of glass) {
				if (!night) { m.emissive.copy(m.userData.baseEmissive); m.emissiveIntensity = 1; continue; }
				m.emissive.copy(col);
				m.emissiveIntensity = (1.2 + 3.5 * kick) * level;
			}
			if (!night) return;
			led.color.copy(col).multiplyScalar(0.4 + 1.4 * kick * level);
			for (const s of speakers) for (const c of s.cones) c.position.z = 0.01 + kick * 0.035 * level;

			const g = glow.material.uniforms;
			g.uColor.value.copy(col);
			g.uAmt.value = (0.3 + 0.7 * kick) * level;

			for (const w of waves) {
				const { side, i } = w.userData;
				const age = (((clock / WAVES) * 2 + i / WAVES) % 1 + 1) % 1;
				const s = 0.35 + age * 4.2;
				w.scale.set(s, s, s);
				w.position.set(rig.position.x, rig.position.y - 0.05, side * (0.35 + age * 1.6));
				w.material.color.copy(col);
				w.material.opacity = Math.pow(1 - age, 1.8) * (on ? 0.25 + 0.75 * energy : 0.35);
			}
		}
	};
}
