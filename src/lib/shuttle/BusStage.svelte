<!--
  The live bus, in 3D: the shared journey scene in a framed stage
  instead of the full-page background.
-->
<script lang="ts">
	import { browser } from '$app/env';
	import { Canvas } from '@threlte/core';
	import JourneyScene from '#lib/3d/JourneyScene.svelte';
	import type { Snippet } from 'svelte';

	let { progress, children }: { progress: number; children?: Snippet } = $props();
</script>

<div class="stage">
	<div class="canvas" aria-hidden="true">
		{#if browser}
			<Canvas shadows>
				<JourneyScene {progress} />
			</Canvas>
		{/if}
	</div>
	{@render children?.()}
</div>

<style>
	.stage {
		position: relative;
		min-height: min(68vh, 600px);
		border: 3px solid var(--ink);
		border-radius: 28px;
		overflow: hidden;
		box-shadow: 0 12px 0 var(--ink);
		background:
			radial-gradient(ellipse at 70% 20%, rgba(255, 182, 39, 0.3), transparent 55%),
			linear-gradient(180deg, var(--night) 0%, var(--dusk) 50%, #c4497a 85%, #ff8a3d 100%);
	}
	@media (max-width: 640px) {
		.stage {
			min-height: 0;
			aspect-ratio: 4 / 5;
		}
	}
	.canvas {
		position: absolute;
		inset: 0;
		z-index: 0;
	}
</style>
