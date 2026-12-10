<script lang="ts">
	import { enhance } from '$app/forms';
	import { page } from '$app/state';
	import RouteMap from '#lib/shuttle/RouteMap.svelte';
	import { STATUS_LABEL } from '#lib/shuttle/types.ts';
	import { directionsLink, mapsLink } from '#lib/shuttle/geo.ts';
	import { formatDeparture } from '#lib/shuttle/format.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	let chosen = $state('');
	let saving = $state(false);
	const tripId = $derived(chosen || form?.values?.tripId || '');
	const trip = $derived(data.trips.find((t) => t.id === tripId));
	const bookable = (s: string) => s === 'scheduled' || s === 'boarding';
</script>

<svelte:head><title>Shuttle to Langano · Eclipse</title></svelte:head>

<main>
	<header class="intro">
		<h1>Ride down with us</h1>
		<p>
			Everyone meets in one spot in Addis, piles into the camper buses and rolls down the Rift Valley to
			Lake Langano. We stop for lunch in Ziway on the way.
		</p>
		<a class="btn ghost" href="/bus">🚐 Track the buses live</a>
	</header>

	{#if page.url.searchParams.has('cancelled')}
		<p class="notice" role="status">Your seats are cancelled. If plans change again, book below.</p>
	{/if}

	<div class="layout">
		<div class="left">
			<section aria-labelledby="meet">
				<h2 id="meet">Where we meet</h2>
				{#each data.pickupPoints as p (p.id)}
					<article class="meet card">
						<h3>{p.name}</h3>
						<p>{p.details}</p>
						<p class="links">
							<a href={mapsLink(p.lat, p.lng)} target="_blank" rel="noopener">Open in Google Maps</a>
							<a href={directionsLink(p)} target="_blank" rel="noopener">See the whole drive</a>
						</p>
					</article>
				{/each}
			</section>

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
				<fieldset>
					<legend><h2>Pick a bus</h2></legend>
					<div class="tags">
						{#each data.trips as t (t.id)}
							{@const closed = !bookable(t.status) || t.seatsLeft <= 0}
							<label class="tag" class:picked={tripId === t.id} class:closed>
								<input
									type="radio"
									name="tripId"
									value={t.id}
									checked={tripId === t.id}
									disabled={closed}
									onchange={() => (chosen = t.id)}
								/>
								<span class="hole" aria-hidden="true"></span>
								<strong>{t.busName}</strong>
								<span>{formatDeparture(t.departsAt)}</span>
								<span class="from">from {t.pickup?.name}</span>
								<span class="left-count" class:few={t.seatsLeft > 0 && t.seatsLeft <= 5}>
									{#if !bookable(t.status)}{STATUS_LABEL[t.status]}
									{:else if t.seatsLeft <= 0}Full
									{:else}{t.seatsLeft} of {t.seats} seats free{/if}
								</span>
							</label>
						{:else}
							<p>Buses get added about three weeks before the trip. Check back soon.</p>
						{/each}
					</div>
				</fieldset>

				<fieldset class="who">
					<legend><h2>Who’s riding</h2></legend>
					<label class="field">Full name
						<input name="name" required autocomplete="name" value={form?.values?.name ?? ''} />
					</label>
					<label class="field">Email
						<input name="email" type="email" required autocomplete="email" value={form?.values?.email ?? ''} />
						<small>Use the one you bought your ticket with, so your seat sits with your bookings.</small>
					</label>
					<label class="field">Phone
						<input name="phone" type="tel" required autocomplete="tel" placeholder="+251 9" value={form?.values?.phone ?? ''} />
						<small>The driver calls this number if you’re running late.</small>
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

				<button class="btn big" disabled={saving || !trip}>
					{saving ? 'Saving your seat…' : trip ? `Save my seat on ${trip.busName}` : 'Pick a bus first'}
				</button>
				<p class="small">
					Already booked? Your seat code is on your confirmation. <a href="/bus">Track the buses</a> on the day.
				</p>
			</form>
		</div>

		<div class="right">
			<RouteMap pickupPoints={data.pickupPoints} />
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
	.meet {
		margin-bottom: 2.5rem;
		border-top: 10px dotted var(--van);
		border-radius: 6px;
		transform: rotate(-1deg);
	}
	.meet h3 {
		font-size: 1.8rem;
		color: var(--dusk);
		margin-bottom: 0.25em;
	}
	.meet p {
		margin: 0.3rem 0;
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
	fieldset {
		border: 0;
		padding: 0;
		margin: 0 0 2rem;
		min-width: 0;
	}
	legend {
		padding: 0;
	}
	.tags {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(210px, 1fr));
		gap: 1rem;
	}
	/* Luggage tags */
	.tag {
		position: relative;
		display: grid;
		gap: 0.15rem;
		padding: 1.1rem 1.1rem 1.1rem 2.6rem;
		background: var(--paper);
		color: var(--ink);
		border: 3px solid var(--ink);
		border-radius: 10px 22px 22px 10px;
		box-shadow: 0 6px 0 var(--ink);
		cursor: pointer;
		transition: transform 0.15s ease;
	}
	.tag:nth-child(even) {
		transform: rotate(1deg);
	}
	.tag:nth-child(odd) {
		transform: rotate(-1deg);
	}
	.tag input {
		position: absolute;
		opacity: 0;
		pointer-events: none;
	}
	.hole {
		position: absolute;
		left: 0.85rem;
		top: 50%;
		width: 14px;
		height: 14px;
		margin-top: -7px;
		border-radius: 50%;
		background: var(--night);
		border: 3px solid var(--ink);
	}
	.tag strong {
		font-family: var(--font-display);
		font-weight: 400;
		font-size: 1.45rem;
		line-height: 1.1;
	}
	.from {
		opacity: 0.75;
	}
	.left-count {
		margin-top: 0.4rem;
		font-weight: 800;
	}
	.left-count.few {
		color: #b23a0e;
	}
	.tag.picked {
		background: var(--corona);
		transform: rotate(0) translateY(-4px);
		box-shadow: 0 10px 0 var(--ink);
	}
	.tag.picked .hole {
		background: var(--van);
	}
	.tag:has(input:focus-visible) {
		outline: 3px solid var(--lake);
		outline-offset: 4px;
	}
	.tag.closed {
		opacity: 0.55;
		cursor: not-allowed;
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
	.error {
		background: var(--van);
		color: var(--ink);
		font-weight: 700;
		border: 3px solid var(--ink);
		border-radius: 14px;
		padding: 0.8rem 1rem;
		max-width: 30rem;
	}
	.notice {
		background: var(--lake);
		color: var(--ink);
		font-weight: 700;
		border: 3px solid var(--ink);
		border-radius: 14px;
		padding: 0.8rem 1rem;
		max-width: 40rem;
	}
	.small {
		font-size: 0.95rem;
	}
	@media (max-width: 860px) {
		.layout {
			grid-template-columns: 1fr;
		}
		.right {
			position: static;
		}
	}
</style>
