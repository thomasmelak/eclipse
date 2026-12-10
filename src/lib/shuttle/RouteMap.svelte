<!--
  Map of the real road from Addis Ababa to Lake Langano, with pickup points,
  the lunch stop and every bus where it is right now.
-->
<script lang="ts">
	import { routeStops } from '#lib/config/edition.ts';
	import { EXTRA_TOWNS, LAKES, ROAD, ROAD_KM, STOP_COORDS, positionAt } from './geo.ts';
	import type { PickupPoint } from './types.ts';

	interface MapBus {
		id: string;
		busName: string;
		progress: number;
	}
	let {
		buses = [],
		pickupPoints = [],
		lunchStopId = 'ziway',
		highlight = ''
	}: { buses?: MapBus[]; pickupPoints?: PickupPoint[]; lunchStopId?: string; highlight?: string } = $props();

	const LAT0 = 9.12, LAT1 = 7.42, LNG0 = 38.3, LNG1 = 39.35;
	const W = 420, H = 760;
	const x = (lng: number) => ((lng - LNG0) / (LNG1 - LNG0)) * W;
	const y = (lat: number) => ((LAT0 - lat) / (LAT0 - LAT1)) * H;
	const path = (pts: [number, number][], close = false) =>
		pts.map(([la, ln], i) => `${i ? 'L' : 'M'}${x(ln).toFixed(1)},${y(la).toFixed(1)}`).join(' ') + (close ? 'Z' : '');
	const lakeCentre = (o: [number, number][]) => o.reduce((a, [la, ln]) => [a[0] + la / o.length, a[1] + ln / o.length], [0, 0]);

	/** Which side of its dot each stop's label sits, so labels miss the lakes and pins. */
	const SIDE: Record<string, 'left' | 'right' | 'below'> = { addis: 'left', ziway: 'left', langano: 'below' };
	const stops = routeStops.filter((s) => STOP_COORDS[s.id]).map((s) => ({ ...s, ll: STOP_COORDS[s.id] }));
</script>

<figure>
	<svg viewBox="0 0 {W} {H}" role="img" aria-label="Map of the road from Addis Ababa to Lake Langano via Mojo, Meki and Ziway">
		{#each LAKES as lake (lake.name)}
			{@const [cl, cg] = lakeCentre(lake.outline)}
			<path d={path(lake.outline, true)} class="lake" />
			{#if lake.name === 'Lake Ziway'}
				<text x={x(cg)} y={y(cl)} class="lake-name" text-anchor="middle">{lake.name}</text>
			{/if}
		{/each}
		<path d={path(ROAD)} class="road-edge" />
		<path d={path(ROAD)} class="road" />

		{#each EXTRA_TOWNS as t (t.name)}
			<g transform="translate({x(t.lng)},{y(t.lat)})" class="town">
				<circle r="5" />
				<text x="-11" y="5" text-anchor="end">{t.name}</text>
			</g>
		{/each}
		{#each stops as s (s.id)}
			{@const lunch = s.id === lunchStopId}
			{@const end = s.id === 'langano'}
			{@const side = SIDE[s.id] ?? 'right'}
			<g transform="translate({x(s.ll[1])},{y(s.ll[0])})" class="stop" class:lunch class:end>
				<circle r={lunch || end ? 10 : 7} />
				<text
					x={side === 'left' ? -16 : side === 'right' ? 14 : 0}
					y={side === 'below' ? 34 : 6}
					text-anchor={side === 'left' ? 'end' : side === 'right' ? 'start' : 'middle'}
				>
					{lunch ? `🍲 ${s.name}` : end ? `🏕️ ${s.name}` : s.name}
				</text>
			</g>
		{/each}
		{#each pickupPoints as p (p.id)}
			<g transform="translate({x(p.lng)},{y(p.lat)})" class="pickup">
				<path d="M0,0 C-9,-12 -11,-18 -11,-22 A11,11 0 1 1 11,-22 C11,-18 9,-12 0,0Z" />
				<circle cy="-22" r="4" />
				<text x="16" y="-16">{p.name}</text>
			</g>
		{/each}

		{#each buses as b (b.id)}
			{@const [la, ln] = positionAt(b.progress)}
			<g class="bus" class:dim={highlight && highlight !== b.id} style:transform="translate({x(ln)}px, {y(la)}px)">
				<circle r="20" class="halo" />
				<text y="8" text-anchor="middle" class="van">🚌</text>
				<text y="-24" text-anchor="middle" class="bus-name">{b.busName}</text>
			</g>
		{/each}
	</svg>
	<figcaption>About {ROAD_KM} km of road: three hours of driving, plus lunch in Ziway.</figcaption>
</figure>

<style>
	figure {
		margin: 0;
	}
	svg {
		display: block;
		width: 100%;
		height: auto;
		background:
			radial-gradient(circle at 30% 10%, rgba(255, 182, 39, 0.18), transparent 40%),
			#f3dfb4;
		border: 3px solid var(--ink);
		border-radius: 22px;
		box-shadow: 0 10px 0 var(--ink);
	}
	.lake {
		fill: var(--lake);
		stroke: var(--ink);
		stroke-width: 2.5;
	}
	.lake-name {
		font: italic 600 13px var(--font-body);
		fill: #0d4f49;
	}
	.road-edge {
		fill: none;
		stroke: var(--ink);
		stroke-width: 11;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	.road {
		fill: none;
		stroke: var(--corona);
		stroke-width: 3;
		stroke-dasharray: 9 7;
		stroke-linecap: round;
	}
	.town circle {
		fill: var(--paper);
		stroke: var(--ink);
		stroke-width: 2;
	}
	.town text,
	.stop text,
	.pickup text {
		font: 700 15px var(--font-body);
		fill: var(--ink);
		paint-order: stroke;
		stroke: #f3dfb4;
		stroke-width: 5px;
	}
	.town text {
		font-weight: 500;
		font-size: 13px;
	}
	.stop circle {
		fill: var(--paper);
		stroke: var(--ink);
		stroke-width: 3;
	}
	.stop.lunch circle {
		fill: var(--lake);
	}
	.stop.end circle {
		fill: var(--corona);
	}
	.stop.lunch text,
	.stop.end text {
		font-family: var(--font-display);
		font-weight: 400;
		font-size: 17px;
	}
	.pickup path {
		fill: var(--van);
		stroke: var(--ink);
		stroke-width: 2.5;
	}
	.pickup circle {
		fill: var(--paper);
	}
	.bus {
		transition: transform 1.2s cubic-bezier(0.34, 1.56, 0.64, 1);
	}
	.bus.dim {
		opacity: 0.4;
	}
	.halo {
		fill: var(--corona);
		stroke: var(--ink);
		stroke-width: 3;
	}
	.van {
		font-size: 22px;
	}
	.bus-name {
		font: 400 15px var(--font-display);
		fill: var(--paper);
		paint-order: stroke;
		stroke: var(--ink);
		stroke-width: 5px;
	}
	figcaption {
		margin-top: 1.1rem;
		font-size: 0.95rem;
		opacity: 0.85;
	}
</style>
