<script lang="ts">
	import { onMount } from 'svelte';
	import { world } from '#lib/journey/world.svelte.ts';
	import { currentEdition, routeStops } from '#lib/config/edition.ts';
	import { CHAPTERS, PARTNERS } from '#lib/content.ts';
	import { formatDay } from '#lib/dates.ts';
	import AlertForm from '#lib/components/AlertForm.svelte';
	import MiniMap from '#lib/components/MiniMap.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const birr = (n: number) => `${new Intl.NumberFormat('en-US').format(n)} ETB`;
	const copy: Record<string, [string, string, { href: string; label: string; ghost?: boolean } | null]> = {
		addis: ['8:00 AM, Atmosphere', 'Everyone meets at Atmosphere in Bole and leaves together on one bus.', { href: '/shuttle', label: 'Save my seat' }],
		mojo: ['Down into the Rift', 'The city thins out and the road drops toward the Rift. Flat land, acacias, windows down.', null],
		ziway: ['Lunch in Ziway', 'We stop by the lake for about an hour. Eat, stretch, find the bathroom.', { href: '/bus', label: "Where's the bus now?", ghost: true }],
		langano: ['Langano', 'The camp sits right on the lake. Tents under the acacias, rooms by the shore, and the rave down by the water. There is a cliff a short walk away for side quests.', { href: '/bookings', label: 'Manage my booking' }]
	};

	let journey: HTMLElement;
	let after: HTMLElement;
	let atEnd = $state(false);
	let progress = $state(0);
	let endP = $state(0);
	let timer: ReturnType<typeof setTimeout>;

	function advance() {
		if (!atEnd) return;
		const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
		scrollTo({ top: after.getBoundingClientRect().top + scrollY - innerHeight * 0.15, behavior: reduce ? 'auto' : 'smooth' });
	}

	function onScroll() {
		const max = journey.offsetHeight - innerHeight;
		const tail = (journey.querySelector('.end-space') as HTMLElement).offsetHeight;
		const drive = Math.max(1, max - tail);
		const at = routeStops.map((s) => s.at);
		const u = Math.min(1, Math.max(0, scrollY / drive));
		// every leg gets the same scroll (not to scale), mapped to the real stop positions
		const seg = Math.min(at.length - 2, Math.floor(u * (at.length - 1)));
		const p = at[seg] + (at[seg + 1] - at[seg]) * (u * (at.length - 1) - seg);
		const e = Math.min(1, Math.max(0, (scrollY - drive) / Math.max(1, tail)));
		world.focus(p, e);
		progress = p;
		endP = e;
		document.body.style.setProperty('--p', p.toFixed(4));
		// the text-free Langano view is a pause, not the end: cue the next section and move on
		atEnd = e > 0.12 && e < 0.995;
		document.body.classList.toggle('at-end', atEnd);
		clearTimeout(timer);
		if (atEnd) timer = setTimeout(advance, 3800);
	}

	onMount(() => {
		onScroll();
		return () => {
			clearTimeout(timer);
			document.body.classList.remove('at-end');
		};
	});
</script>

<svelte:window onscroll={onScroll} onresize={onScroll} />

<section class="journey" bind:this={journey}>
	<header class="hero-copy">
		<h1 class="mega">Eclipse</h1>
		<p class="coords">{currentEdition.location}<br />{formatDay(currentEdition.startDate)} to {formatDay(currentEdition.endDate)}</p>
		<p class="hero-line">Techno and Afro tech on the edge of the Rift. Scroll to take the bus down.</p>
	</header>
	{#each routeStops as stop, i (stop.id)}
		{@const c = copy[stop.id]}
		<article class="chap" style:top="calc({i / (routeStops.length - 1)} * (var(--drive) - 65svh) + 95svh)">
			<p class="chap-at">{stop.name}</p>
			<h2>{c[0]}</h2>
			<p>{c[1]}</p>
			{#if c[2]}<a class="btn" class:ghost={c[2].ghost} href={c[2].href}>{c[2].label}</a>{/if}
		</article>
	{/each}
	<div class="end-space" aria-hidden="true"></div>
	<MiniMap {progress} end={endP} />
	<button class="next-cue" onclick={advance}>Beds by the lake<span aria-hidden="true"></span></button>
</section>

<section class="after" bind:this={after}>
	<h2 class="title">Beds by the lake</h2>
	<ul class="stays">
		{#each data.stays as o (o.id)}
			<li><b>{o.name}</b><span>{o.tagline}</span><em>{birr(o.price)} a night, sleeps {o.capacity}</em></li>
		{/each}
	</ul>
	<div class="row">
		<a class="btn" href="/bookings">Manage my booking</a>
		<a class="btn ghost" href="/tickets">Get a pass</a>
		<a class="btn ghost" href="/shuttle">Save a bus seat</a>
	</div>
</section>

<section class="band-section record-teaser">
	<div class="split">
		<h2 class="title">Chapter XVII</h2>
		<p>Sixteen editions came before this one. Only XV at Lake Babugaya and XVI here at Langano left anything behind. The rest are held open, not dropped.</p>
	</div>
	<ol class="mini-ledger">
		{#each CHAPTERS.slice(-3) as c (c.n)}
			<li class:now={c.current}><b>{c.n}</b><span>{c.place}</span><em>{c.dates}</em></li>
		{/each}
	</ol>
	<div class="row"><a class="btn ghost" href="/record">Open the record</a><a class="btn ghost" href="/field-manual">Read the field manual</a></div>
</section>

<section class="band-section">
	<div class="split">
		<h2 class="title">Put the eclipse on a wall</h2>
		<p>The visualiser listens to the music through your microphone and draws the lake, the Rift and the eclipse in time with it. Run the controls on your laptop and the picture on a projector.</p>
	</div>
	<div class="row"><a class="btn" href="/visualiser" target="_blank">Open visualiser</a></div>
</section>

<section class="band-section">
	<div class="split">
		<h2 class="title">Who carries it</h2>
		<p>A lake has no power and no water. All of it arrives on a truck. <span class="muted">Names are placeholders.</span></p>
	</div>
	<div class="marquee" aria-label="Partners">
		<ul>
			{#each [...PARTNERS, ...PARTNERS] as [n, k, since], i (i)}
				<li aria-hidden={i >= PARTNERS.length ? 'true' : undefined}>
					<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="17" /><circle cx="20" cy="20" r="11" /><circle cx={14 + (i % 4) * 4} cy="20" r="6" class="f" /></svg>
					<b>{n}</b><span>{k}, since {since}</span>
				</li>
			{/each}
		</ul>
	</div>
</section>

<section class="band-section">
	<AlertForm title="Hear about XVIII first" line="Editions are announced about three weeks out. Leave an address and you get one message, the hour the next date is fixed." {form} />
</section>
