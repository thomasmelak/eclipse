<script lang="ts">
	import { enhance } from '$app/forms';
	import { page } from '$app/state';
	import RouteMap from '#lib/shuttle/RouteMap.svelte';
	import { STATUS_LABEL } from '#lib/shuttle/types.ts';
	import { directionsLink, mapsLink } from '#lib/shuttle/geo.ts';
	import { formatDeparture, formatTime } from '#lib/shuttle/format.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	let saving = $state(false);
	const bookable = (s: string) => s === 'scheduled' || s === 'boarding';
	// Everyone leaves together; extra buses only add seats.
	const first = $derived(data.trips[0]);
	const open = $derived(data.trips.filter((t) => bookable(t.status)));
	const seatsLeft = $derived(open.reduce((n, t) => n + t.seatsLeft, 0));
	const seatsTotal = $derived(data.trips.reduce((n, t) => n + t.seats, 0));
	const pickup = $derived(first?.pickup ?? data.pickupPoints[0]);
	const canBook = $derived(open.length > 0 && seatsLeft > 0);
</script>

<svelte:head><title>Bus to Langano · Eclipse</title></svelte:head>

<main>
	<header class="intro">
		<h1>Ride down with us</h1>
		<p>
			Everyone meets at {pickup?.name ?? 'one spot in Addis'}, gets on the bus together and rolls down the Rift
			Valley to Lake Langano. We stop for lunch in Ziway on the way.
		</p>
		<a class="btn ghost" href="/bus">🚌 Track the bus live</a>
	</header>

	{#if page.url.searchParams.has('cancelled')}
		<p class="notice" role="status">Your seat is cancelled. If plans change again, book below.</p>
	{/if}

	<div class="layout">
		<div class="left">
			{#if first && pickup}
				<section class="board card" aria-labelledby="leaves">
					<p class="clock" aria-hidden="true">{formatTime(first.departsAt)}</p>
					<div>
						<h2 id="leaves">Leaves {pickup.name}</h2>
						<p class="when">{formatDeparture(first.departsAt)}. Be there 30 minutes early, the bus leaves on time.</p>
						<p>{pickup.details}</p>
						<p class="links">
							<a href={mapsLink(pickup.lat, pickup.lng)} target="_blank" rel="noopener">Open in Google Maps</a>
							<a href={directionsLink(pickup)} target="_blank" rel="noopener">See the whole drive</a>
						</p>
						<p class="seats-left" class:few={seatsLeft > 0 && seatsLeft <= 10}>
							{#if !open.length}{STATUS_LABEL[first.status]}
							{:else if seatsLeft <= 0}The bus is full
							{:else}{seatsLeft} of {seatsTotal} seats free{/if}
						</p>
					</div>
				</section>
			{:else}
				<p class="card">The bus details get posted about three weeks before the trip. Check back soon.</p>
			{/if}

			{#if canBook}
				<form
					method="POST"
					use:enhance={() => {
						saving = true;
						return async ({ update }) => {
							await update({ reset: false });
							saving = false;
						};
					}}
				>
					<fieldset class="who">
						<legend><h2>Save your seat</h2></legend>
						<label class="field">Full name
							<input name="name" required autocomplete="name" value={form?.values?.name ?? ''} />
						</label>
						<label class="field">Email
							<input name="email" type="email" required autocomplete="email" value={form?.values?.email ?? ''} />
							<small>Use the one you bought your ticket with, so your seat sits with your bookings.</small>
						</label>
						<label class="field">Phone
							<input name="phone" type="tel" required autocomplete="tel" placeholder="+251 9" value={form?.values?.phone ?? ''} />
							<small>The crew calls this number if you’re running late.</small>
						</label>
						<label class="field seats">Seats
							<select name="seats">
								{#each [1, 2, 3, 4, 5, 6] as n (n)}
									<option value={n} selected={n === (form?.values?.seats ?? 1)}>{n}</option>
								{/each}
							</select>
						</label>
					</fieldset>

					{#if form?.error}<p class="error" role="alert">{form.error}</p>{/if}

					<button class="btn big" disabled={saving}>{saving ? 'Saving your seat…' : 'Save my seat'}</button>
				</form>
			{/if}
		</div>

		<div class="right">
			<RouteMap pickupPoints={pickup ? [pickup] : []} />
		</div>
	</div>
</main>

<style>
	main {
		max-width: 1140px;
		margin: 0 auto;
		padding: 6.5rem 1.25rem 5rem;
	}
	.intro {
		max-width: 40rem;
		margin-bottom: 2.5rem;
	}
	h1 {
		font-size: clamp(3rem, 9vw, 6rem);
		color: var(--corona);
		transform: rotate(-3deg);
		transform-origin: left;
		text-shadow:
			3px 3px 0 var(--van),
			6px 6px 0 var(--dusk);
	}
	.intro p {
		font-size: 1.2rem;
		max-width: 34em;
	}
	h2 {
		font-size: 2rem;
		color: var(--paper);
	}
	.layout {
		display: grid;
		grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr);
		gap: 2.5rem;
		align-items: start;
	}
	.right {
		position: sticky;
		top: 6rem;
	}
	/* The departure board: one time, one place, everyone together. */
	.board {
		display: grid;
		grid-template-columns: auto 1fr;
		gap: 1.25rem;
		align-items: start;
		margin-bottom: 2.5rem;
		border-top: 10px dotted var(--van);
		border-radius: 6px;
		transform: rotate(-1deg);
	}
	.clock {
		margin: 0;
		font-family: var(--font-display);
		font-size: clamp(2.6rem, 6vw, 3.6rem);
		line-height: 1;
		color: var(--ink);
		background: var(--corona);
		border: 3px solid var(--ink);
		border-radius: 14px;
		padding: 0.5rem 0.8rem 0.7rem;
		box-shadow: 0 5px 0 var(--ink);
		transform: rotate(-4deg);
	}
	.board h2 {
		color: var(--dusk);
		margin-bottom: 0.2em;
	}
	.board p {
		margin: 0.3rem 0;
	}
	.when {
		font-weight: 700;
	}
	.links {
		display: flex;
		flex-wrap: wrap;
		gap: 0.4rem 1.25rem;
		font-weight: 700;
	}
	.links a {
		color: var(--dusk);
	}
	.seats-left {
		margin-top: 0.8rem !important;
		font-weight: 800;
		font-size: 1.1rem;
	}
	.seats-left.few {
		color: #b23a0e;
	}
	fieldset {
		border: 0;
		padding: 0;
		margin: 0 0 1.5rem;
		min-width: 0;
	}
	legend {
		padding: 0;
	}
	.who {
		display: grid;
		gap: 1rem;
		max-width: 30rem;
	}
	.field small {
		font-weight: 500;
		opacity: 0.8;
	}
	.seats select {
		max-width: 7rem;
	}
	.btn.big {
		font-size: 1.15rem;
		padding: 1rem 1.8rem;
	}
	.error,
	.notice {
		color: var(--ink);
		font-weight: 700;
		border: 3px solid var(--ink);
		border-radius: 14px;
		padding: 0.8rem 1rem;
		max-width: 30rem;
	}
	.error {
		background: var(--van);
	}
	.notice {
		background: var(--lake);
		max-width: 40rem;
	}
	@media (max-width: 860px) {
		.layout {
			grid-template-columns: 1fr;
		}
		.right {
			position: static;
		}
	}
	@media (max-width: 520px) {
		.board {
			grid-template-columns: 1fr;
		}
		.clock {
			justify-self: start;
		}
	}
</style>
