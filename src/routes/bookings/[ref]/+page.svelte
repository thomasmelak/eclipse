<script lang="ts">
	import { onMount } from 'svelte';
	import { world } from '#lib/journey/world.svelte.ts';
	onMount(() => world.focus(1));
	import { enhance } from '$app/forms';
	import { addDays, formatBirr, formatDay, nightsBetween, plural } from '#lib/dates.ts';
	import type { AccommodationKind } from '#lib/types.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const b = $derived(data.booking);
	const cancelled = $derived(b.status === 'cancelled');
	const stayNights = $derived(nightsBetween(b.checkIn, b.checkOut).length);

	let panel = $state<'change' | 'cancel' | null>(null);
	let busy = $state(false);
	let flash = $state<string | null>(null);

	// --- change form state, reset from the saved booking whenever the panel opens
	let kind = $state<AccommodationKind>('room');
	let optionId = $state('');
	let checkIn = $state('');
	let checkOut = $state('');
	let guests = $state(1);

	function open(which: 'change' | 'cancel') {
		flash = null;
		if (panel === which) {
			panel = null;
			return;
		}
		panel = which;
		if (which === 'change') {
			kind = data.option.kind;
			optionId = b.optionId;
			checkIn = b.checkIn;
			checkOut = b.checkOut;
			guests = b.guests;
		}
	}

	const kindOptions = $derived(data.options.filter((o) => o.kind === kind));
	const chosen = $derived(data.options.find((o) => o.id === optionId));
	const pickedNights = $derived(checkIn && checkOut > checkIn ? nightsBetween(checkIn, checkOut) : []);
	const checkOutChoices = $derived(
		data.nights.filter((n) => n >= checkIn).map((n) => addDays(n, 1))
	);

	function freeFor(id: string) {
		const free = data.free[id];
		return pickedNights.length ? Math.min(...pickedNights.map((n) => free[n] ?? 0)) : 0;
	}

	const newTotal = $derived(chosen ? chosen.pricePerNight * pickedNights.length : 0);
	const difference = $derived(newTotal - b.amountPaid);
	const unchanged = $derived(
		optionId === b.optionId && checkIn === b.checkIn && checkOut === b.checkOut && guests === b.guests
	);
	const problem = $derived.by(() => {
		if (!chosen) return 'Pick a room or tent.';
		if (!pickedNights.length) return 'Pick at least one night.';
		if (guests > chosen.capacity) return `${chosen.name} sleeps up to ${chosen.capacity}.`;
		if (freeFor(chosen.id) < 1) return `${chosen.name} is full on those nights.`;
		return null;
	});

	function pickKind(k: AccommodationKind) {
		kind = k;
		if (chosen?.kind !== k) optionId = data.options.find((o) => o.kind === k && freeFor(o.id) > 0)?.id ?? '';
	}

	function onCheckIn() {
		if (checkOut <= checkIn) checkOut = addDays(checkIn, 1);
	}

	const submit = (message: string) => () => {
		busy = true;
		return async ({ result, update }: { result: { type: string }; update: () => Promise<void> }) => {
			await update();
			busy = false;
			if (result.type === 'success') {
				panel = null;
				flash = message;
			}
		};
	};

	const historyLabel = { created: 'Booked', changed: 'Changed', cancelled: 'Cancelled' } as const;
	const when = (iso: string) =>
		new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
</script>

<svelte:head>
	<title>{b.ref} · Your booking · Eclipse</title>
</svelte:head>

<main>
	<p class="back"><a href="/bookings">All my bookings</a></p>
	<h1>
		{#if cancelled}
			This one's cancelled, {data.firstName}.
		{:else}
			See you by the lake, {data.firstName}.
		{/if}
	</h1>

	{#if flash}
		<p class="flash" role="status">{flash}</p>
	{/if}

	<!-- the booking as a luggage tag -->
	<article class="ticket" class:cancelled aria-label="Booking {b.ref}">
		<div class="stub">
			<span class="emoji" aria-hidden="true">{data.option.emoji}</span>
			<span class="ref">{b.ref}</span>
			<span class="kind">{data.option.kind === 'room' ? 'Room' : 'Tent'}</span>
		</div>
		<div class="body">
			<h2>{data.option.name}</h2>
			<p class="tagline">{data.option.tagline}</p>
			<dl>
				<div>
					<dt>Check in</dt>
					<dd>{formatDay(b.checkIn)}</dd>
				</div>
				<div>
					<dt>Check out</dt>
					<dd>{formatDay(b.checkOut)}</dd>
				</div>
				<div>
					<dt>Stay</dt>
					<dd>{plural(stayNights, 'night')}, {plural(b.guests, 'guest')}</dd>
				</div>
				<div>
					<dt>{cancelled ? 'Refund' : 'Paid'}</dt>
					<dd>{formatBirr(cancelled ? (b.refundAmount ?? 0) : b.amountPaid)}</dd>
				</div>
			</dl>
			{#if !cancelled && b.total !== b.amountPaid}
				<p class="balance">
					{#if b.total > b.amountPaid}
						{formatBirr(b.total - b.amountPaid)} left to pay at check-in.
					{:else}
						{formatBirr(b.amountPaid - b.total)} on its way back to you.
					{/if}
				</p>
			{/if}
		</div>
		{#if cancelled}
			<span class="stamp" aria-hidden="true">Cancelled</span>
		{/if}
	</article>

	{#if !cancelled}
		<div class="actions">
			<button class="btn" aria-expanded={panel === 'change'} disabled={!data.canChange} onclick={() => open('change')}>
				Change booking
			</button>
			<button class="btn ghost" aria-expanded={panel === 'cancel'} onclick={() => open('cancel')}>
				Cancel booking
			</button>
		</div>
		{#if !data.canChange}
			<p class="note">
				Changes closed {plural(data.policy.changeCutoffDays, 'day')} before check-in. Message the crew on Instagram if
				something's come up.
			</p>
		{/if}
	{/if}

	{#if panel === 'change'}
		<form class="panel" method="POST" action="?/change" use:enhance={submit('Changes saved. Your tag is updated.')}>
			<h2>Change your stay</h2>

			<fieldset class="kinds">
				<legend>Room or tent?</legend>
				{#each ['room', 'tent'] as const as k (k)}
					<button type="button" class:on={kind === k} aria-pressed={kind === k} onclick={() => pickKind(k)}>
						{k === 'room' ? '🛏️ Room' : '⛺ Tent'}
					</button>
				{/each}
			</fieldset>

			<fieldset class="options">
				<legend>Pick one</legend>
				{#each kindOptions as o (o.id)}
					{@const free = freeFor(o.id)}
					<label class="option" class:full={free < 1}>
						<input type="radio" name="optionId" value={o.id} bind:group={optionId} disabled={free < 1} />
						<span class="o-emoji" aria-hidden="true">{o.emoji}</span>
						<span class="o-text">
							<strong>{o.name}</strong>
							<span>Sleeps {o.capacity}, {formatBirr(o.pricePerNight)} a night</span>
						</span>
						<span class="o-free">{free < 1 ? 'Full' : free <= 5 ? `${free} left` : 'Available'}</span>
					</label>
				{/each}
			</fieldset>

			<div class="row">
				<label class="field">
					Check in
					<select name="checkIn" bind:value={checkIn} onchange={onCheckIn}>
						{#each data.nights as n (n)}
							<option value={n}>{formatDay(n)}</option>
						{/each}
					</select>
				</label>
				<label class="field">
					Check out
					<select name="checkOut" bind:value={checkOut}>
						{#each checkOutChoices as n (n)}
							<option value={n}>{formatDay(n)}</option>
						{/each}
					</select>
				</label>
				<div class="field">
					<span id="guests-label">Guests</span>
					<div class="stepper" role="group" aria-labelledby="guests-label">
						<button type="button" aria-label="One fewer guest" disabled={guests <= 1} onclick={() => guests--}>−</button>
						<output aria-live="polite">{guests}</output>
						<button
							type="button"
							aria-label="One more guest"
							disabled={guests >= (chosen?.capacity ?? 1)}
							onclick={() => guests++}>+</button
						>
					</div>
					<input type="hidden" name="guests" value={guests} />
				</div>
			</div>

			<div class="summary" aria-live="polite">
				{#if problem}
					<p class="warn">{problem}</p>
				{:else if unchanged}
					<p>Nothing's changed yet.</p>
				{:else}
					<p>
						New total <strong>{formatBirr(newTotal)}</strong> for {plural(pickedNights.length, 'night')}.
						{#if difference > 0}
							You'll pay {formatBirr(difference)} more at check-in.
						{:else if difference < 0}
							We'll refund {formatBirr(-difference)}.
						{:else}
							Same price as before.
						{/if}
					</p>
				{/if}
			</div>

			{#if form?.action === 'change' && form.error}
				<p class="error" role="alert">{form.error}</p>
			{/if}

			<div class="actions">
				<button class="btn" disabled={busy || !!problem || unchanged}>{busy ? 'Saving…' : 'Save changes'}</button>
				<button type="button" class="btn ghost" onclick={() => (panel = null)}>Never mind</button>
			</div>
		</form>
	{/if}

	{#if panel === 'cancel'}
		<form class="panel cancel" method="POST" action="?/cancel" use:enhance={submit('Booking cancelled.')}>
			<h2>Cancel this booking?</h2>
			{#if data.refund.amount > 0}
				<p>
					Cancel now and you get <strong>{formatBirr(data.refund.amount)}</strong> back ({data.refund.percent}% of
					your stay{b.amountPaid > b.total ? ', plus what you overpaid' : ''}).
				</p>
			{:else}
				<p>It's too close to check-in for a refund, so you won't get any money back.</p>
			{/if}
			<p class="note">Your spot goes back to the pool straight away. This can't be undone.</p>
			{#if form?.action === 'cancel' && form.error}
				<p class="error" role="alert">{form.error}</p>
			{/if}
			<div class="actions">
				<button class="btn danger" disabled={busy}>{busy ? 'Cancelling…' : 'Cancel booking'}</button>
				<button type="button" class="btn ghost" onclick={() => (panel = null)}>Keep my booking</button>
			</div>
		</form>
	{/if}

	<section class="history" aria-labelledby="history-title">
		<h2 id="history-title">What's happened</h2>
		<ol>
			{#each b.history.toReversed() as h, i (i)}
				<li>
					<strong>{historyLabel[h.action]}</strong>
					<span>{h.detail}</span>
					<time datetime={h.at}>{when(h.at)}</time>
				</li>
			{/each}
		</ol>
		<details class="policy">
			<summary>Change and refund rules</summary>
			<ul>
				<li>Change your room, tent, dates or guests until {plural(data.policy.changeCutoffDays, 'day')} before check-in.</li>
				{#each data.policy.refundTiers as t (t.minDaysBefore)}
					<li>
						{#if t.minDaysBefore > 0}
							Cancel {plural(t.minDaysBefore, 'day')} or more before check-in: {t.percent}% back.
						{:else}
							Later than that: {t.percent}% back.
						{/if}
					</li>
				{/each}
			</ul>
		</details>
	</section>
</main>

<style>
	main {
		display: grid;
		gap: 22px;
	}
	h1 {
		font: 300 clamp(30px, 4vw, 46px) / 1.08 var(--display);
		margin: 0;
	}
	.back {
		color: var(--magenta);
		font-weight: 600;
	}
	.flash {
		margin: 0;
	}
	.ticket {
		position: relative;
		display: grid;
		grid-template-columns: 110px 1fr;
		background: var(--bone);
		color: var(--ink);
		border-radius: 20px;
		overflow: hidden;
	}
	.stub {
		display: grid;
		align-content: space-between;
		justify-items: start;
		gap: 10px;
		padding: 18px 14px;
		background: repeating-linear-gradient(0deg, rgba(var(--ink-rgb), 0.85) 0 1px, transparent 1px 7px);
		border-right: 2px dotted rgba(var(--ink-rgb), 0.6);
	}
	.stub .kind,
	.stub .ref {
		background: var(--ink);
		color: var(--bone);
		padding: 4px 10px;
		border-radius: 999px;
		font: 400 12px var(--display);
	}
	.stub .ref {
		background: var(--magenta);
		color: var(--ink);
	}
	.emoji,
	.o-emoji {
		display: none;
	}
	.body {
		padding: 22px 24px;
	}
	.body h2 {
		margin: 0 0 4px;
		font: 400 24px var(--display);
	}
	.tagline {
		margin: 0 0 16px;
		opacity: 0.7;
	}
	.body :global(dl) {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 12px 20px;
		margin: 0;
	}
	.body :global(dt) {
		font-size: 13px;
		opacity: 0.65;
	}
	.body :global(dd) {
		margin: 0;
		font-weight: 700;
	}
	.balance {
		margin: 14px 0 0;
		font-weight: 700;
	}
	.stamp {
		position: absolute;
		right: 18px;
		top: 14px;
		padding: 3px 10px;
		border: 2px solid var(--magenta);
		border-radius: 8px;
		color: var(--magenta);
		font: 400 18px var(--display);
		transform: rotate(8deg);
	}
	.cancelled .body {
		opacity: 0.65;
	}
	.actions,
	.row {
		display: flex;
		flex-wrap: wrap;
		gap: 10px;
		align-items: center;
	}
	.note,
	.policy {
		color: var(--mute);
	}
	.panel {
		display: grid;
		gap: 16px;
		margin: 0;
	}
	.panel h2 {
		margin: 0;
		font: 400 22px var(--display);
	}
	.kinds {
		display: inline-flex;
		gap: 4px;
		padding: 4px;
		border-radius: 999px;
		border: 1px solid rgba(var(--bone-rgb), 0.25);
		justify-self: start;
	}
	.kinds :global(button) {
		border: 0;
		background: none;
		color: var(--bone);
		padding: 8px 16px;
		border-radius: 999px;
		cursor: pointer;
	}
	.kinds :global(button.on),
	.kinds :global(button[aria-pressed='true']) {
		background: var(--bone);
		color: var(--ink);
	}
	.options {
		display: grid;
		gap: 8px;
	}
	.option {
		display: grid;
		grid-template-columns: auto 1fr auto;
		gap: 12px;
		align-items: center;
		padding: 12px 14px;
		border: 1px solid rgba(var(--bone-rgb), 0.2);
		border-radius: 14px;
		cursor: pointer;
	}
	.option:has(input:checked) {
		border-color: var(--magenta);
	}
	.option input {
		accent-color: var(--magenta);
	}
	.option.full {
		opacity: 0.5;
	}
	.o-text :global(small) {
		display: block;
		color: var(--mute);
	}
	.o-free {
		color: var(--magenta);
		font-size: 14px;
	}
	.field {
		color: var(--bone);
	}
	.stepper {
		display: inline-flex;
		align-items: center;
		gap: 12px;
	}
	.stepper :global(button) {
		width: 38px;
		height: 38px;
		border-radius: 50%;
		border: 1px solid rgba(var(--bone-rgb), 0.4);
		background: none;
		color: var(--bone);
		font-size: 18px;
		cursor: pointer;
	}
	.summary {
		margin: 0;
	}
	.warn {
		color: var(--magenta);
	}
	.history :global(ol) {
		list-style: none;
		padding: 0;
		margin: 0;
		display: grid;
		gap: 10px;
	}
	.history :global(li) {
		display: grid;
		gap: 2px;
		padding-left: 14px;
		border-left: 1px solid rgba(var(--bone-rgb), 0.3);
	}
	.history :global(time) {
		color: var(--mute);
		font-size: 13px;
	}
	@media (max-width: 520px) {
		.ticket {
			grid-template-columns: 1fr;
		}
		.stub {
			grid-auto-flow: column;
			justify-content: start;
			border-right: 0;
			border-bottom: 2px dotted rgba(var(--ink-rgb), 0.6);
		}
	}
</style>
