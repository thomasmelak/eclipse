<script lang="ts">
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
		max-width: 760px;
		margin: 0 auto;
		padding: 7rem 1.5rem 5rem;
	}
	.back a {
		color: var(--lake);
		font-weight: 600;
	}
	h1 {
		font-size: clamp(2.2rem, 6vw, 3.6rem);
		color: var(--corona);
		transform: rotate(-2deg);
		transform-origin: left;
		margin: 0.5rem 0 2rem;
	}
	.flash {
		padding: 0.8rem 1.1rem;
		border-radius: 14px;
		background: var(--lake);
		color: var(--ink);
		font-weight: 800;
		animation: pop 0.45s cubic-bezier(0.34, 1.56, 0.64, 1);
	}

	/* --- ticket */
	.ticket {
		position: relative;
		display: grid;
		grid-template-columns: 9rem 1fr;
		background: var(--paper);
		color: var(--ink);
		border-radius: 18px;
		box-shadow: 0 24px 50px rgba(10, 4, 20, 0.5);
		overflow: hidden;
		transform: rotate(-1deg);
	}
	.stub {
		display: grid;
		align-content: center;
		justify-items: center;
		gap: 0.4rem;
		padding: 1.5rem 0.5rem;
		background: var(--van);
		/* perforation */
		border-right: 4px dashed var(--paper);
	}
	.cancelled .stub {
		background: #b9a9c9;
	}
	.stub .emoji {
		font-size: 2.8rem;
	}
	.stub .ref {
		font-family: var(--font-display);
		font-size: 1.15rem;
	}
	.stub .kind {
		font-weight: 800;
		padding: 0.15rem 0.7rem;
		border-radius: 999px;
		background: var(--paper);
	}
	.body {
		padding: 1.5rem 1.75rem;
	}
	.body h2 {
		font-size: 1.9rem;
		color: var(--dusk);
		margin: 0;
	}
	.tagline {
		margin: 0.2rem 0 1.2rem;
		color: #5a4a6e;
	}
	dl {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.9rem 1.5rem;
		margin: 0;
	}
	dt {
		font-size: 0.85rem;
		color: #6b5b7e;
	}
	dd {
		margin: 0;
		font-weight: 800;
		font-size: 1.1rem;
	}
	.balance {
		margin: 1rem 0 0;
		font-weight: 600;
		color: #8a2400;
	}
	.stamp {
		position: absolute;
		right: 1.5rem;
		top: 1.2rem;
		padding: 0.2rem 0.8rem;
		border: 4px solid #c0392b;
		border-radius: 10px;
		color: #c0392b;
		font-family: var(--font-display);
		font-size: 1.6rem;
		transform: rotate(12deg);
		opacity: 0.85;
		animation: stamp 0.35s ease-out;
	}
	.cancelled .body {
		opacity: 0.7;
	}

	/* --- actions & panels */
	.actions {
		display: flex;
		flex-wrap: wrap;
		gap: 0.9rem;
		margin-top: 2rem;
	}
	.note {
		color: rgba(255, 243, 214, 0.75);
	}
	.panel {
		margin-top: 1.5rem;
		padding: 1.75rem;
		border-radius: 18px;
		background: var(--dusk);
		border: 2px solid rgba(255, 243, 214, 0.18);
		animation: unfold 0.35s cubic-bezier(0.34, 1.56, 0.64, 1);
		transform-origin: top;
	}
	.panel h2 {
		font-size: 1.7rem;
		color: var(--corona);
	}
	.panel .actions {
		margin-top: 1.25rem;
	}
	.panel .field {
		color: var(--paper);
	}
	fieldset {
		border: 0;
		padding: 0;
		margin: 0 0 1.25rem;
	}
	legend {
		font-weight: 800;
		margin-bottom: 0.6rem;
	}
	.kinds {
		display: flex;
		flex-wrap: wrap;
		gap: 0.6rem;
	}
	.kinds legend {
		width: 100%;
	}
	.kinds button {
		padding: 0.6rem 1.2rem;
		border-radius: 999px;
		border: 2px solid rgba(255, 243, 214, 0.35);
		background: transparent;
		color: var(--paper);
		font: 600 1rem var(--font-body);
		cursor: pointer;
	}
	.kinds button.on {
		background: var(--corona);
		border-color: var(--corona);
		color: var(--ink);
	}
	.options {
		display: grid;
		gap: 0.6rem;
	}
	.option {
		display: grid;
		grid-template-columns: auto auto 1fr auto;
		align-items: center;
		gap: 0.8rem;
		padding: 0.85rem 1rem;
		border-radius: 14px;
		background: rgba(255, 243, 214, 0.06);
		border: 2px solid transparent;
		cursor: pointer;
	}
	.option:has(input:checked) {
		border-color: var(--corona);
		background: rgba(255, 182, 39, 0.12);
	}
	.option:has(input:focus-visible) {
		outline: 3px solid var(--lake);
	}
	.option input {
		accent-color: var(--corona);
	}
	.option.full {
		opacity: 0.5;
		cursor: not-allowed;
	}
	.o-emoji {
		font-size: 1.6rem;
	}
	.o-text {
		display: grid;
	}
	.o-text span {
		font-size: 0.9rem;
		opacity: 0.8;
	}
	.o-free {
		font-size: 0.85rem;
		font-weight: 600;
		color: var(--lake);
	}
	.full .o-free {
		color: var(--van);
	}
	.row {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 1rem;
	}
	.stepper {
		display: flex;
		align-items: center;
		justify-content: space-between;
		border: 3px solid var(--ink);
		border-radius: 14px;
		background: #fff;
		color: var(--ink);
	}
	.stepper button {
		width: 2.8rem;
		height: 2.8rem;
		border: 0;
		background: none;
		font: 800 1.4rem var(--font-body);
		color: var(--ink);
		cursor: pointer;
	}
	.stepper button:disabled {
		opacity: 0.3;
		cursor: not-allowed;
	}
	.stepper output {
		font-weight: 800;
		font-size: 1.1rem;
	}
	.summary {
		margin-top: 1.25rem;
		padding: 1rem 1.1rem;
		border-radius: 14px;
		background: rgba(27, 16, 51, 0.6);
	}
	.summary p {
		margin: 0;
	}
	.summary strong {
		color: var(--corona);
	}
	.warn {
		color: #ffb199;
		font-weight: 600;
	}
	.error {
		margin: 1rem 0 0;
		padding: 0.75rem 1rem;
		border-radius: 12px;
		background: #ffe1d6;
		color: #8a2400;
		font-weight: 600;
	}
	.cancel strong {
		color: var(--corona);
	}

	/* --- history */
	.history {
		margin-top: 3.5rem;
	}
	.history h2 {
		font-size: 1.5rem;
	}
	.history ol {
		list-style: none;
		padding: 0 0 0 1.2rem;
		margin: 0;
		border-left: 3px dotted var(--corona);
	}
	.history li {
		position: relative;
		display: grid;
		gap: 0.1rem;
		padding: 0 0 1.2rem;
	}
	.history li::before {
		content: '';
		position: absolute;
		left: calc(-1.2rem - 8px);
		top: 0.3rem;
		width: 13px;
		height: 13px;
		border-radius: 50%;
		background: var(--corona);
	}
	.history time {
		font-size: 0.85rem;
		opacity: 0.7;
	}
	.policy {
		margin-top: 1rem;
	}
	.policy summary {
		cursor: pointer;
		color: var(--lake);
		font-weight: 600;
	}

	@keyframes unfold {
		from {
			opacity: 0;
			transform: scaleY(0.9);
		}
	}
	@keyframes pop {
		from {
			transform: scale(0.9);
			opacity: 0;
		}
	}
	@keyframes stamp {
		from {
			transform: rotate(12deg) scale(2);
			opacity: 0;
		}
	}
	@media (max-width: 640px) {
		.ticket {
			grid-template-columns: 1fr;
		}
		.stub {
			grid-auto-flow: column;
			justify-content: start;
			gap: 0.8rem;
			padding: 1rem 1.25rem;
			border-right: 0;
			border-bottom: 4px dashed var(--paper);
		}
		.stub .emoji {
			font-size: 2rem;
		}
		.stamp {
			top: auto;
			bottom: 1.2rem;
			font-size: 1.3rem;
		}
		.row {
			grid-template-columns: 1fr 1fr;
		}
		.option {
			grid-template-columns: auto auto 1fr;
		}
		.o-free {
			grid-column: 3;
		}
	}
</style>
