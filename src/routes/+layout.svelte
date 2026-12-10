<script lang="ts">
	import '../app.css';
	import favicon from '#lib/assets/favicon.svg';
	import SiteNav from '#lib/components/SiteNav.svelte';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
	<title>Eclipse · Travel & Music Fest</title>
	<meta name="description" content="Eclipse travel and music festival. New Years Edition at Lake Langano." />
</svelte:head>

<SiteNav />
{@render children()}
