// @ts-nocheck
// The party bus: at night the windows glow in shifting colours and spill light onto the road.
// With the soundtrack on, the lights land on the kick.
import * as THREE from 'three';

const HUES = ['#ff3da8', '#3de0ff', '#9b6bff', '#ffb43d'].map((c) => new THREE.Color(c));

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

export function createParty() {
	const root = new THREE.Group();
	root.name = 'party';

	// coloured light spilling out under and around the bus
	const glow = new THREE.Mesh(new THREE.PlaneGeometry(11, 7), glowMaterial());
	glow.rotation.x = -Math.PI / 2;
	glow.renderOrder = 4;
	glow.visible = false; // Sir: no light under the van, the windows carry the party
	root.add(glow);

	let glass = [];
	let idle = 0;
	const peak = { low: 0.05, mid: 0.05, high: 0.05 };
	const col = new THREE.Color('#ff3da8'), next = new THREE.Color(), target = new THREE.Color(), shown = new THREE.Color();
	const WHITE = new THREE.Color('#ffffff');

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
			glow.position.y = 0.04;
		},
		update({ dt, music, energy, light }) {
			const night = !light;
			root.visible = night;
			if (Number.isFinite(dt)) idle += dt;
			if (!night) {
				for (const m of glass) { m.emissive.copy(m.userData.baseEmissive); m.emissiveIntensity = 1; }
				return;
			}
			let bright, sparkle, swell;
			if (music) {
				// follow what is playing: kick and bass flash the windows, chords swell the light on the road,
				// hats add a white sparkle, and the colour moves on every bar
				const norm = (v, key) => (peak[key] = Math.max(peak[key] * 0.997, v, 0.05), v / peak[key]);
				const low = norm(music.low, 'low'), mid = norm(music.mid, 'mid'), high = norm(music.high, 'high');
				bright = 0.15 + 4.2 * Math.pow(low, 2.2);
				swell = 0.15 + 0.85 * mid;
				sparkle = Math.pow(high, 3) * 0.6;
				const bar = Math.floor(music.beat / 4);
				const nn = HUES.length;
				target.copy(HUES[((bar % nn) + nn) % nn]);
				col.lerp(target, 1 - Math.exp(-(dt || 0) * 10));
			} else {
				// no music: a soft, slowly shifting glow, like the party is waiting for the first track
				bright = 0.55 + 0.15 * Math.sin(idle * 0.9);
				swell = 0.35;
				sparkle = 0;
				const h = idle * 0.08, nn = HUES.length, k = Math.floor(h);
				col.copy(HUES[k % nn]).lerp(next.copy(HUES[(k + 1) % nn]), h - k);
			}
			shown.copy(col).lerp(WHITE, sparkle);
			for (const m of glass) {
				m.emissive.copy(shown);
				m.emissiveIntensity = bright * (0.6 + 0.4 * Math.max(energy, music ? 0.6 : 0));
			}
			const g = glow.material.uniforms;
			g.uColor.value.copy(shown);
			g.uAmt.value = (0.12 + 0.35 * Math.min(bright, 3) / 3 + 0.3 * swell) * (music ? 1 : 0.6);
		}
	};
}
