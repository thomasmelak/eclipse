<script lang="ts">
	import { T, useTask, useThrelte } from '@threlte/core';
	import { HTML, Sparkles, Stars } from '@threlte/extras';
	import { Color, Fog, Vector3, type PerspectiveCamera } from 'three';
	import CamperVan from './CamperVan.svelte';
	import { headingAt, pointAt, ribbonGeometry, rng } from './route.ts';
	import { routeStops, type RouteStop } from '#lib/config/edition.ts';

	interface Props {
		/** 0 = Addis Ababa, 1 = Lake Langano. */
		progress: number;
	}
	let { progress }: Props = $props();

	const { scene, renderer } = useThrelte();
	renderer.setClearColor(0x000000, 0);
	scene.fog = new Fog('#3b1f5c', 45, 150);

	const road = ribbonGeometry(5.5);
	const shoulder = ribbonGeometry(8, 400, 0.005);

	// Scenery, generated once and identical on every visit.
	const rand = rng(42);
	const trees: { pos: [number, number, number]; s: number }[] = [];
	for (let i = 0; i < 140; i++) {
		const t = rand();
		const p = pointAt(t);
		const side = rand() > 0.5 ? 1 : -1;
		const off = 9 + rand() * 40;
		trees.push({ pos: [p.x + (rand() - 0.5) * 12, 0, p.z + side * off], s: 0.7 + rand() * 0.9 });
	}
	const dashes = Array.from({ length: 120 }, (_, i) => {
		const t = (i + 0.5) / 120;
		const p = pointAt(t);
		return { pos: [p.x, 0.03, p.z] as [number, number, number], rot: headingAt(t) };
	});
	const stops = routeStops.map((s: RouteStop) => ({ ...s, pos: pointAt(s.at) }));
	const end = pointAt(1);
	const eclipsePos = new Vector3(end.x + 60, 16, end.z - 6);

	let current = $state(0);
	let speed = $state(0);
	let vanPos = $state<[number, number, number]>([0, 0, 0]);
	let vanHeading = $state(0);

	let camera = $state<PerspectiveCamera>();
	const camPos = new Vector3(-12, 8, 10);
	const look = new Vector3();
	const desired = new Vector3();
	const ahead = new Vector3();

	const dusk = new Color('#ff9a3c');
	const night = new Color('#ffcf7a');
	let sunColor = $state('#ff9a3c');

	useTask((delta) => {
		const prev = current;
		current += (progress - current) * Math.min(1, delta * 3);
		speed = (Math.abs(current - prev) * 214) / Math.max(delta, 1e-4);

		const p = pointAt(current);
		vanPos = [p.x, 0, p.z];
		vanHeading = headingAt(current);

		// chase camera: behind, above and a little to the side of the van
		pointAt(Math.min(1, current + 0.04), ahead);
		const back = new Vector3(Math.cos(vanHeading), 0, -Math.sin(vanHeading)).multiplyScalar(-11);
		desired.set(p.x + back.x + 3, 6.5 - current * 1.5, p.z + back.z + 7);
		// on arrival, tilt up to the eclipse over the lake
		const k = Math.max(0, (current - 0.85) / 0.15);
		const arrive = k * k * (3 - 2 * k);
		ahead.setY(1).lerp(eclipsePos, arrive * 0.28);
		desired.y += arrive * 1.2;
		camPos.lerp(desired, Math.min(1, delta * 2.5));
		look.lerp(ahead, Math.min(1, delta * 4));
		if (camera) {
			camera.position.copy(camPos);
			camera.lookAt(look);
		}
		sunColor = `#${dusk.clone().lerp(night, current).getHexString()}`;
	});
</script>

<T.PerspectiveCamera makeDefault bind:ref={camera} fov={50} near={0.1} far={400} />

<T.HemisphereLight args={['#ffd9a8', '#2a1430', 0.9]} />
<T.DirectionalLight position={[60, 40, -30]} intensity={2.2} color={sunColor} castShadow />
<T.AmbientLight intensity={0.25} />

<Stars radius={180} depth={60} count={2500} factor={5} fade />

<!-- ground -->
<T.Mesh rotation.x={-Math.PI / 2} position={[110, -0.02, 0]} receiveShadow>
	<T.PlaneGeometry args={[500, 300]} />
	<T.MeshStandardMaterial color="#5a3420" roughness={1} />
</T.Mesh>

<!-- road -->
<T.Mesh geometry={shoulder} receiveShadow>
	<T.MeshStandardMaterial color="#8a5a35" roughness={1} />
</T.Mesh>
<T.Mesh geometry={road} receiveShadow>
	<T.MeshStandardMaterial color="#2b2326" roughness={0.9} />
</T.Mesh>
{#each dashes as d, i (i)}
	<T.Mesh position={d.pos} rotation.y={d.rot}>
		<T.BoxGeometry args={[0.9, 0.02, 0.14]} />
		<T.MeshStandardMaterial color="#ffc23a" emissive="#ffb000" emissiveIntensity={0.6} />
	</T.Mesh>
{/each}

<!-- acacia trees -->
{#each trees as tree, i (i)}
	<T.Group position={tree.pos} scale={tree.s}>
		<T.Mesh position.y={1.2} castShadow>
			<T.CylinderGeometry args={[0.12, 0.2, 2.4, 6]} />
			<T.MeshStandardMaterial color="#3b2418" />
		</T.Mesh>
		<T.Mesh position.y={2.6} scale={[2.4, 0.45, 2.4]} castShadow>
			<T.SphereGeometry args={[1, 10, 6]} />
			<T.MeshStandardMaterial color="#2f4a22" roughness={1} flatShading />
		</T.Mesh>
	</T.Group>
{/each}

<!-- stops -->
{#each stops as stop (stop.id)}
	<T.Group position={[stop.pos.x, 0, stop.pos.z - 6]}>
		<T.Mesh position.y={2}>
			<T.CylinderGeometry args={[0.12, 0.12, 4, 8]} />
			<T.MeshStandardMaterial color="#f6ead2" />
		</T.Mesh>
		<T.Mesh position.y={4.3}>
			<T.TorusGeometry args={[0.45, 0.12, 12, 32]} />
			<T.MeshStandardMaterial color="#ffb000" emissive="#ffb000" emissiveIntensity={1.2} />
		</T.Mesh>
		<HTML position.y={5.6} center pointerEvents="none">
			<span class="stop-label">{stop.name}</span>
		</HTML>
	</T.Group>
{/each}

<!-- Lake Langano -->
<T.Mesh rotation.x={-Math.PI / 2} position={[end.x + 40, 0.02, end.z + 10]}>
	<T.CircleGeometry args={[34, 48]} />
	<T.MeshStandardMaterial color="#2ec4b6" metalness={0.3} roughness={0.2} />
</T.Mesh>
<Sparkles count={80} scale={[30, 6, 30]} position={[end.x + 4, 3, end.z]} size={6} color="#ffb000" />

<!-- the eclipse, rising over the lake -->
<T.Group position={[eclipsePos.x, eclipsePos.y, eclipsePos.z]} rotation.y={-Math.PI / 2}>
	<T.Mesh>
		<T.SphereGeometry args={[7, 48, 48]} />
		<T.MeshBasicMaterial color="#050505" fog={false} />
	</T.Mesh>
	<T.Mesh>
		<T.TorusGeometry args={[7.3, 0.5, 16, 80]} />
		<T.MeshBasicMaterial color="#ffd36b" fog={false} toneMapped={false} />
	</T.Mesh>
	<T.Mesh>
		<T.RingGeometry args={[7.6, 12, 64]} />
		<T.MeshBasicMaterial color="#ffb627" transparent opacity={0.3} fog={false} toneMapped={false} />
	</T.Mesh>
</T.Group>

<CamperVan position={vanPos} rotation={[0, vanHeading, 0]} speed={Math.min(speed, 25)} />

<style>
	.stop-label {
		display: inline-block;
		padding: 0.35rem 0.8rem;
		border-radius: 999px;
		background: var(--corona);
		color: var(--ink);
		font-family: var(--font-display);
		font-size: 0.85rem;
		
		white-space: nowrap;
		box-shadow: 0 4px 0 var(--van);
	}
</style>
