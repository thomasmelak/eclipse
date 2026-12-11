<script lang="ts">
	import { onMount } from 'svelte';
	import { BRING, CAMP_KEY, LEGS, NIGHT } from '#lib/content.ts';
	import { world } from '#lib/journey/world.svelte.ts';

	onMount(() => world.focus(0.4));
	const total = LEGS.reduce((n, l) => n + l[2], 0);
	const rings = Array.from({ length: 9 }, (_, i) => i);
	const points: [number, number, string, boolean][] = [
		[220, 118, 'Water', false], [380, 226, 'Water', false], [340, 300, 'Water', false],
		[228, 212, 'Fires', true], [470, 104, 'Fires', true]
	];
</script>

<svelte:head><title>Field manual, Eclipse</title></svelte:head>

<div class="manual">
	<h1 class="title">Three nights on a lake, and what it takes.</h1>
	<p class="lede">The festival brings sound, water, power and a licence. You bring the ability to sleep outdoors.</p>

	<section>
		<h2>The road out</h2>
		<p class="muted">Addis to Langano, about {total} km. Roughly four hours with lunch.</p>
		<ol class="legs">{#each LEGS as [a, b, km, t, note] (a)}<li><b>{a} to {b}</b><span>{km} km, {t}</span><p>{note}</p></li>{/each}</ol>
		<p class="muted">The bus does all of this for you. <a href="/shuttle">Save a seat</a>.</p>
	</section>

	<section>
		<h2>The ground itself</h2>
		<p class="muted">Camp plan. Indicative only, it moves every edition.</p>
		<figure class="plan">
			<svg viewBox="0 0 600 360" role="img" aria-label="Camp plan: lake to the north, rig and floor by the shore, three camps, water points, two fire circles, gate and parking to the south">
				<g class="lines">{#each rings as i (i)}<ellipse cx={520 + i * 6} cy={-40 + i * 4} rx={260 + i * 34} ry={150 + i * 22} />{/each}</g>
				<path class="lake" d="M0 0 H600 V70 C520 96 430 64 330 86 C230 108 120 70 0 96 Z" />
				<text class="lab" x="24" y="40">Lake Langano</text>
				<rect class="zone core" x="250" y="110" width="110" height="46" rx="6" /><text class="lab" x="262" y="138">Rig and floor</text>
				<rect class="zone" x="40" y="130" width="160" height="70" rx="6" /><text class="lab" x="52" y="170">Camp A, shore</text>
				<rect class="zone" x="400" y="130" width="170" height="80" rx="6" /><text class="lab" x="412" y="174">Camp B, acacia</text>
				<rect class="zone" x="120" y="230" width="200" height="64" rx="6" /><text class="lab" x="132" y="266">Camp C, far field</text>
				{#each points as [x, y, label, fire], i (i)}<g class="pt" class:fire><circle cx={x} cy={y} r="5" /><text x={x + 10} y={y + 4}>{label}</text></g>{/each}
				<rect class="zone core" x="380" y="300" width="190" height="40" rx="6" /><text class="lab" x="392" y="325">Gate, parking, medical</text>
			</svg>
			<figcaption class="muted small">North is up. About 200 m from the shore to the gate.</figcaption>
		</figure>
		<dl class="key">{#each CAMP_KEY as [k, v] (k)}<div><dt>{k}</dt><dd>{v}</dd></div>{/each}</dl>
	</section>

	<section>
		<h2>What to bring</h2>
		<ul class="bring">{#each BRING as [k, v] (k)}<li><b>{k}</b><span>{v}</span></li>{/each}</ul>
	</section>

	<section>
		<h2>How a night runs</h2>
		<p class="muted">Times are approximate.</p>
		<ol class="night">{#each NIGHT as [t, k, v] (t)}<li><time>{t}</time><b>{k}</b><span>{v}</span></li>{/each}</ol>
	</section>

	<section class="rules">
		<h2>Two rules, both enforced</h2>
		<div><h3>Take it out with you.</h3><p>The lakes are shared with people who live there year round. A festival that leaves a mess is not invited back.</p></div>
		<div><h3>Ask before you film anyone.</h3><p>A camp is not a stage. If someone says no, that is the end of it.</p></div>
	</section>
</div>
