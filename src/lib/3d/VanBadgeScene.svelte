<script lang="ts">
	import { T, useTask, useThrelte } from '@threlte/core';
	import CamperVan from './CamperVan.svelte';

	useThrelte().renderer.setClearColor(0x000000, 0);
	let turn = $state(-0.6);
	useTask((delta) => (turn += delta * 0.5));
</script>

<T.PerspectiveCamera makeDefault position={[0, 2.4, 6.2]} fov={38} oncreate={(ref) => ref.lookAt(0, 0.8, 0)} />
<T.HemisphereLight args={['#fff3d6', '#3b1f5c', 1.4]} />
<T.DirectionalLight position={[4, 6, 5]} intensity={2} />
<T.Mesh position.y={-0.01} rotation.x={-Math.PI / 2}>
	<T.CircleGeometry args={[2.2, 48]} />
	<T.MeshStandardMaterial color="#3b1f5c" />
</T.Mesh>
<CamperVan rotation={[0, turn, 0]} speed={0.6} />
