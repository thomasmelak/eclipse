<script lang="ts">
	import { onMount } from 'svelte';
	import '#lib/visualiser/visualiser.css';
	import { FONT_HREF } from '#lib/visualiser/fonts.js';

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

<svelte:head><title>Eclipse visualiser</title><link rel="stylesheet" href={FONT_HREF} /></svelte:head>

<div bind:this={root}></div>
