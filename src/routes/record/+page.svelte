<script lang="ts">
	import { onMount } from 'svelte';
	import { enhance } from '$app/forms';
	import { CHAPTERS } from '#lib/content.ts';
	import { world } from '#lib/journey/world.svelte.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	onMount(() => world.focus(0.62));

	const observed = CHAPTERS.filter((c) => c.observed).length;
	const blank = CHAPTERS.filter((c) => !c.observed && !c.current).length;
	const days = Math.max(0, Math.round((Date.now() - Date.UTC(2026, 6, 5)) / 86400000));
	const when = (iso: string) => new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Addis_Ababa' });
	let open = $state(form?.n ?? 'XVII');
</script>

<svelte:head><title>The record, Eclipse</title></svelte:head>

<h1 class="title">Every chapter, and the fourteen we can't prove.</h1>
<p class="lede">Numbering implies a record. There isn't one. Only XV and XVI left anything behind. The rest are held open rather than dropped.</p>
<p class="stats"><span><b>{observed}</b> on record</span><span><b>{blank}</b> with nothing</span><span>last contact <b>{days}</b> days ago</span></p>

<ol class="ledger">
	{#each CHAPTERS.slice().reverse() as c (c.n)}
		{@const mem = data.memories[c.n] ?? []}
		<li class={c.observed ? 'obs' : c.current ? 'now' : 'blank'}>
			<details open={open === c.n} ontoggle={(e) => (e.currentTarget as HTMLDetailsElement).open && (open = c.n)}>
				<summary><span class="num">{c.n}</span><span class="where">{c.place ?? 'Unobserved'}</span><span class="when">{c.current ? 'Next' : (c.dates ?? '')}</span></summary>
				<div class="ledger-body">
					<p>{c.text ?? 'No date, no location. It exists in whoever was standing there.'}</p>
					{#if c.place}
						<dl>
							<div><dt>Venue</dt><dd>{c.place}</dd></div>
							<div><dt>Water</dt><dd>{c.water}</dd></div>
							<div><dt>Position</dt><dd>{c.pos}</dd></div>
							<div><dt>Dates</dt><dd>{c.dates}{#if c.note} <small class="muted">({c.note})</small>{/if}</dd></div>
							{#if c.billed}<div><dt>Among those billed</dt><dd>{c.billed}</dd></div>{/if}
						</dl>
					{/if}
					{#if c.current}
						<div class="row"><a class="btn small" href="/tickets">Get a pass</a><a class="btn small ghost" href="/">Take the bus down</a></div>
					{/if}
					{#if mem.length}
						<ul class="memories">
							{#each mem as m, i (i)}<li>{m.text}<time>{when(m.at)}</time></li>{/each}
						</ul>
					{/if}
					{#if !c.current}
						<form class="inline" method="POST" action="?/memory" use:enhance={() => async ({ update }) => update({ reset: true })}>
							<input type="hidden" name="n" value={c.n} />
							<label class="sr" for="mem-{c.n}">What do you remember about chapter {c.n}?</label>
							<input id="mem-{c.n}" name="text" maxlength="280" placeholder="What do you remember about {c.n}?" />
							<button class="btn small ghost">Add</button>
						</form>
						{#if form?.error && form.n === c.n}<p class="error" role="alert">{form.error}</p>{/if}
					{/if}
				</div>
			</details>
		</li>
	{/each}
</ol>
