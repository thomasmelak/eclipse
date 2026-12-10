<script lang="ts">
	import { page } from '$app/state';
	import { STATUS_EMOJI, STATUS_LABEL } from '#lib/shuttle/types.ts';
	import { mapsLink } from '#lib/shuttle/geo.ts';
	import { formatDeparture, formatTime } from '#lib/shuttle/format.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const trip = $derived(data.trip!);
	const cancelled = $derived(data.seat.status === 'cancelled');
	const fresh = $derived(page.url.searchParams.has('new') && !cancelled);
	let confirming = $state(false);
</script>

<svelte:head><title>Your bus seat · Eclipse</title></svelte:head>

<main>
	<h1>{cancelled ? 'Seats cancelled' : fresh ? 'You’re on the bus' : 'Your bus seat'}</h1>

	<article class="pass" class:void={cancelled} class:fresh aria-label="Bus pass">
		<div class="stub">
			<p class="code-label">Seat code</p>
			<p class="code">{data.seat.code}</p>
			<p class="count">{data.seat.seats} seat{data.seat.seats === 1 ? '' : 's'}</p>
		</div>
		<div class="body">
			<p class="bus">{trip.busName}</p>
			<div class="legs">
				<div>
					<span>Leaves {formatTime(trip.departsAt)}</span>
					<strong>{trip.pickup?.name}</strong>
				</div>
				<div class="mid" aria-hidden="true">🍲</div>
				<div class="to">
					<span>Lunch in Ziway</span>
					<strong>Langano</strong>
				</div>
			</div>
			<dl>
				<div><dt>Rider</dt><dd>{data.attendee?.name}</dd></div>
				<div><dt>Date</dt><dd>{formatDeparture(trip.departsAt)}</dd></div>
			</dl>
			{#if trip.pickup}
				<p class="find">
					{trip.pickup.details}
					<a href={mapsLink(trip.pickup.lat, trip.pickup.lng)} target="_blank" rel="noopener">Map</a>
				</p>
			{/if}
		</div>
		{#if cancelled}<span class="stamp" aria-hidden="true">Cancelled</span>{/if}
	</article>

	{#if !cancelled}
		<p class="tip">Screenshot this pass. The crew checks your code at the door, and the bus leaves on time.</p>

		<div class="actions">
			<a class="btn" href="/bus?bus={trip.id}">{STATUS_EMOJI[trip.status]} {STATUS_LABEL[trip.status]}: track this bus</a>
		</div>

		<form method="POST" action="?/cancel" class="cancel">
			{#if form?.error}<p role="alert">{form.error}</p>{/if}
			{#if confirming}
				<p>Cancel {data.seat.seats === 1 ? 'this seat' : `all ${data.seat.seats} seats`}? Someone else can take {data.seat.seats === 1 ? 'it' : 'them'}.</p>
				<button class="btn danger">Cancel my seats</button>
				<button class="btn ghost" type="button" onclick={() => (confirming = false)}>Keep them</button>
			{:else}
				<button class="linkish" type="button" onclick={() => (confirming = true)}>Can’t make the bus? Cancel your seats</button>
			{/if}
		</form>
	{:else}
		<p class="tip"><a class="btn" href="/shuttle">Book another seat</a></p>
	{/if}
</main>

<style>
	main {
		max-width: 46rem;
		margin: 0 auto;
		padding: 6.5rem 1.25rem 5rem;
	}
	h1 {
		font-size: clamp(2.6rem, 8vw, 4.5rem);
		color: var(--corona);
		transform: rotate(-3deg);
		transform-origin: left;
		text-shadow:
			3px 3px 0 var(--van),
			6px 6px 0 var(--dusk);
	}
	.pass {
		position: relative;
		display: grid;
		grid-template-columns: 12.5rem 1fr;
		background: var(--paper);
		color: var(--ink);
		border: 3px solid var(--ink);
		border-radius: 22px;
		box-shadow: 0 12px 0 var(--ink);
		overflow: hidden;
		transform: rotate(-1.5deg);
	}
	.pass.fresh {
		animation: slide-in 0.7s cubic-bezier(0.34, 1.56, 0.64, 1);
	}
	@keyframes slide-in {
		from {
			transform: translateX(-40px) rotate(-8deg);
			opacity: 0;
		}
	}
	.stub {
		background: var(--corona);
		padding: 1.25rem;
		display: grid;
		align-content: center;
		justify-items: center;
		text-align: center;
		border-right: 3px dashed var(--ink);
	}
	.code-label,
	.count {
		margin: 0;
		font-weight: 700;
	}
	.code {
		margin: 0.2rem 0;
		font: 800 1.3rem/1.1 var(--font-body);
		letter-spacing: 0.04em;
		white-space: nowrap;
	}
	.body {
		padding: 1.25rem 1.5rem;
	}
	.bus {
		font-family: var(--font-display);
		font-size: 2.2rem;
		line-height: 1;
		margin: 0 0 0.8rem;
		color: var(--dusk);
	}
	.legs {
		display: grid;
		grid-template-columns: 1fr auto 1fr;
		align-items: center;
		gap: 0.75rem;
		padding: 0.75rem 0;
		border-block: 2px solid rgba(27, 16, 51, 0.15);
	}
	.legs span {
		display: block;
		font-size: 0.85rem;
	}
	.legs strong {
		font-size: 1.3rem;
	}
	.to {
		text-align: right;
	}
	.mid {
		font-size: 1.5rem;
	}
	dl {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem 2rem;
		margin: 0.8rem 0;
	}
	dt {
		font-size: 0.85rem;
	}
	dd {
		margin: 0;
		font-weight: 800;
	}
	.find {
		margin: 0;
	}
	.find a {
		color: var(--dusk);
		font-weight: 700;
	}
	.void {
		filter: grayscale(0.8);
	}
	.stamp {
		position: absolute;
		top: 40%;
		left: 50%;
		transform: translate(-50%, -50%) rotate(-14deg);
		font-family: var(--font-display);
		font-size: 3rem;
		color: #b23a0e;
		border: 5px solid #b23a0e;
		border-radius: 12px;
		padding: 0 1rem;
		opacity: 0.85;
	}
	.tip {
		margin-top: 2.25rem;
	}
	.actions {
		margin: 1.25rem 0;
	}
	.cancel {
		margin-top: 2.5rem;
		display: flex;
		flex-wrap: wrap;
		gap: 0.75rem;
		align-items: center;
	}
	.cancel p {
		flex-basis: 100%;
		margin: 0;
	}
	.linkish {
		background: none;
		border: 0;
		padding: 0;
		color: var(--paper);
		font: inherit;
		text-decoration: underline;
		cursor: pointer;
		opacity: 0.85;
	}
	@media (max-width: 560px) {
		.pass {
			grid-template-columns: 1fr;
		}
		.stub {
			border-right: 0;
			border-bottom: 3px dashed var(--ink);
		}
	}
</style>
