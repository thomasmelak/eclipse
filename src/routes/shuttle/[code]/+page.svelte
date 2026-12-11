<script lang="ts">
	import { page } from '$app/state';
	import { onMount } from 'svelte';
	import { world } from '#lib/journey/world.svelte.ts';
	import { STATUS_LABEL } from '#lib/shuttle/types.ts';
	import { mapsLink } from '#lib/shuttle/geo.ts';
	import { formatDeparture, formatTime } from '#lib/shuttle/format.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const trip = $derived(data.trip!);
	const cancelled = $derived(data.seat.status === 'cancelled');
	const fresh = $derived(page.url.searchParams.has('new') && !cancelled);
	let confirming = $state(false);

	onMount(() => world.focus(0));
</script>

<svelte:head><title>Your bus seat · Eclipse</title></svelte:head>

<h1 class="title">{cancelled ? 'Seat cancelled' : fresh ? 'You’re on the bus' : 'Your bus seat'}</h1>

<article class="pass" class:cancelled aria-label="Bus pass {data.seat.code}">
	<div class="pass-code">
		<span>Seat code</span>
		<b>{data.seat.code}</b>
	</div>
	<dl>
		<div><dt>Rider</dt><dd>{data.attendee?.name}</dd></div>
		<div><dt>Seats</dt><dd>{data.seat.seats}</dd></div>
		<div><dt>Leaves</dt><dd>{formatTime(trip.departsAt)}, {formatDeparture(trip.departsAt).split(',')[0]}</dd></div>
		<div><dt>From</dt><dd>{trip.pickup?.name}</dd></div>
		<div><dt>Lunch</dt><dd>{data.settings.lunchPlace}</dd></div>
		<div><dt>To</dt><dd>Lake Langano</dd></div>
	</dl>
	<div class="pass-op" aria-hidden="true"></div>
	{#if cancelled}<span class="stamp">Cancelled</span>{/if}
</article>

{#if !cancelled}
	<p class="tip">
		{trip.pickup?.details}
		{#if trip.pickup}<a href={mapsLink(trip.pickup.lat, trip.pickup.lng)} target="_blank" rel="noopener">Map</a>{/if}
		Screenshot this pass. The crew checks your code at the door.
	</p>
	<div class="row actions">
		<a class="btn" href="/bus?bus={trip.id}">Follow the bus</a>
		<span class="chip status-{trip.status}"><i></i>{STATUS_LABEL[trip.status]}</span>
	</div>

	<form method="POST" action="?/cancel" class="cancel">
		{#if form?.error}<p class="error" role="alert">{form.error}</p>{/if}
		{#if confirming}
			<p>Cancel {data.seat.seats === 1 ? 'your seat' : `all ${data.seat.seats} seats`}? Someone else can take {data.seat.seats === 1 ? 'it' : 'them'}.</p>
			<div class="row">
				<button class="btn danger small">Cancel my seat</button>
				<button class="btn ghost small" type="button" onclick={() => (confirming = false)}>Keep it</button>
			</div>
		{:else}
			<button class="linkish" type="button" onclick={() => (confirming = true)}>Can’t make the bus? Cancel your seat</button>
		{/if}
	</form>
{:else}
	<p class="actions"><a class="btn" href="/shuttle">Book another seat</a></p>
{/if}

<style>
	.tip {
		margin-top: 24px;
	}
	.tip a {
		color: var(--lime);
	}
	.cancel {
		margin-top: 32px;
		display: grid;
		gap: 12px;
	}
	.cancel p {
		margin: 0;
	}
</style>
