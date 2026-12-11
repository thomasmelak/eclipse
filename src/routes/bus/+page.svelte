<script lang="ts">
	import { onMount } from 'svelte';
	import { world } from '#lib/journey/world.svelte.ts';
	import RouteMap from '#lib/shuttle/RouteMap.svelte';
	import { shuttleStops } from '#lib/shuttle/geo.ts';
	import { STATUS_LABEL, STATUS_LINE } from '#lib/shuttle/types.ts';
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
	const lunch = $derived(`${settings.lunchPlace}, about ${settings.lunchMinutes} minutes`);
	const line = $derived(
		!bus ? '' : bus.note || (bus.status === 'lunch_break' ? `Eating at ${lunch}.` : STATUS_LINE[bus.status])
	);
	const pct = (x: number) => `${(x * 100).toFixed(2)}%`;
	const stopName = (id: string, name: string) => (id === 'addis' ? (bus?.pickupName || name) : name);

	// The van on the road behind the page sits where the bus is.
	$effect(() => world.focus(bus?.progress ?? 0));

	onMount(() => {
		const refresh = async () => {
			now = Date.now();
			if (document.hidden) return;
			try {
				const r = await fetch('/api/bus', { cache: 'no-store' });
				if (r.ok) live = await r.json();
			} catch {
				// Spotty signal on the road: keep the last known position.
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

<svelte:head><title>Where’s the bus? · Eclipse</title></svelte:head>

<h1 class="title">Where’s the bus?</h1>

{#if !bus}
	<p class="lede">The bus isn’t scheduled yet. It shows up here as soon as the crew adds it.</p>
	<a class="btn" href="/shuttle">See pickup details</a>
{:else}
	{#if trips.length > 1}
		<div class="row picker" role="group" aria-label="Choose a bus">
			{#each trips as t (t.id)}
				<button class="btn small" class:ghost={t.id !== bus.id} aria-pressed={t.id === bus.id} onclick={() => (picked = t.id)}>
					{t.busName}
				</button>
			{/each}
		</div>
	{/if}

	<div class="sticker" aria-live="polite">
		<span class="chip status-{bus.status}"><i></i>{STATUS_LABEL[bus.status]}</span>
		<p>{line}</p>
		<small>Updated {ago(bus.updatedAt, now)}</small>
	</div>

	<div class="road" aria-label="The bus is {Math.round(bus.progress * 100)} percent of the way to Langano">
		<ol>
			{#each shuttleStops as s (s.id)}
				<li class:passed={bus.progress >= s.at - 0.001} style:left={pct(s.at)}>
					<i></i>{stopName(s.id, s.name)}
					{#if s.id === 'ziway'}<em>Lunch</em>{/if}
				</li>
			{/each}
		</ol>
		<div class="road-line">
			<span style:width={pct(bus.progress)}></span>
			<b class="road-bus" style:left={pct(bus.progress)}>{bus.busName}</b>
		</div>
	</div>

	<dl class="facts">
		<div><dt>Leaves</dt><dd>{formatDeparture(bus.departsAt)}</dd></div>
		<div><dt>From</dt><dd>{bus.pickupName}</dd></div>
		<div><dt>Lunch</dt><dd>{lunch}</dd></div>
		<div><dt>Arrives</dt><dd>Lake Langano campsite</dd></div>
	</dl>

	<RouteMap buses={trips} pickupPoints={data.pickupPoints} highlight={bus.id} />

	<p class="more">No seat yet? There’s room until the bus leaves. <a href="/shuttle">Save a seat</a></p>
{/if}

<style>
	.picker {
		margin-bottom: 20px;
	}
	.sticker {
		position: static;
		max-width: none;
	}
	.road {
		padding: 30px 30px 24px;
	}
	.road li {
		white-space: nowrap;
	}
	/* Keep the end labels inside the strip on narrow screens. */
	.road li:first-child {
		transform: translateX(-6px);
		justify-items: start;
		text-align: left;
	}
	.road li:last-child {
		transform: translateX(calc(-100% + 6px));
		justify-items: end;
		text-align: right;
	}
	.road-bus {
		white-space: nowrap;
	}
	/* On phones the stops sit close together: alternate labels above and below the dots. */
	@media (max-width: 560px) {
		.road ol {
			height: 96px;
		}
		.road li {
			top: 34px;
			font-size: 12px;
		}
		.road li:nth-child(even) {
			top: auto;
			bottom: 50px;
			display: flex;
			flex-direction: column-reverse;
			align-items: center;
		}
		.road li:last-child {
			align-items: flex-end;
		}
		.road li:nth-child(even) i {
			margin: 6px 0 0;
		}
	}
	.facts {
		margin: 8px 0 32px;
	}
	.facts dt {
		color: var(--mute);
	}
	.more {
		margin-top: 28px;
	}
	.more a {
		color: var(--lime);
	}
</style>
