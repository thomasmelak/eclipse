<!-- The camper van idling on a little turntable. Decorative. -->
<script lang="ts">
	import { browser } from '$app/env';
	import { Canvas } from '@threlte/core';
	import VanBadgeScene from './VanBadgeScene.svelte';

	let { size = 260 }: { size?: number } = $props();
</script>

<div class="badge" style:width="{size}px" style:height="{size}px" aria-hidden="true">
	{#if browser}
		<Canvas>
			<VanBadgeScene />
		</Canvas>
	{/if}
</div>

<style>
	.badge {
		border-radius: 50%;
		background: radial-gradient(circle at 50% 40%, #ffd36b 0%, var(--corona) 45%, var(--van) 100%);
		box-shadow:
			0 0 0 6px var(--night),
			0 0 0 10px var(--corona),
			0 0 60px 10px rgba(255, 182, 39, 0.45);
		overflow: hidden;
	}
</style>
