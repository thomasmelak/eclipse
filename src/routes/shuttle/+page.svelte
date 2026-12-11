<script lang="ts">
	import { enhance } from '$app/forms';
	import { page } from '$app/state';
	import { onMount } from 'svelte';
	import { world } from '#lib/journey/world.svelte.ts';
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

	// Park the van at the pickup while you read about it.
	onMount(() => world.focus(0));
</script>

<svelte:head><title>Bus to Langano · Eclipse</title></svelte:head>

<h1 class="title">One bus, everyone on it</h1>
<p class="lede">
	We meet at {pickup?.name ?? 'one spot in Addis'}, leave together and roll down the Rift Valley to Lake Langano,
	with lunch in Ziway on the way.
</p>

{#if page.url.searchParams.has('cancelled')}
	<p class="flash" role="status">Your seat is cancelled. If plans change again, book below.</p>
{/if}

{#if first && pickup}
	<section class="board" aria-labelledby="leaves">
		<p class="board-time">{formatTime(first.departsAt)}</p>
		<p class="board-day" id="leaves">{formatDeparture(first.departsAt)}, from {pickup.name}</p>
		<p>{pickup.details} Be there 30 minutes early. The bus leaves on time.</p>
		<div class="meter" aria-hidden="true"><i style:width="{seatsTotal ? ((seatsTotal - seatsLeft) / seatsTotal) * 100 : 0}%"></i></div>
		<p class="seats">
			{#if !open.length}{STATUS_LABEL[first.status]}
			{:else if seatsLeft <= 0}The bus is full
			{:else}{seatsLeft} of {seatsTotal} seats free{/if}
		</p>
		<p class="row small">
			<a href={mapsLink(pickup.lat, pickup.lng)} target="_blank" rel="noopener">Open in Google Maps</a>
			<a href={directionsLink(pickup)} target="_blank" rel="noopener">See the whole drive</a>
			<a href="/bus">Follow the bus on the day</a>
		</p>
	</section>
{:else}
	<p class="board">The bus details go up about three weeks before the trip. Check back soon.</p>
{/if}

{#if canBook}
	<form
		class="card signup"
		method="POST"
		use:enhance={() => {
			saving = true;
			return async ({ update }) => {
				await update({ reset: false });
				saving = false;
			};
		}}
	>
		<h2>Save your seat</h2>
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
		<label class="field seats-pick">Seats
			<select name="seats">
				{#each [1, 2, 3, 4, 5, 6] as n (n)}
					<option value={n} selected={n === (form?.values?.seats ?? 1)}>{n}</option>
				{/each}
			</select>
		</label>
		{#if form?.error}<p class="error" role="alert">{form.error}</p>{/if}
		<button class="btn alt" disabled={saving}>{saving ? 'Saving your seat…' : 'Save my seat'}</button>
	</form>
{/if}

<section class="map" aria-labelledby="road">
	<h2 id="road">The road down</h2>
	<RouteMap pickupPoints={pickup ? [pickup] : []} />
</section>

<style>
	.board {
		margin: 28px 0;
	}
	.board p {
		margin: 0;
	}
	.seats {
		font-weight: 700;
	}
	.row a {
		color: var(--lime);
	}
	.signup small {
		font-weight: 400;
		color: #6d6878;
	}
	.seats-pick select {
		max-width: 8rem;
	}
	.signup .btn {
		justify-self: start;
	}
	.map {
		margin-top: 40px;
	}
	.map h2 {
		font-size: 24px;
	}
</style>
