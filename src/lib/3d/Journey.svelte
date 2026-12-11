<script lang="ts">
	import { browser } from '$app/env';
	import { Canvas } from '@threlte/core';
	import JourneyScene from './JourneyScene.svelte';

	let { progress }: { progress: number } = $props();
</script>

<div class="journey" aria-hidden="true">
	{#if browser}
		<Canvas shadows>
			<JourneyScene {progress} />
		</Canvas>
	{/if}
</div>

<style>
	.journey {
		position: fixed;
		inset: 0;
		z-index: 0;
		isolation: isolate;
		background:
			radial-gradient(ellipse at 70% 20%, rgba(255, 182, 39, 0.3), transparent 55%),
			linear-gradient(180deg, #1b1033 0%, #3b1f5c 50%, #c4497a 85%, #ff8a3d 100%);
	}
</style>
