<script lang="ts">
	import { enhance } from '$app/forms';
	import VanBadge from '#lib/3d/VanBadge.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	let busy = $state(false);
</script>

<svelte:head>
	<title>Your booking · Eclipse</title>
</svelte:head>

<div class="page">
<main>
	<div class="intro">
		<VanBadge size={240} />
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
</div>

<style>
	main {
		min-height: 100vh;
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 28rem);
		grid-template-areas:
			'intro tag'
			'saved saved';
		gap: 3rem 4rem;
		align-items: center;
		max-width: 1080px;
		margin: 0 auto;
		padding: 8rem 1.5rem 4rem;
	}
	.page {
		background:
			radial-gradient(ellipse at 15% 30%, rgba(255, 107, 53, 0.18), transparent 50%),
			radial-gradient(ellipse at 90% 80%, rgba(46, 196, 182, 0.14), transparent 50%);
	}
	.intro {
		grid-area: intro;
	}
	.intro h1 {
		font-size: clamp(2.6rem, 6vw, 4.4rem);
		color: var(--corona);
		margin-top: 2rem;
		transform: rotate(-3deg);
		transform-origin: left;
	}
	.intro p {
		font-size: 1.2rem;
		max-width: 32ch;
	}
	.tag-wrap {
		grid-area: tag;
		/* the string the tag hangs from */
		position: relative;
		padding-top: 3rem;
	}
	.tag-wrap::before {
		content: '';
		position: absolute;
		top: 0;
		left: 50%;
		width: 3px;
		height: 4.2rem;
		background: var(--corona);
		border-radius: 2px;
		transform: rotate(8deg);
		transform-origin: top;
	}
	.tag {
		position: relative;
		display: grid;
		gap: 1rem;
		background: var(--paper);
		color: var(--ink);
		padding: 3rem 2rem 2rem;
		border-radius: 28px 28px 18px 18px;
		clip-path: polygon(14% 0, 86% 0, 100% 9%, 100% 100%, 0 100%, 0 9%);
		box-shadow: 0 24px 50px rgba(10, 4, 20, 0.5);
		transform: rotate(2deg);
	}
	.hole {
		position: absolute;
		top: 1rem;
		left: 50%;
		width: 1.1rem;
		height: 1.1rem;
		margin-left: -0.55rem;
		border-radius: 50%;
		background: var(--night);
		box-shadow: 0 0 0 4px var(--corona);
	}
	.tag h2 {
		font-size: 1.9rem;
		color: var(--dusk);
		margin: 0;
		text-align: center;
	}
	.field input[name='ref'] {
		text-transform: uppercase;
		font-weight: 800;
		letter-spacing: 0.08em;
	}
	.error {
		margin: 0;
		padding: 0.75rem 1rem;
		border-radius: 12px;
		background: #ffe1d6;
		color: #8a2400;
		font-weight: 600;
	}
	.small {
		margin: 0;
		font-size: 0.9rem;
		color: #5a4a6e;
	}
	.demo code {
		background: #f3e2bb;
		padding: 0.1rem 0.35rem;
		border-radius: 6px;
	}
	.saved {
		grid-area: saved;
	}
	.saved h2 {
		font-size: 1.5rem;
	}
	.saved ul {
		list-style: none;
		padding: 0;
		margin: 0 0 1rem;
		display: flex;
		flex-wrap: wrap;
		gap: 0.8rem;
	}
	.saved a {
		display: inline-flex;
		align-items: center;
		gap: 0.6rem;
		padding: 0.7rem 1.1rem;
		border-radius: 999px;
		background: rgba(255, 243, 214, 0.1);
		color: var(--paper);
		text-decoration: none;
		border: 2px solid rgba(255, 243, 214, 0.25);
	}
	.saved a:hover {
		border-color: var(--corona);
	}
	.saved .ref {
		font-weight: 800;
		color: var(--corona);
	}
	.pill {
		font-size: 0.8rem;
		padding: 0.1rem 0.5rem;
		border-radius: 999px;
		background: var(--van);
		color: var(--ink);
		font-weight: 600;
	}
	.linkish {
		background: none;
		border: 0;
		padding: 0;
		color: var(--lake);
		font: inherit;
		text-decoration: underline;
		cursor: pointer;
	}
	@media (max-width: 820px) {
		main {
			grid-template-columns: 1fr;
			grid-template-areas: 'intro' 'tag' 'saved';
			padding-top: 6rem;
		}
		.intro {
			text-align: center;
			justify-items: center;
			display: grid;
		}
		.intro h1 {
			transform-origin: center;
		}
	}
</style>
