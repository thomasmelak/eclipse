<script lang="ts">
	import { onMount } from 'svelte';
	import { enhance } from '$app/forms';
	import { MERCH } from '#lib/content.ts';
	import { world } from '#lib/journey/world.svelte.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	type Line = { id: string; name: string; size: string | null; price: number; qty: number };
	const BAG = 'eclipse-bag';
	let bag = $state<Line[]>([]);
	let filter = $state('All');
	let sizes = $state<Record<string, string>>({});
	let sizeError = $state<string | null>(null);

	onMount(() => {
		world.focus(1);
		try {
			bag = JSON.parse(localStorage.getItem(BAG) ?? '[]');
		} catch {}
	});
	$effect(() => {
		localStorage.setItem(BAG, JSON.stringify(bag));
	});

	const kinds = ['All', 'Apparel', 'Accessories', 'Print'];
	const items = $derived(MERCH.filter((m) => filter === 'All' || m.kind === filter));
	const total = $derived(bag.reduce((n, l) => n + l.price * l.qty, 0));
	const birr = (n: number) => `${new Intl.NumberFormat('en-US').format(n)} ETB`;

	function add(m: (typeof MERCH)[number]) {
		const size = m.sizes ? sizes[m.id] : null;
		if (m.sizes && !size) return (sizeError = m.id);
		sizeError = null;
		const line = bag.find((l) => l.id === m.id && l.size === size);
		if (line) line.qty = Math.min(9, line.qty + 1);
		else bag.push({ id: m.id, name: m.name, size, price: m.price, qty: 1 });
	}
	function step(i: number, d: number) {
		const q = bag[i].qty + d;
		if (q <= 0) bag.splice(i, 1);
		else bag[i].qty = Math.min(9, q);
	}
	const art = (i: number) => 14 + (i % 3) * 4;
</script>

<svelte:head><title>Merch, Eclipse</title></svelte:head>

<h1 class="title">Everything here goes in a bag and comes back dusty.</h1>
<p class="lede">Made once per edition and never reprinted. When a size is gone it stays gone. Reserve now, pick up at the merch tent by the gate.</p>
{#if form?.placed}<p class="flash" role="status">{form.placed}</p>{/if}

<div class="seg" role="tablist" aria-label="Filter by kind">
	{#each kinds as k (k)}
		<button role="tab" aria-selected={filter === k} onclick={() => (filter = k)}>{k} <small>{k === 'All' ? MERCH.length : MERCH.filter((m) => m.kind === k).length}</small></button>
	{/each}
</div>

<ul class="shop">
	{#each items as m, i (m.id)}
		<li>
			<div class="art" aria-hidden="true">
				<svg viewBox="0 0 120 120">{#each Array(7) as _, k (k)}<circle cx="60" cy="60" r={art(i) + k * 7} />{/each}<circle class="f" cx={54 + (i % 4) * 4} cy="60" r={art(i)} /></svg>
				{#if m.edition}<span>Ed. {m.edition}</span>{/if}
			</div>
			<b>{m.name}</b><span class="muted">{m.kind}</span><strong>{birr(m.price)}</strong>
			<div class="row">
				{#if m.sizes}
					<label class="sr" for="size-{m.id}">Size</label>
					<select id="size-{m.id}" bind:value={sizes[m.id]}><option value={undefined}>Size</option>{#each m.sizes as z (z)}<option>{z}</option>{/each}</select>
				{/if}
				<button class="btn small" onclick={() => add(m)}>Add to bag</button>
			</div>
			{#if sizeError === m.id}<p class="error small" role="alert">Pick a size first.</p>{/if}
		</li>
	{/each}
</ul>

<section class="bag panel">
	<h2>Your bag</h2>
	{#if bag.length}
		<ul>
			{#each bag as l, i (l.id + l.size)}
				<li>
					<span>{l.name}{l.size ? ` (${l.size})` : ''}</span>
					<div class="stepper"><button onclick={() => step(i, -1)} aria-label="One fewer">−</button><output>{l.qty}</output><button onclick={() => step(i, 1)} aria-label="One more">+</button></div>
					<b>{birr(l.price * l.qty)}</b>
				</li>
			{/each}
		</ul>
		<p class="summary">Total <b>{birr(total)}</b>. Pay at pickup.</p>
		<form method="POST" action="?/order" class="grid3" novalidate use:enhance={() => async ({ result, update }) => {
			if (result.type === 'success') bag = [];
			await update();
		}}>
			<input type="hidden" name="lines" value={JSON.stringify(bag.map(({ id, size, qty }) => ({ id, size, qty })))} />
			<label class="field">Name<input name="name" autocomplete="name" /></label>
			<label class="field">Email<input name="email" type="email" autocomplete="email" /></label>
			<div class="field"><span>&nbsp;</span><button class="btn">Reserve for pickup</button></div>
		</form>
		{#if form?.error}<p class="error" role="alert">{form.error}</p>{/if}
	{:else}
		<p class="muted">Nothing in it yet. Add something above.</p>
	{/if}
</section>

{#if data.orders.length}
	<section class="saved">
		<h2>My reservations</h2>
		<ul class="holds">
			{#each data.orders as o (o.code)}
				<li><b>{o.code}</b><span>{o.lines.reduce((n, l) => n + l.qty, 0)} items, {birr(o.total)}. Merch tent at the gate, Langano.</span></li>
			{/each}
		</ul>
	</section>
{/if}
