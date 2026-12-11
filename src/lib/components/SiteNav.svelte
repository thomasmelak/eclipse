<script lang="ts">
	import { page } from '$app/state';
	import { navLinks } from '#lib/config/nav.ts';
	import { world } from '#lib/journey/world.svelte.ts';

	const current = (href: string) =>
		page.url.pathname === href || (href !== '/' && page.url.pathname.startsWith(href)) ? 'page' : undefined;
</script>

<header class="nav">
	<a class="pill logo" href="/">ECLIPSE</a>
	<button class="pill theme-toggle" onclick={() => world.toggleTheme()} aria-label="Switch colour scheme">
		{world.theme === 'light' ? 'Dark' : 'Light'}
	</button>
	<button class="pill sound-toggle" aria-pressed={world.soundOn} onclick={() => (world.soundOn ? world.stopSound() : world.startSound())}>
		{world.soundOn ? 'Mute' : 'Sound'}
	</button>
	<nav class="pill" aria-label="Main">
		{#each navLinks as link (link.href)}
			<a href={link.href} aria-current={current(link.href)}>{link.label}</a>
		{/each}
	</nav>
</header>
