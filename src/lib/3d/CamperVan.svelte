<!--
  The Eclipse mascot: a retro split-window camper van built from primitives.
  Reusable anywhere in a Threlte scene (journey, bus status, ...).
  Faces +X. Pass `speed` (units/sec) to spin the wheels and bounce the body.
-->
<script lang="ts">
	import { T, useTask } from '@threlte/core';
	import { RoundedBoxGeometry } from '@threlte/extras';
	import type { Group } from 'three';

	interface Props {
		lower?: string;
		upper?: string;
		speed?: number;
		luggage?: boolean;
		position?: [number, number, number];
		rotation?: [number, number, number];
		scale?: number;
	}

	let {
		lower = '#ff6b35',
		upper = '#fff3d6',
		speed = 0,
		luggage = true,
		position = [0, 0, 0],
		rotation = [0, 0, 0],
		scale = 1
	}: Props = $props();

	const wheelRadius = 0.32;
	let spin = $state(0);
	let bounce = $state(0);
	let t = 0;

	useTask((delta) => {
		t += delta;
		spin -= (speed * delta) / wheelRadius;
		bounce = speed > 0.01 ? Math.sin(t * 18) * 0.025 : Math.sin(t * 2) * 0.01;
	});

	const wheels: [number, number][] = [
		[0.95, 0.62],
		[0.95, -0.62],
		[-0.95, 0.62],
		[-0.95, -0.62]
	];
	const sideWindows = [-0.85, -0.35, 0.15];
	const bags: [number, number, number, string][] = [
		[-0.6, 0.12, 0.15, '#c0392b'],
		[0.05, 0.1, -0.2, '#2e86ab'],
		[0.55, 0.14, 0.1, '#f4d35e']
	];
</script>

<T.Group {position} {rotation} scale={scale}>
	<T.Group position.y={wheelRadius + bounce}>
		<!-- lower body -->
		<T.Mesh position.y={0.38} castShadow>
			<RoundedBoxGeometry args={[2.6, 0.75, 1.3]} radius={0.18} />
			<T.MeshStandardMaterial color={lower} roughness={0.45} />
		</T.Mesh>
		<!-- upper body -->
		<T.Mesh position.y={1.02} castShadow>
			<RoundedBoxGeometry args={[2.5, 0.6, 1.26]} radius={0.22} />
			<T.MeshStandardMaterial color={upper} roughness={0.5} />
		</T.Mesh>
		<!-- the V on the nose -->
		<T.Mesh position={[1.31, 0.62, 0]} rotation.y={Math.PI / 2}>
			<T.PlaneGeometry args={[0.9, 0.5]} />
			<T.MeshStandardMaterial color={upper} />
		</T.Mesh>
		<!-- split windshield -->
		{#each [0.3, -0.3] as z (z)}
			<T.Mesh position={[1.26, 1.04, z]} rotation.y={Math.PI / 2}>
				<T.PlaneGeometry args={[0.5, 0.38]} />
				<T.MeshStandardMaterial color="#1b2a3a" metalness={0.6} roughness={0.15} />
			</T.Mesh>
		{/each}
		<!-- side windows -->
		{#each sideWindows as x (x)}
			{#each [0.635, -0.635] as z (z)}
				<T.Mesh position={[x, 1.04, z]} rotation.y={z > 0 ? 0 : Math.PI}>
					<T.PlaneGeometry args={[0.4, 0.32]} />
					<T.MeshStandardMaterial color="#1b2a3a" metalness={0.6} roughness={0.15} />
				</T.Mesh>
			{/each}
		{/each}
		<!-- headlights -->
		{#each [0.42, -0.42] as z (z)}
			<T.Mesh position={[1.3, 0.48, z]} rotation.z={Math.PI / 2}>
				<T.CylinderGeometry args={[0.11, 0.11, 0.06, 20]} />
				<T.MeshStandardMaterial color="#fff6c8" emissive="#ffd36b" emissiveIntensity={1.4} />
			</T.Mesh>
		{/each}
		<!-- bumpers -->
		{#each [1.33, -1.33] as x (x)}
			<T.Mesh position={[x, 0.08, 0]}>
				<T.BoxGeometry args={[0.08, 0.08, 1.36]} />
				<T.MeshStandardMaterial color="#d9d9d9" metalness={0.9} roughness={0.25} />
			</T.Mesh>
		{/each}
		<!-- roof rack + luggage -->
		{#if luggage}
			<T.Group position.y={1.36}>
				<T.Mesh>
					<T.BoxGeometry args={[1.8, 0.04, 1.0]} />
					<T.MeshStandardMaterial color="#3a3a3a" metalness={0.7} />
				</T.Mesh>
				{#each bags as [x, y, z, color] (x)}
					<T.Mesh position={[x, y, z]} castShadow>
						<RoundedBoxGeometry args={[0.5, 0.22, 0.45]} radius={0.06} />
						<T.MeshStandardMaterial {color} roughness={0.8} />
					</T.Mesh>
				{/each}
			</T.Group>
		{/if}
	</T.Group>

	<!-- wheels -->
	{#each wheels as [x, z] (`${x}${z}`)}
		<T.Group position={[x, wheelRadius, z]} rotation.z={spin}>
			<T.Mesh rotation.x={Math.PI / 2} castShadow>
				<T.CylinderGeometry args={[wheelRadius, wheelRadius, 0.22, 24]} />
				<T.MeshStandardMaterial color="#1a1a1a" roughness={0.9} />
			</T.Mesh>
			<T.Mesh rotation.x={Math.PI / 2} position.z={z > 0 ? 0.115 : -0.115}>
				<T.CylinderGeometry args={[0.15, 0.15, 0.01, 16]} />
				<T.MeshStandardMaterial color="#f6ead2" metalness={0.5} />
			</T.Mesh>
		</T.Group>
	{/each}
</T.Group>
