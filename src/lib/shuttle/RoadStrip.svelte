<!--
  The trip as a strip of road: every stop in order, the van where it is now,
  and the lunch stop called out.
-->
<script lang="ts">
	import { routeStops } from '#lib/config/edition.ts';

	let { progress, lunchStopId = 'ziway', lunchLabel = 'Lunch' }: { progress: number; lunchStopId?: string; lunchLabel?: string } =
		$props();
	const pct = (x: number) => `${(x * 100).toFixed(2)}%`;
</script>

<div class="strip" role="img" aria-label="The bus is {Math.round(progress * 100)} percent of the way to Langano">
	<div class="road">
		<div class="done" style:width={pct(progress)}></div>
	</div>
	{#each routeStops as stop, i (stop.id)}
		<div class="stop" class:passed={progress >= stop.at - 0.001} class:lunch={stop.id === lunchStopId} class:minor={i > 0 && i < routeStops.length - 1 && stop.id !== lunchStopId} style:left={pct(stop.at)}>
			<span class="dot"></span>
			<span class="name">{stop.name}</span>
			{#if stop.id === lunchStopId}<span class="tag">🍲 {lunchLabel}</span>{/if}
		</div>
	{/each}
	<span class="van" style:left={pct(progress)} aria-hidden="true">🚐</span>
</div>

<style>
	.strip {
		position: relative;
		height: 7.5rem;
		margin: 0 2.5rem;
	}
	.road {
		position: absolute;
		top: 2.6rem;
		left: 0;
		right: 0;
		height: 14px;
		border-radius: 999px;
		background: repeating-linear-gradient(90deg, #2b2326 0 18px, #3a2f33 18px 36px);
		border: 3px solid var(--ink);
	}
	.done {
		height: 100%;
		border-radius: 999px;
		background: linear-gradient(90deg, var(--van), var(--corona));
		transition: width 1.2s cubic-bezier(0.34, 1.56, 0.64, 1);
	}
	.stop {
		position: absolute;
		top: 2.25rem;
		transform: translateX(-50%);
		display: grid;
		justify-items: center;
		gap: 0.35rem;
		white-space: nowrap;
	}
	.dot {
		width: 22px;
		height: 22px;
		border-radius: 50%;
		background: var(--paper);
		border: 3px solid var(--ink);
	}
	.passed .dot {
		background: var(--corona);
	}
	.lunch .dot {
		background: var(--lake);
	}
	.name {
		font-weight: 700;
		font-size: 0.95rem;
	}
	.tag {
		font-size: 0.8rem;
		font-weight: 700;
		color: var(--ink);
		background: var(--lake);
		padding: 0.1rem 0.55rem;
		border-radius: 999px;
		border: 2px solid var(--ink);
	}
	.van {
		position: absolute;
		top: 0;
		font-size: 2.2rem;
		line-height: 1;
		transform: translateX(-50%) scaleX(-1);
		transition: left 1.2s cubic-bezier(0.34, 1.56, 0.64, 1);
	}
	@media (max-width: 640px) {
		.strip {
			margin: 0 1.5rem;
		}
		.name {
			font-size: 0.75rem;
		}
		.minor .name,
		.lunch .name {
			display: none;
		}
	}
</style>
