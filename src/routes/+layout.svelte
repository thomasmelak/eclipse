<script lang="ts">
	import '#lib/fonts.css';
	import '../app.css';
	import favicon from '#lib/assets/favicon.svg';
	import SiteNav from '#lib/components/SiteNav.svelte';
	import SiteFooter from '#lib/components/SiteFooter.svelte';
	import World from '#lib/components/World.svelte';
	import { page } from '$app/state';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();
	const home = $derived(page.url.pathname === '/');
	// the visualiser fills its own windows, with no road behind it
	const bare = $derived(page.url.pathname.startsWith('/visualiser'));
	$effect(() => {
		document.body.dataset.view = home ? 'home' : 'page';
	});
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
	<title>Eclipse, Lake Langano</title>
	{#if !bare}<meta name="description" content="Eclipse is a techno and Afro tech festival on the shore of Lake Langano, Ethiopia, from 30 December 2026 to 2 January 2027. Get tickets, book a stay and take the bus down from Addis." />{/if}
</svelte:head>

{#if bare}
	{@render children()}
{:else}
<World />
<div id="app">
	<SiteNav />
	{#if home}
		{@render children()}
	{:else}
		{#key page.url.pathname}<div class="sheet"><a class="to-road" href="/"><span aria-hidden="true">✕</span>Back to the road</a>{@render children()}</div>{/key}
	{/if}
	<SiteFooter />
</div>
{/if}
