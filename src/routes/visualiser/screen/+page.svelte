<script lang="ts">
	import { onMount } from 'svelte';
	import '#lib/visualiser/visualiser.css';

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

<svelte:head><title>Eclipse visualiser, projector</title><meta name="description" content="The projector window of the Eclipse visualiser. Open the controls on another screen to run it." /></svelte:head>

<div bind:this={root}></div>
