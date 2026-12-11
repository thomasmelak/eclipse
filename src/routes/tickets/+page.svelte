<script lang="ts">
	import { onMount } from 'svelte';
	import { enhance } from '$app/forms';
	import { PASSES } from '#lib/content.ts';
	import { currentEdition } from '#lib/config/edition.ts';
	import { formatDay } from '#lib/dates.ts';
	import { world } from '#lib/journey/world.svelte.ts';
	import AlertForm from '#lib/components/AlertForm.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	onMount(() => world.focus(1));

	let plan = $state<'once' | 'family'>('once');
	let picked = $state<string | null>(form?.passId ?? null);
	const birr = (n: number) => `${new Intl.NumberFormat('en-US').format(n)} ETB`;
</script>

<svelte:head><title>Tickets, Eclipse</title></svelte:head>

<h1 class="title">Passes for chapter XVII</h1>
<p class="lede">
	{currentEdition.location}, {formatDay(currentEdition.startDate)} to {formatDay(currentEdition.endDate)}. Holding now fixes your place and your price. If XVII doesn't run, you get it all back.
</p>
{#if form?.held}<p class="flash" role="status">{form.held}</p>{/if}

<div class="seg big" role="tablist" aria-label="How you want to come">
	<button role="tab" aria-selected={plan === 'once'} onclick={() => ((plan = 'once'), (picked = null))}>One chapter<small>Pay once, for XVII</small></button>
	<button role="tab" aria-selected={plan === 'family'} onclick={() => ((plan = 'family'), (picked = null))}>Eclipse family<small>Monthly, every chapter</small></button>
</div>

<ul class="passes">
	{#each PASSES[plan] as p (p.id)}
		<li class:open={picked === p.id}>
			<button class="pass-row" aria-expanded={picked === p.id} onclick={() => (picked = picked === p.id ? null : p.id)}>
				<span><b>{p.name}</b>{#if p.popular} <i class="badge">Most taken</i>{/if}<small>{p.line}</small></span>
				<strong>{birr(p.price)}{#if plan === 'family'}<em>/mo</em>{/if}</strong>
			</button>
			{#if picked === p.id}
				<form class="pass-form" method="POST" action="?/hold" use:enhance novalidate>
					<input type="hidden" name="plan" value={plan} />
					<input type="hidden" name="passId" value={p.id} />
					<ul class="ticks">{#each p.includes as x (x)}<li>{x}</li>{/each}</ul>
					<div class="grid3">
						<label class="field">How many<select name="qty">{#each [1, 2, 3, 4, 5, 6] as n (n)}<option>{n}</option>{/each}</select></label>
						<label class="field">Name<input name="name" autocomplete="name" value={form?.name ?? ''} /></label>
						<label class="field">Email<input name="email" type="email" autocomplete="email" value={form?.email ?? ''} /></label>
					</div>
					{#if form?.error && form.passId === p.id}<p class="error" role="alert">{form.error}</p>{/if}
					<button class="btn">Hold my place</button>
					<p class="muted small">No payment is taken yet.{plan === 'family' ? ' Charged monthly, cancel any time.' : ''}</p>
				</form>
			{/if}
		</li>
	{/each}
</ul>

{#if data.holds.length}
	<section class="saved">
		<h2>My held places</h2>
		<ul class="holds">
			{#each data.holds as h (h.code)}
				<li class={h.status}>
					<b>{h.code}</b><span>{h.qty} × {h.passName}{h.plan === 'family' ? ' (monthly)' : ''}, {birr(h.price * h.qty)}{h.plan === 'family' ? ' a month' : ''}</span>
					{#if h.status === 'held'}
						<form method="POST" action="?/release" use:enhance><input type="hidden" name="code" value={h.code} /><button class="linkish">Release</button></form>
					{:else}<em>Released</em>{/if}
				</li>
			{/each}
		</ul>
	</section>
{/if}
<p class="muted">Sleeping in a room or a bell tent instead? Those are booked separately: <a href="/bookings">manage a room or tent booking</a>.</p>
<AlertForm title="Rather just be told the next date?" line="Leave an address. You get one message, the hour the date is fixed, and nothing else." />
