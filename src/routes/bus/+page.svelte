<script lang="ts">
	import { onMount } from 'svelte';
	import BusStage from '#lib/shuttle/BusStage.svelte';
	import RoadStrip from '#lib/shuttle/RoadStrip.svelte';
	import RouteMap from '#lib/shuttle/RouteMap.svelte';
	import { STATUS_EMOJI, STATUS_LABEL, STATUS_LINE } from '#lib/shuttle/types.ts';
	import { ago, formatDeparture } from '#lib/shuttle/format.ts';
	import type { LiveData } from '#lib/shuttle/live.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	let live = $state<LiveData | null>(null);
	let picked = $state('');
	let now = $state(Date.now());

	const trips = $derived(live?.trips ?? data.trips);
	const settings = $derived(live?.settings ?? data.settings);
	const bus = $derived(trips.find((t) => t.id === (picked || data.selected)) ?? trips[0]);
	const lunchLine = $derived(
		`${settings.lunchPlace}, about ${settings.lunchMinutes} minutes`
	);

	onMount(() => {
		const refresh = async () => {
			now = Date.now();
			if (document.hidden) return;
			try {
				const r = await fetch('/api/bus', { cache: 'no-store' });
				if (r.ok) live = await r.json();
			} catch {
				// Spotty signal on the road: keep showing the last known position.
			}
		};
		const timer = setInterval(refresh, 15_000);
		document.addEventListener('visibilitychange', refresh);
		return () => {
			clearInterval(timer);
			document.removeEventListener('visibilitychange', refresh);
		};
	});
</script>

<svelte:head><title>Bus tracker · Eclipse</title></svelte:head>

<main>
	<h1>Where’s the bus?</h1>

	{#if !bus}
		<div class="card empty">
			<p>No buses are scheduled yet. They’ll show up here as soon as the crew adds them.</p>
			<a class="btn" href="/shuttle">See pickup details</a>
		</div>
	{:else}
		{#if trips.length > 1}
			<div class="picker" role="group" aria-label="Choose a bus">
				{#each trips as t (t.id)}
					<button class:on={t.id === bus.id} aria-pressed={t.id === bus.id} onclick={() => (picked = t.id)}>
						{STATUS_EMOJI[t.status]} {t.busName}
					</button>
				{/each}
			</div>
		{/if}

		<BusStage progress={bus.progress}>
			<div class="sticker s-{bus.status}" aria-live="polite">
				<span class="big-emoji" aria-hidden="true">{STATUS_EMOJI[bus.status]}</span>
				<div>
					<p class="state">{STATUS_LABEL[bus.status]}</p>
					<p class="line">
						{bus.note || (bus.status === 'lunch_break' ? `Eating at ${lunchLine}.` : STATUS_LINE[bus.status])}
					</p>
					<p class="when">Updated {ago(bus.updatedAt, now)}</p>
				</div>
			</div>
		</BusStage>

		<section class="strip-wrap" aria-label="Progress along the road">
			<RoadStrip progress={bus.progress} lunchLabel="Lunch" />
		</section>

		<div class="below">
			<RouteMap buses={trips} pickupPoints={data.pickupPoints} highlight={bus.id} />
			<aside class="card">
				<h2>{bus.busName}</h2>
				<dl>
					<dt>Leaves</dt>
					<dd>{formatDeparture(bus.departsAt)}</dd>
					<dt>Pickup</dt>
					<dd>{bus.pickupName}</dd>
					<dt>Lunch</dt>
					<dd>{lunchLine}</dd>
					<dt>Arrives</dt>
					<dd>Lake Langano campsite</dd>
				</dl>
				<p>No seat yet? There’s still room on buses that haven’t left.</p>
				<a class="btn" href="/shuttle">Save a seat</a>
			</aside>
		</div>
	{/if}
</main>

<style>
	main {
		max-width: 1140px;
		margin: 0 auto;
		padding: 6.5rem 1.25rem 5rem;
	}
	h1 {
		font-size: clamp(3rem, 9vw, 6rem);
		color: var(--corona);
		transform: rotate(-3deg);
		transform-origin: left;
		text-shadow:
			3px 3px 0 var(--van),
			6px 6px 0 var(--dusk);
		margin-bottom: 0.4em;
	}
	.picker {
		display: flex;
		flex-wrap: wrap;
		gap: 0.6rem;
		margin-bottom: 1.25rem;
	}
	.picker button {
		font: 700 1rem var(--font-body);
		padding: 0.55rem 1.1rem;
		border-radius: 999px;
		border: 3px solid var(--ink);
		background: var(--paper);
		color: var(--ink);
		cursor: pointer;
		box-shadow: 0 4px 0 var(--ink);
	}
	.picker button.on {
		background: var(--corona);
	}
	.picker button:active {
		transform: translateY(3px);
		box-shadow: 0 1px 0 var(--ink);
	}

	.sticker {
		position: absolute;
		left: 1.25rem;
		top: 1.25rem;
		max-width: min(30rem, calc(100% - 2.5rem));
		display: flex;
		gap: 1rem;
		align-items: center;
		background: var(--paper);
		color: var(--ink);
		border: 3px solid var(--ink);
		border-radius: 22px;
		padding: 1rem 1.25rem;
		box-shadow: 0 8px 0 var(--ink);
		transform: rotate(-2deg);
		z-index: 2;
	}
	.s-delayed {
		background: var(--van);
	}
	.s-lunch_break {
		background: var(--lake);
	}
	.s-arrived {
		background: var(--corona);
	}
	.big-emoji {
		font-size: 3rem;
		line-height: 1;
	}
	.state {
		font-family: var(--font-display);
		font-size: clamp(1.6rem, 4vw, 2.2rem);
		line-height: 1.1;
		margin: 0;
	}
	.line {
		margin: 0.2rem 0 0;
		font-weight: 600;
	}
	.when {
		margin: 0.3rem 0 0;
		font-size: 0.85rem;
		opacity: 0.75;
	}

	.strip-wrap {
		margin: 2.5rem 0 1.5rem;
	}

	.below {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 0.9fr);
		gap: 2rem;
		align-items: start;
	}
	aside h2 {
		font-size: 2.4rem;
		color: var(--dusk);
	}
	dl {
		display: grid;
		grid-template-columns: auto 1fr;
		gap: 0.4rem 1.25rem;
		margin: 0 0 1.25rem;
	}
	dt {
		font-weight: 800;
	}
	dd {
		margin: 0;
	}
	.empty {
		max-width: 32rem;
	}
	@media (max-width: 800px) {
		.below {
			grid-template-columns: 1fr;
		}
		.sticker {
			left: 0.75rem;
			right: 0.75rem;
			top: 0.75rem;
		}
	}
</style>
