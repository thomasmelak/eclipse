<script lang="ts">
	import { onMount } from 'svelte';
	import { world } from '#lib/journey/world.svelte.ts';
	import { routeStops } from '#lib/config/edition.ts';

	let canvas: HTMLCanvasElement;
	let labels: HTMLDivElement;

	onMount(() =>
		world.mount(
			canvas,
			labels,
			routeStops.map((s) => ({ id: s.id, name: s.name, at: s.at, tag: s.id === 'ziway' ? 'Lunch' : undefined }))
		)
	);
</script>

<canvas class="world" aria-hidden="true" bind:this={canvas}></canvas>
<div class="labels" aria-hidden="true" bind:this={labels}></div>

{#if world.askSound}
	<div class="sound-ask" role="dialog" aria-label="Play sound">
		<p><b>This trip has a soundtrack.</b> It starts quiet in Addis and gets louder all the way to Langano. Play sound?</p>
		<div class="row">
			<button class="btn small" onclick={() => world.startSound()}>Play sound</button>
			<button class="btn small ghost" onclick={() => world.stopSound()}>Not now</button>
		</div>
	</div>
{/if}
