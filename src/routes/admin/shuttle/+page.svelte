<script lang="ts">
	import { enhance } from '$app/forms';
	import { routeStops } from '#lib/config/edition.ts';
	import { STATUSES, STATUS_EMOJI, STATUS_LABEL, type BusStatus } from '#lib/shuttle/types.ts';
	import { formatDeparture, isoToAddisLocal } from '#lib/shuttle/format.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	/** One-tap updates for the crew on the road. */
	const quick: { label: string; status: BusStatus; at: number }[] = [
		{ label: '🎒 Boarding', status: 'boarding', at: 0 },
		{ label: '🚐 Left Addis', status: 'departed', at: 0.02 },
		...routeStops
			.filter((s) => s.id === 'mojo' || s.id === 'meki')
			.map((s) => ({ label: `📍 At ${s.name}`, status: 'en_route' as const, at: s.at })),
		{ label: '🍲 Lunch in Ziway', status: 'lunch_break', at: routeStops.find((s) => s.id === 'ziway')?.at ?? 0.74 },
		{ label: '🛣️ Back on the road', status: 'en_route', at: (routeStops.find((s) => s.id === 'ziway')?.at ?? 0.74) + 0.02 },
		{ label: '🏕️ Arrived', status: 'arrived', at: 1 }
	];

	let slider: Record<string, number> = $state({});
	let open = $state('');
</script>

<svelte:head><title>Shuttle desk · Eclipse</title></svelte:head>

<main>
	<h1>Shuttle desk</h1>

	{#if form?.error}<p class="error" role="alert">{form.error}</p>{/if}

	{#if !data.authed}
		{#if !data.configured}
			<p class="card">Organizer access is off. Set the <code>ADMIN_PASSWORD</code> environment variable on the server to turn it on.</p>
		{:else}
			<form method="POST" action="?/login" class="card login">
				<label class="field">Organizer password
					<input type="password" name="password" required autocomplete="current-password" />
				</label>
				<button class="btn">Log in</button>
			</form>
		{/if}
	{:else}
		<form method="POST" action="?/logout" class="logout"><button class="btn ghost">Log out</button></form>

		<section>
			<h2>On the road</h2>
			<p class="hint">Tap where the bus is. Riders see it on the tracker within 15 seconds.</p>
			{#each data.trips as t (t.id)}
				{@const pct = slider[t.id] ?? Math.round(t.progress * 100)}
				<form method="POST" action="?/status" use:enhance class="card live">
					<input type="hidden" name="id" value={t.id} />
					<div class="live-head">
						<h3>{STATUS_EMOJI[t.status]} {t.busName}</h3>
						<p>{formatDeparture(t.departsAt)}, {t.seatsTaken} of {t.seats} seats taken. Now: {STATUS_LABEL[t.status]}.</p>
					</div>
					<div class="quick">
						{#each quick as q (q.label)}
							<button
								class="chip"
								class:on={t.status === q.status && Math.abs(t.progress - q.at) < 0.015}
								name="status"
								value={q.status}
								onclick={() => (slider[t.id] = Math.round(q.at * 100))}>{q.label}</button
							>
						{/each}
						<button class="chip warn" name="status" value="delayed" onclick={() => (slider[t.id] = pct)}>🔧 Running late</button>
					</div>
					<details>
						<summary>Fine-tune position, status or note</summary>
						<label class="slide">
							<span>Addis</span>
							<input type="range" name="progress" min="0" max="100" value={pct} oninput={(e) => (slider[t.id] = +e.currentTarget.value)} />
							<span>Langano</span>
							<output>{pct}%</output>
						</label>
						<div class="row">
							<label class="field">Status
								<select name="status" value={t.status}>
									{#each STATUSES as s (s)}<option value={s}>{STATUS_EMOJI[s]} {STATUS_LABEL[s]}</option>{/each}
								</select>
							</label>
							<label class="field grow">Note for riders
								<input name="note" value={t.note} maxlength="200" placeholder="Flat tyre near Meki, back in 20 minutes" />
							</label>
							<button class="btn">Update</button>
						</div>
					</details>
				</form>
			{/each}
		</section>

		<section>
			<h2>Buses</h2>
			{#each data.trips as t (t.id)}
				<details class="card" open={open === t.id}>
					<summary>{t.busName}, {formatDeparture(t.departsAt)} from {t.pickup?.name}, {t.seatsTaken}/{t.seats}</summary>
					<form method="POST" action="?/trip" use:enhance class="grid">
						<input type="hidden" name="id" value={t.id} />
						<label class="field">Name <input name="busName" value={t.busName} required /></label>
						<label class="field">Pickup
							<select name="pickupPointId" value={t.pickupPointId}>
								{#each data.pickupPoints as p (p.id)}<option value={p.id}>{p.name}</option>{/each}
							</select>
						</label>
						<label class="field">Leaves (Addis time) <input type="datetime-local" name="departsAt" value={isoToAddisLocal(t.departsAt)} required /></label>
						<label class="field">Seats <input type="number" name="seats" min="1" max="120" value={t.seats} required /></label>
						<button class="btn">Save bus</button>
					</form>
					<h4>Riders</h4>
					{#if data.passengers[t.id]?.length}
						<div class="table-wrap">
							<table>
								<thead><tr><th>Code</th><th>Name</th><th>Phone</th><th>Seats</th><th><span class="visually-hidden">Actions</span></th></tr></thead>
								<tbody>
									{#each data.passengers[t.id] as r (r.code)}
										<tr>
											<td>{r.code}</td>
											<td>{r.attendee?.name}<br /><small>{r.attendee?.email}</small></td>
											<td><a href="tel:{r.attendee?.phone}">{r.attendee?.phone}</a></td>
											<td>{r.seats}</td>
											<td>
												<form method="POST" action="?/cancelSeat" use:enhance>
													<input type="hidden" name="code" value={r.code} />
													<button class="btn ghost small">Cancel</button>
												</form>
											</td>
										</tr>
									{/each}
								</tbody>
							</table>
						</div>
					{:else}
						<p>No riders yet.</p>
					{/if}
					<form method="POST" action="?/deleteTrip" use:enhance>
						<input type="hidden" name="id" value={t.id} />
						<button class="btn danger small">Delete bus</button>
					</form>
				</details>
			{/each}
			<details class="card">
				<summary>Add a bus</summary>
				<form method="POST" action="?/trip" use:enhance class="grid">
					<label class="field">Name <input name="busName" placeholder="Sunset Express" required /></label>
					<label class="field">Pickup
						<select name="pickupPointId">
							{#each data.pickupPoints as p (p.id)}<option value={p.id}>{p.name}</option>{/each}
						</select>
					</label>
					<label class="field">Leaves (Addis time) <input type="datetime-local" name="departsAt" required /></label>
					<label class="field">Seats <input type="number" name="seats" min="1" max="120" value="30" required /></label>
					<button class="btn">Add bus</button>
				</form>
			</details>
		</section>

		<section>
			<h2>Pickup points</h2>
			{#each data.pickupPoints as p (p.id)}
				<details class="card">
					<summary>{p.name}</summary>
					<form method="POST" action="?/point" use:enhance class="grid">
						<input type="hidden" name="id" value={p.id} />
						<label class="field">Name <input name="name" value={p.name} required /></label>
						<label class="field wide">How to find it <input name="details" value={p.details} /></label>
						<label class="field">Latitude <input name="lat" type="number" step="any" value={p.lat} required /></label>
						<label class="field">Longitude <input name="lng" type="number" step="any" value={p.lng} required /></label>
						<button class="btn">Save pickup point</button>
					</form>
					<form method="POST" action="?/deletePoint" use:enhance>
						<input type="hidden" name="id" value={p.id} />
						<button class="btn danger small">Delete pickup point</button>
					</form>
				</details>
			{/each}
			<details class="card">
				<summary>Add a pickup point</summary>
				<form method="POST" action="?/point" use:enhance class="grid">
					<label class="field">Name <input name="name" placeholder="Bole Medhanialem" required /></label>
					<label class="field wide">How to find it <input name="details" placeholder="In front of the church gate" /></label>
					<label class="field">Latitude <input name="lat" type="number" step="any" required /></label>
					<label class="field">Longitude <input name="lng" type="number" step="any" required /></label>
					<button class="btn">Add pickup point</button>
				</form>
				<p class="hint">To get coordinates, long-press the spot in Google Maps and copy the numbers it shows.</p>
			</details>
		</section>

		<section>
			<h2>Lunch stop in Ziway</h2>
			<form method="POST" action="?/lunch" use:enhance class="card grid">
				<label class="field wide">Where we eat <input name="lunchPlace" value={data.settings.lunchPlace} /></label>
				<label class="field">Minutes <input name="lunchMinutes" type="number" min="10" max="240" value={data.settings.lunchMinutes} /></label>
				<button class="btn">Save lunch stop</button>
			</form>
		</section>
	{/if}
</main>

<style>
	main {
		max-width: 960px;
		margin: 0 auto;
		padding: 6.5rem 1.25rem 5rem;
	}
	h1 {
		font-size: clamp(2.6rem, 7vw, 4rem);
		color: var(--corona);
	}
	h2 {
		font-size: 2rem;
		margin-top: 2.5rem;
	}
	h3 {
		font-size: 1.6rem;
		color: var(--dusk);
		margin: 0;
	}
	h4 {
		margin: 1.25rem 0 0.5rem;
	}
	.hint {
		opacity: 0.85;
	}
	.card {
		margin-bottom: 1.25rem;
	}
	.card .hint {
		opacity: 0.75;
	}
	summary {
		cursor: pointer;
		font-weight: 800;
	}
	.live-head p {
		margin: 0.2rem 0 0;
	}
	.quick {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
		margin: 1rem 0;
	}
	.chip {
		font: 700 0.95rem var(--font-body);
		padding: 0.6rem 0.9rem;
		border-radius: 999px;
		border: 3px solid var(--ink);
		background: #fff;
		color: var(--ink);
		cursor: pointer;
		min-height: 44px;
	}
	.chip.on {
		background: var(--corona);
	}
	.chip.warn {
		background: var(--van);
	}
	.slide {
		display: flex;
		align-items: center;
		gap: 0.6rem;
		margin: 1rem 0;
		font-weight: 700;
	}
	.slide input {
		flex: 1;
		accent-color: var(--van);
	}
	.row {
		display: flex;
		flex-wrap: wrap;
		gap: 0.75rem;
		align-items: end;
	}
	.grow {
		flex: 1;
		min-width: 14rem;
	}
	.grid {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
		gap: 0.9rem;
		align-items: end;
		margin: 1rem 0;
	}
	.wide {
		grid-column: 1 / -1;
	}
	.btn.small {
		padding: 0.45rem 0.9rem;
		font-size: 0.9rem;
	}
	.table-wrap {
		overflow-x: auto;
	}
	table {
		width: 100%;
		border-collapse: collapse;
		margin-bottom: 1rem;
	}
	th,
	td {
		text-align: left;
		padding: 0.5rem;
		border-bottom: 2px solid rgba(27, 16, 51, 0.12);
		vertical-align: top;
	}
	td a {
		color: var(--dusk);
	}
	.logout {
		display: flex;
		justify-content: flex-end;
	}
	.login {
		display: grid;
		gap: 1rem;
		max-width: 24rem;
	}
	.error {
		background: var(--van);
		color: var(--ink);
		font-weight: 700;
		border: 3px solid var(--ink);
		border-radius: 14px;
		padding: 0.8rem 1rem;
	}
</style>
