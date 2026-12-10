<script lang="ts">
	import Journey from '#lib/3d/Journey.svelte';
	import { currentEdition, routeStops } from '#lib/config/edition.ts';

	let scrollY = $state(0);
	let innerHeight = $state(1);
	let docHeight = $state(1);

	const fraction = $derived(
		Math.min(1, Math.max(0, scrollY / Math.max(1, docHeight - innerHeight)))
	);

	// Each section maps to a stop; interpolate between their positions on the road.
	const progress = $derived.by(() => {
		const f = fraction * (routeStops.length - 1);
		const i = Math.min(routeStops.length - 2, Math.floor(f));
		const local = f - i;
		return routeStops[i].at + (routeStops[i + 1].at - routeStops[i].at) * local;
	});

	const active = $derived(Math.round(fraction * (routeStops.length - 1)));

	function measure(node: HTMLElement) {
		const ro = new ResizeObserver(() => (docHeight = node.scrollHeight));
		ro.observe(node);
		return { destroy: () => ro.disconnect() };
	}
</script>

<svelte:window bind:scrollY bind:innerHeight />

<Journey {progress} />

<main use:measure>
	{#each routeStops as stop, i (stop.id)}
		<section class:active={active === i} class:first={i === 0}>
			{#if i === 0}
				<h1 class="title">Eclipse</h1>
				<p class="sub">
					{currentEdition.name}, {currentEdition.location}. Hop in, we're driving down from Addis.
				</p>
				<p class="hint">Scroll to drive <span aria-hidden="true">↓</span></p>
			{:else}
				<div class="postcard">
					<p class="stop-no">Stop {i} of {routeStops.length - 1}</p>
					<h2>{stop.name}</h2>
					<p class="line">{stop.line}</p>
					<p>{stop.blurb}</p>
					{#if i === routeStops.length - 1}
						<div class="ctas">
							<span class="btn">Tickets on Afromile</span>
							<a class="btn ghost" href="/bookings">Manage my room or tent</a>
						</div>
					{/if}
				</div>
			{/if}
		</section>
	{/each}
</main>

<div class="progress" aria-hidden="true">
	<div class="bar" style:width="{fraction * 100}%"></div>
	<span class="van" style:left="{fraction * 100}%">🚐</span>
</div>

<style>
	main {
		position: relative;
		z-index: 1;
	}
	section {
		min-height: 100vh;
		display: grid;
		align-content: end;
		justify-items: start;
		padding: 7rem 1.5rem 18vh;
		max-width: 1100px;
		margin: 0 auto;
	}
	section.first {
		align-content: center;
		justify-items: center;
		text-align: center;
	}
	.title {
		font-size: clamp(5rem, 18vw, 13rem);
		color: var(--corona);
		transform: rotate(-6deg);
		text-shadow:
			4px 4px 0 var(--van),
			8px 8px 0 var(--dusk),
			0 0 80px rgba(255, 182, 39, 0.55);
		margin: 0 0 0.2em;
	}
	.sub {
		font-size: clamp(1.1rem, 2.6vw, 1.5rem);
		max-width: 30ch;
		margin: 0;
		text-shadow: 0 2px 12px rgba(27, 16, 51, 0.9);
	}
	.hint {
		margin-top: 3rem;
		font-weight: 600;
		color: var(--lake);
	}
	.postcard {
		max-width: 26rem;
		background: var(--paper);
		color: var(--ink);
		border-radius: 6px;
		padding: 1.4rem 1.6rem 1.6rem;
		box-shadow: 0 18px 40px rgba(10, 4, 20, 0.45);
		/* postage-stamp edge */
		border-top: 10px dotted var(--van);
		transform: translateY(30px) rotate(-3deg);
		opacity: 0;
		transition:
			transform 0.6s cubic-bezier(0.34, 1.56, 0.64, 1),
			opacity 0.3s ease;
	}
	section:nth-child(odd) .postcard {
		justify-self: end;
		transform: translateY(30px) rotate(3deg);
	}
	section.active .postcard {
		opacity: 1;
		transform: rotate(-1.5deg);
	}
	section.active:nth-child(odd) .postcard {
		transform: rotate(1.5deg);
	}
	.stop-no {
		margin: 0;
		font-weight: 600;
		color: var(--van);
	}
	.postcard h2 {
		font-size: clamp(2rem, 5vw, 2.8rem);
		color: var(--dusk);
		margin: 0.15em 0 0.25em;
	}
	.line {
		font-weight: 800;
		font-size: 1.15rem;
		margin: 0 0 0.4em;
	}
	.ctas {
		display: flex;
		flex-wrap: wrap;
		gap: 0.8rem;
		margin-top: 1rem;
	}
	.progress {
		position: fixed;
		left: 1.5rem;
		right: 1.5rem;
		bottom: 1.2rem;
		height: 8px;
		z-index: 10;
		border-radius: 999px;
		background: rgba(255, 243, 214, 0.2);
	}
	.bar {
		height: 100%;
		border-radius: 999px;
		background: linear-gradient(90deg, var(--van), var(--corona));
	}
	.van {
		position: absolute;
		top: -1.4rem;
		font-size: 1.6rem;
		transform: translateX(-50%) scaleX(-1);
	}
</style>
