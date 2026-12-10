<script lang="ts">
	import { page } from '$app/state';
	import { navLinks } from '#lib/config/nav.ts';
</script>

<header>
	<a class="logo" href="/" aria-label="Eclipse home">
		<span class="ring" aria-hidden="true"></span>
		<span>Eclipse</span>
	</a>
	<nav aria-label="Main">
		{#each navLinks as link (link.href)}
			<a
				href={link.href}
				aria-current={page.url.pathname === link.href ||
				(link.href !== '/' && page.url.pathname.startsWith(link.href))
					? 'page'
					: undefined}>{link.label}</a
			>
		{/each}
	</nav>
</header>

<style>
	header {
		position: fixed;
		top: 1rem;
		left: 1rem;
		right: 1rem;
		z-index: 20;
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
		pointer-events: none;
	}
	header > * {
		pointer-events: auto;
	}
	.logo {
		display: inline-flex;
		align-items: center;
		gap: 0.6rem;
		font-family: var(--font-display);
		font-size: 1.6rem;
		color: var(--paper);
		text-decoration: none;
	}
	.ring {
		width: 1.6rem;
		height: 1.6rem;
		border-radius: 50%;
		background: var(--ink);
		box-shadow:
			0 0 0 3px var(--corona),
			0 0 18px 4px rgba(255, 182, 39, 0.7);
		animation: pulse 3s ease-in-out infinite;
	}
	nav {
		display: flex;
		gap: 0.4rem;
		padding: 0.35rem;
		border: 3px solid var(--ink);
		border-radius: 999px;
		background: var(--paper);
		box-shadow: var(--pop);
	}
	nav a {
		padding: 0.45rem 0.95rem;
		border-radius: 999px;
		color: var(--ink);
		font-weight: 700;
		text-decoration: none;
		white-space: nowrap;
	}
	@media (max-width: 480px) {
		.logo span:last-child {
			display: none;
		}
		nav {
			max-width: calc(100vw - 4.5rem);
			overflow-x: auto;
			scrollbar-width: none;
		}
		nav a {
			padding: 0.4rem 0.7rem;
			font-size: 0.85rem;
		}
	}
	nav a:hover {
		background: rgba(255, 182, 39, 0.35);
	}
	nav a[aria-current='page'] {
		background: var(--corona);
	}
	@keyframes pulse {
		50% {
			box-shadow:
				0 0 0 3px var(--corona),
				0 0 30px 8px rgba(255, 182, 39, 0.9);
		}
	}
</style>
