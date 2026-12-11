<!--
  Map of the real road from Addis Ababa to Lake Langano, with pickup points,
  the lunch stop and every bus where it is right now.
-->
<script lang="ts">
	import { EXTRA_TOWNS, LAKES, ROAD, ROAD_KM, STOP_COORDS, positionAt, shuttleStops } from './geo.ts';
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

	const LAT0 = 9.08, LAT1 = 7.48, LNG0 = 38.35, LNG1 = 39.3;
	const W = 560, H = 900;
	const x = (lng: number) => ((lng - LNG0) / (LNG1 - LNG0)) * W;
	const y = (lat: number) => ((LAT0 - lat) / (LAT0 - LAT1)) * H;
	const path = (pts: [number, number][], close = false) =>
		pts.map(([la, ln], i) => `${i ? 'L' : 'M'}${x(ln).toFixed(1)},${y(la).toFixed(1)}`).join(' ') + (close ? 'Z' : '');
	const lakeCentre = (o: [number, number][]) => o.reduce((a, [la, ln]) => [a[0] + la / o.length, a[1] + ln / o.length], [0, 0]);

	/** Which side of its dot each stop's label sits, so labels miss the lakes and pins. */
	const SIDE: Record<string, 'left' | 'right' | 'below'> = { addis: 'left', ziway: 'left', langano: 'below' };
	const stops = shuttleStops.filter((s) => STOP_COORDS[s.id]).map((s) => ({ ...s, ll: STOP_COORDS[s.id] }));
</script>

<figure>
	<svg viewBox="0 0 {W} {H}" role="img" aria-label="Map of the road from Addis Ababa to Lake Langano via Mojo and Ziway">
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
			{#if s.id !== 'addis' || !pickupPoints.length}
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
					{lunch ? `${s.name}, lunch` : s.name}
				</text>
			</g>
			{/if}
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
				<circle r="9" class="halo" />
				<text y="-16" text-anchor="middle" class="bus-name">{b.busName}</text>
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
		background: rgba(var(--bone-rgb), 0.04);
		border: 1px solid rgba(var(--bone-rgb), 0.14);
		border-radius: 22px;
	}
	.lake {
		fill: rgba(var(--bone-rgb), 0.06);
		stroke: rgba(var(--bone-rgb), 0.4);
		stroke-width: 1.2;
	}
	.lake-name {
		font: italic 400 12px var(--body);
		fill: var(--mute);
	}
	.road-edge {
		fill: none;
		stroke: rgba(var(--bone-rgb), 0.18);
		stroke-width: 8;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	.road {
		fill: none;
		stroke: rgba(var(--bone-rgb), 0.55);
		stroke-width: 1.6;
		stroke-dasharray: 5 6;
		stroke-linecap: round;
	}
	.town circle {
		fill: rgb(var(--ink-rgb));
		stroke: var(--mute);
		stroke-width: 1.5;
	}
	.town text,
	.stop text,
	.pickup text {
		font: 400 13px var(--display);
		letter-spacing: 0.02em;
		fill: var(--bone);
		paint-order: stroke;
		stroke: rgb(var(--ink-rgb));
		stroke-width: 4px;
	}
	.town text {
		font: 400 12px var(--body);
		fill: var(--mute);
	}
	.stop circle {
		fill: rgb(var(--ink-rgb));
		stroke: var(--bone);
		stroke-width: 2;
	}
	.stop.lunch circle,
	.stop.end circle {
		fill: var(--magenta);
		stroke: var(--magenta);
	}
	.stop.lunch text,
	.stop.end text {
		fill: var(--magenta);
	}
	.pickup path {
		fill: var(--magenta);
		stroke: rgb(var(--ink-rgb));
		stroke-width: 2;
	}
	.pickup circle {
		fill: rgb(var(--ink-rgb));
	}
	.bus {
		transition: transform 1.2s cubic-bezier(0.34, 1.56, 0.64, 1);
	}
	.bus.dim {
		opacity: 0.4;
	}
	.halo {
		fill: var(--magenta);
		stroke: rgb(var(--ink-rgb));
		stroke-width: 2;
		filter: drop-shadow(0 0 6px var(--magenta));
	}
	.bus-name {
		font: 400 13px var(--display);
		fill: var(--bone);
		paint-order: stroke;
		stroke: rgb(var(--ink-rgb));
		stroke-width: 4px;
	}
	figcaption {
		margin-top: 10px;
		font-size: 14px;
		color: var(--mute);
	}
</style>
