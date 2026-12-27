<script lang="ts">
	import { onMount } from 'svelte';
	import '#lib/visualiser/visualiser.css';
	import { FONT_HREF } from '#lib/visualiser/fonts.js';

	let root: HTMLDivElement;
	onMount(() => {
		let stop: (() => void) | undefined;
		let left = false;
		import('#lib/visualiser/screen.js').then(({ mountScreen }) => {
			if (!left) stop = mountScreen(root, { deskUrl: '/visualiser' });
		});
		return () => {
			left = true;
			stop?.();
		};
	});
</script>

<svelte:head><title>Eclipse visualiser, projector</title><link rel="stylesheet" href={FONT_HREF} /></svelte:head>

<div bind:this={root}></div>
