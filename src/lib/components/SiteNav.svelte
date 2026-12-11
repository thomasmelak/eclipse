<script lang="ts">
	import { page } from '$app/state';
	import { tick, untrack } from 'svelte';
	import { navLinks } from '#lib/config/nav.ts';
	import { moonPhase } from '#lib/content.ts';
	import { world } from '#lib/journey/world.svelte.ts';

	let open = $state(false);
	let menuEl: HTMLDivElement | undefined = $state();
	let moonBtn: HTMLButtonElement | undefined = $state();
	const moon = moonPhase();
	const groups = [...new Set(navLinks.map((l) => l.group))];

	const current = (href: string) =>
		page.url.pathname === href || (href !== '/' && page.url.pathname.startsWith(href)) ? 'page' : undefined;

	// tonight's real moon, drawn at its phase: it is the menu button
	function moonPath(f: number, r: number) {
		const c = r + 2;
		const cos = Math.cos(2 * Math.PI * f);
		const rx = Math.abs(cos) * r;
		const wax = f < 0.5;
		const crescent = cos > 0;
		const outer = wax ? 1 : 0;
		const inner = wax ? (crescent ? 0 : 1) : crescent ? 1 : 0;
		return { c, d: `M${c} ${c - r}A${r} ${r} 0 0 ${outer} ${c} ${c + r}A${rx.toFixed(2)} ${r} 0 0 ${inner} ${c} ${c - r}Z` };
	}

	let pauseTimer: ReturnType<typeof setTimeout>;
	async function setOpen(v: boolean) {
		open = v;
		clearTimeout(pauseTimer);
		if (v) pauseTimer = setTimeout(() => world.pause(true), 850);
		else world.pause(false);
		document.body.classList.toggle('menu-open', v);
		await tick();
		if (v) menuEl?.querySelector('a')?.focus();
		else moonBtn?.focus({ preventScroll: true });
	}

	// close the menu whenever the page changes
	$effect(() => {
		void page.url.pathname;
		untrack(() => {
			if (open) {
				open = false;
				clearTimeout(pauseTimer);
				world.pause(false);
				document.body.classList.remove('menu-open');
			}
		});
	});
</script>

<svelte:window onkeydown={(e) => e.key === 'Escape' && open && setOpen(false)} />

{#snippet moonSvg(r: number)}
	{@const m = moonPath(moon.f, r)}
	<svg class="moon-svg" viewBox="0 0 {m.c * 2} {m.c * 2}" width={m.c * 2} height={m.c * 2} aria-hidden="true">
		<circle cx={m.c} cy={m.c} {r} class="moon-dark" />
		<path d={m.d} class="moon-lit" />
		<circle cx={m.c} cy={m.c} r={r + 1.5} class="moon-ring" />
	</svg>
{/snippet}

<header class="nav">
	<a class="pill logo" href="/" aria-label="Eclipse, home"><i class="mark" aria-hidden="true"></i>ECLIPSE</a>
	<div class="nav-right">
		<button
			class="pill sound-toggle"
			aria-pressed={world.soundOn}
			aria-label="Sound"
			onclick={() => (world.soundOn ? world.stopSound() : world.startSound())}
		>
			<span class="eq" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
			<span class="sound-label">{world.soundOn ? 'Mute' : 'Sound'}</span>
		</button>
		<a class="tix" href="/tickets" aria-current={current('/tickets')}><b>Tickets</b><small>30 Dec</small></a>
		<button
			class="pill moon-btn"
			bind:this={moonBtn}
			aria-expanded={open}
			aria-controls="menu"
			onclick={() => setOpen(!open)}
		>
			{@render moonSvg(11)}<span>Menu</span>
		</button>
	</div>
</header>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div
	class="menu"
	id="menu"
	role="dialog"
	aria-modal="true"
	aria-label="Menu"
	class:open
	inert={!open}
	aria-hidden={!open}
	bind:this={menuEl}
	onclick={(e) => e.target === e.currentTarget && setOpen(false)}
>
	<div class="menu-in">
		{#each groups as g (g)}
			<section>
				<h2>{g}</h2>
				<ul>
					{#each navLinks.filter((l) => l.group === g) as link, i (link.href)}
						<li style="--i:{i}">
							<a href={link.href} aria-current={current(link.href)} onclick={() => setOpen(false)}>
								<span class="ml">{link.label}</span><span class="md">{link.line}</span>
							</a>
						</li>
					{/each}
				</ul>
			</section>
		{/each}
		<div class="menu-foot">
			<p>{@render moonSvg(7)} Moon tonight: {moon.lit}% {moon.name.toLowerCase()}</p>
			<button class="btn small ghost" onclick={() => world.toggleTheme()}>{world.theme === 'light' ? 'Dark' : 'Light'}</button>
			<button class="btn small ghost" onclick={() => setOpen(false)}>Close</button>
		</div>
	</div>
</div>
