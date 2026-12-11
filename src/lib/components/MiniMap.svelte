<script lang="ts">
	// The real road, Atmosphere in Bole to the camp at Langano, projected flat (lng, lat).
	let { progress = 0, end = 0 }: { progress?: number; end?: number } = $props();

	const ROUTE: [number, number][] = [[38.784, 8.989], [38.98, 8.75], [39.12, 8.59], [38.82, 8.15], [38.72, 7.93], [38.7, 7.84], [38.72, 7.6]];
	// [route point, scroll progress] for each stop
	const STOP_AT: [number, number][] = [[0, 0], [2, 0.28], [4, 0.74], [6, 1]];
	const geo = ([lng, lat]: [number, number]): [number, number] => [(lng - 38.5) * 100, (9.06 - lat) * 100];
	const RP = ROUTE.map(geo);
	const RLEN: number[] = [];
	RP.forEach((p, i) => RLEN.push(i ? RLEN[i - 1] + Math.hypot(p[0] - RP[i - 1][0], p[1] - RP[i - 1][1]) : 0));
	const total = RLEN[RLEN.length - 1];
	const points = RP.map((p) => p.map((v) => v.toFixed(1)).join(',')).join(' ');
	const lakes = [[38.83, 7.98, 6, 10], [38.79, 7.6, 7, 6], [38.6, 7.62, 3.5, 4]].map(([lng, lat, rx, ry]) => {
		const [x, y] = geo([lng, lat]);
		return { x, y, rx, ry };
	});
	const stops = [[0, 'Addis'], [2, 'Mojo'], [4, 'Ziway'], [6, 'Langano']] as const;

	// scroll progress to distance along the road, segment by segment between stops
	const along = $derived.by(() => {
		let k = 1;
		while (k < STOP_AT.length - 1 && progress > STOP_AT[k][1]) k++;
		const [i0, p0] = STOP_AT[k - 1];
		const [i1, p1] = STOP_AT[k];
		return RLEN[i0] + (RLEN[i1] - RLEN[i0]) * Math.min(1, Math.max(0, (progress - p0) / (p1 - p0)));
	});
	const bus = $derived.by(() => {
		let j = 1;
		while (j < RP.length - 1 && RLEN[j] < along) j++;
		const t = (along - RLEN[j - 1]) / Math.max(1e-6, RLEN[j] - RLEN[j - 1]);
		return [RP[j - 1][0] + (RP[j][0] - RP[j - 1][0]) * t, RP[j - 1][1] + (RP[j][1] - RP[j - 1][1]) * t];
	});
</script>

<figure class="minimap" class:gone={end > 0.05} aria-label="Route from Addis Ababa to Lake Langano">
	<svg viewBox="-4 -6 86 160" width="86" height="160" aria-hidden="true">
		<g class="mm-lakes">
			{#each lakes as l, i (i)}
				<ellipse cx={l.x} cy={l.y} rx={l.rx} ry={l.ry} />
				<ellipse cx={l.x} cy={l.y} rx={l.rx * 0.55} ry={l.ry * 0.55} />
			{/each}
		</g>
		<polyline class="mm-road" {points} />
		<polyline class="mm-done" {points} pathLength="1" stroke-dasharray="1" stroke-dashoffset={1 - along / total} />
		{#each stops as [i, label] (label)}
			<circle class="mm-stop" cx={RP[i][0]} cy={RP[i][1]} r="1.8" />
			<text x={RP[i][0] - 5} y={RP[i][1] + 2} text-anchor="end">{label}</text>
		{/each}
		<circle class="mm-bus" r="3" cx={bus[0]} cy={bus[1]} />
	</svg>
</figure>
