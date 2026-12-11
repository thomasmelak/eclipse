<script lang="ts">
	import { enhance } from '$app/forms';
	import { onMount } from 'svelte';
	import { world } from '#lib/journey/world.svelte.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	let busy = $state(false);
	onMount(() => world.focus(1));
</script>

<svelte:head>
	<title>Your booking · Eclipse</title>
</svelte:head>

<main>
	<div class="intro">
		<h1>Got a bed by the lake?</h1>
		<p>Look up your room or tent to see your dates, switch things around or cancel.</p>
	</div>

	<div class="tag-wrap">
		<form
			class="tag"
			method="POST"
			action="?/find"
			use:enhance={() => {
				busy = true;
				return async ({ update }) => {
					await update({ reset: false });
					busy = false;
				};
			}}
		>
			<span class="hole" aria-hidden="true"></span>
			<h2>Find my booking</h2>

			<label class="field">
				Booking reference
				<input
					name="ref"
					placeholder="ECL-XXXXX"
					autocomplete="off"
					autocapitalize="characters"
					spellcheck="false"
					required
					value={form?.ref ?? data.prefillRef}
				/>
			</label>
			<label class="field">
				Email you booked with
				<input name="email" type="email" autocomplete="email" required value={form?.email ?? ''} />
			</label>

			{#if form?.error}
				<p class="error" role="alert">{form.error}</p>
			{/if}

			<button class="btn" disabled={busy}>{busy ? 'Looking…' : 'Find my booking'}</button>

			<p class="small">Your reference is in the confirmation message you got after paying.</p>
			{#if data.demo}
				<p class="small demo">
					Dev demo: <code>{data.demo.ref}</code> with <code>{data.demo.email}</code>
				</p>
			{/if}
		</form>
	</div>

	{#if data.saved.length}
		<section class="saved" aria-labelledby="saved-title">
			<h2 id="saved-title">Opened on this device</h2>
			<ul>
				{#each data.saved as b (b.ref)}
					<li>
						<a href="/bookings/{b.ref}">
							<span class="emoji" aria-hidden="true">{b.emoji}</span>
							<span class="ref">{b.ref}</span>
							<span>{b.option}</span>
							{#if b.status === 'cancelled'}<span class="pill">Cancelled</span>{/if}
						</a>
					</li>
				{/each}
			</ul>
			<form method="POST" action="?/forget" use:enhance>
				<button class="linkish">Forget these on this device</button>
			</form>
		</section>
	{/if}
</main>

<style>
	main {
		display: grid;
		gap: 28px;
	}
	h1 {
		font: 300 clamp(32px, 4.4vw, 50px) / 1.08 var(--display);
		margin: 0 0 12px;
	}
	.intro p {
		margin: 0;
		font-size: 19px;
		color: var(--mute);
	}
	.tag {
		display: grid;
		gap: 16px;
		padding: 26px;
		border-radius: 20px;
		background: var(--bone);
		color: var(--ink);
	}
	.tag h2 {
		margin: 0;
		font: 400 24px var(--display);
	}
	.tag .field {
		color: var(--ink);
	}
	.tag .btn {
		background: var(--ink);
		color: var(--bone);
	}
	.hole {
		display: none;
	}
	.small {
		margin: 0;
		font-size: 14px;
		opacity: 0.75;
	}
	code {
		background: rgba(var(--ink-rgb), 0.12);
	}
	.saved ul {
		list-style: none;
		padding: 0;
		margin: 0 0 12px;
		display: grid;
		gap: 8px;
	}
	.saved a {
		display: flex;
		gap: 12px;
		align-items: center;
		padding: 12px 16px;
		border: 1px solid rgba(var(--bone-rgb), 0.2);
		border-radius: 14px;
		text-decoration: none;
	}
	.saved .ref {
		color: var(--magenta);
		font: 400 14px var(--display);
	}
	.emoji {
		display: none;
	}
	.pill {
		margin-left: auto;
		font-size: 12px;
		padding: 2px 9px;
		border-radius: 999px;
		border: 1px solid var(--magenta);
		color: var(--magenta);
	}
</style>
