<script lang="ts">
	import { onMount } from 'svelte';
	import '#lib/visualiser/visualiser.css';

	let root: HTMLDivElement;
	onMount(() => {
		let stop: (() => void) | undefined;
		let left = false;
		import('#lib/visualiser/desk.js').then(({ mountDesk }) => {
			if (!left) stop = mountDesk(root, { screenUrl: '/visualiser/screen', homeUrl: '/' });
		});
		return () => {
			left = true;
			stop?.();
		};
	});
</script>

<svelte:head><title>Eclipse visualiser</title><meta name="description" content="Live visuals for the Eclipse festival. Four scenes follow the music through a microphone and play on a projector, with your own text and sponsor logos." /></svelte:head>

<div bind:this={root}></div>
