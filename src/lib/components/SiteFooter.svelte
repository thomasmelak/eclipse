<script lang="ts">
	import { moonPhase } from '#lib/content.ts';
	const m = moonPhase();
</script>

<footer class="foot">
	<dl class="foot-facts">
		<div><dt>Run by</dt><dd>Venture Addis, Addis Ababa</dd></div>
		<div>
			<dt>Elsewhere</dt>
			<dd><a href="https://www.instagram.com/eclipsetravelmusicfest/" target="_blank" rel="noopener">@eclipsetravelmusicfest</a></dd>
		</div>
		<div><dt>Next contact</dt><dd>07.60°N 38.72°E</dd></div>
		<div><dt>Moon tonight</dt><dd>{m.lit}% {m.name.toLowerCase()}</dd></div>
	</dl>
</footer>
