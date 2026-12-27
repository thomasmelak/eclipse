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

<svelte:head><title>Eclipse visualiser</title></svelte:head>

<div bind:this={root}></div>
