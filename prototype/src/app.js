import * as S from './store.js';
import vanUrl from './camper-van.glb';
import { createTechno } from './sound.js';
import * as C from './content.js';

const app = document.getElementById('app');
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const worldCanvas = document.querySelector('.world');
const labelLayer = document.querySelector('.labels');
let world = null;
/** The 3D road is most of the code and most of the work, so the page comes first and the road follows. */
async function startWorld() {
	try {
		const { createJourney, ROAD_LENGTH, roadY } = await import('./journey.js');
		const road = await createJourney(worldCanvas, { labels: labelLayer, vanUrl, vanFallbackUrl: VAN_FALLBACK, beat: () => (soundOn ? techno?.beatPhase() : null), bands: () => (soundOn ? techno?.bands() : null) });
		S.STOPS.forEach((s) => {
			const x = s.at * ROAD_LENGTH + (s.id === 'addis' ? 6 : 0);
			road.label(`<b>${s.id === 'addis' ? 'Atmosphere' : s.name}</b>${s.tag ? `<span>${s.tag}</span>` : s.id === 'addis' ? '<span>Pickup, Bole</span>' : ''}`, x, roadY(x) + 7.5, -7);
		});
		world = road;
		// catch up with whatever happened while it was being built
		world.setTheme(document.documentElement.dataset.theme);
		world.setPaused(document.hidden || document.body.classList.contains('menu-open'));
		aimWorld();
	} catch (err) {
		console.warn('3D did not start', err);
		document.body.classList.add('no-webgl');
	}
}
let journeyEl = null;
// ---------------------------------------------------------------- sound
const THEME_KEY = 'eclipse-theme';
/** Colours the page, and the browser's own bar around it on a phone. */
function paintTheme(t) {
	document.documentElement.dataset.theme = t;
	document.querySelector('meta[name="theme-color"]').content = t === 'light' ? '#ece6d9' : '#0b0b0a';
}
function setTheme(t) {
	paintTheme(t);
	localStorage.setItem(THEME_KEY, t);
	// fade the world out, swap its palette, fade it back in
	const canvas = document.querySelector('.world');
	if (world && canvas && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
		canvas.classList.add('swap');
		setTimeout(() => {
			world.setTheme(t);
			canvas.classList.remove('swap');
		}, 260);
	} else world?.setTheme(t);
	document.querySelectorAll('[data-action="theme"]').forEach((b) => (b.textContent = t === 'light' ? 'Night' : 'Day'));
}
paintTheme(localStorage.getItem(THEME_KEY) || (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark'));
const SOUND_KEY = 'eclipse-sound';
let techno = null;
let soundOn = false;
let level = 0;
function setLevel(v) {
	level = v;
	techno?.setLevel(v);
	world?.setEnergy(soundOn ? v : 0);
}
function startSound() {
	try {
		techno ??= createTechno();
		techno.setLevel(level);
		techno.start();
		soundOn = true;
	} catch {
		soundOn = false;
	}
	localStorage.setItem(SOUND_KEY, soundOn ? 'on' : 'off');
	setLevel(level);
	syncSoundUi();
}
function stopSound() {
	techno?.stop();
	soundOn = false;
	localStorage.setItem(SOUND_KEY, 'off');
	setLevel(level);
	syncSoundUi();
}
const askMotion = () => { if (world) { removeEventListener('touchend', askMotion); world.enableMotion(); } };
addEventListener('touchend', askMotion);
// leave the tab and everything stops: no drawing, no sound. Come back and it picks up where it was.
document.addEventListener('visibilitychange', () => {
	if (document.hidden) {
		world?.setPaused(true);
		if (soundOn) techno?.stop();
	} else {
		if (!document.body.classList.contains('menu-open')) world?.setPaused(false);
		if (soundOn) {
			techno?.setLevel(level);
			techno?.start();
		}
	}
});
const soundAsk = document.createElement('div');
soundAsk.className = 'sound-ask';
soundAsk.setAttribute('role', 'dialog');
soundAsk.setAttribute('aria-label', 'Play sound');
soundAsk.innerHTML = `<p><b>This trip has a soundtrack.</b> It starts quiet in Addis and gets louder all the way to Langano. Play sound?</p>
	<div class="row"><button class="btn small" data-sound="yes">Play sound</button><button class="btn small ghost" data-sound="no">Not now</button></div>`;
document.body.appendChild(soundAsk);
soundAsk.addEventListener('click', (e) => {
	const b = e.target.closest('[data-sound]');
	if (!b) return;
	world?.enableMotion();
	if (b.dataset.sound === 'yes') startSound();
	else stopSound();
	soundAsk.classList.add('leaving');
	setTimeout(() => (soundAsk.hidden = true), 320);
});
function syncSoundUi() {
	document.querySelectorAll('[data-action="sound"]').forEach((b) => {
		const l = b.querySelector('.sound-label');
		if (l) l.textContent = soundOn ? 'Mute' : 'Sound';
		else b.textContent = soundOn ? 'Mute' : 'Sound';
		b.setAttribute('aria-pressed', String(soundOn));
	});
}
// a saved "on" still needs one tap before the browser lets audio play
if (localStorage.getItem(SOUND_KEY) === 'on') {
	soundAsk.hidden = true;
	const resume = () => {
		removeEventListener('pointerdown', resume);
		removeEventListener('keydown', resume);
		startSound();
	};
	addEventListener('pointerdown', resume);
	addEventListener('keydown', resume);
} else if (localStorage.getItem(SOUND_KEY) === 'off') soundAsk.hidden = true;

// scroll is shared evenly between the legs of the road (not to scale), then mapped to the real stop positions
function roadAt(u, at) {
	const n = at.length - 1;
	const seg = Math.min(n - 1, Math.floor(u * n));
	return at[seg] + (at[seg + 1] - at[seg]) * (u * n - seg);
}
function onScroll() {
	if (!journeyEl) return;
	const max = journeyEl.offsetHeight - innerHeight;
	const tail = journeyEl.querySelector('.end-space').offsetHeight;
	const drive = Math.max(1, max - tail);
	const p = roadAt(Math.min(1, Math.max(0, scrollY / drive)), S.STOPS.map((s) => s.at));
	const e = Math.min(1, Math.max(0, (scrollY - drive) / Math.max(1, tail)));
	world?.setProgress(p);
	world?.setEnd(e);
	setLevel(p);
	document.body.style.setProperty('--p', p.toFixed(4));
	moveMiniMap(p, e);
	// the text-free Langano view is a pause, not the end: cue the next section and move on after a few seconds
	const lingering = e > 0.12 && e < 0.995;
	document.body.classList.toggle('at-end', lingering);
	clearTimeout(advanceTimer);
	if (lingering) advanceTimer = setTimeout(advance, 3800);
}
let advanceTimer = 0;
function advance() {
	const after = app.querySelector('.after');
	if (!after || !document.body.classList.contains('at-end')) return;
	const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
	scrollTo({ top: after.getBoundingClientRect().top + scrollY - innerHeight * 0.15, behavior: reduce ? 'auto' : 'smooth' });
}
addEventListener('scroll', onScroll, { passive: true });
addEventListener('resize', onScroll);
let flash = null;
let ui = {}; // per-view transient state

// ------------------------------------------------------------------ shell
// tonight's real moon, drawn at its phase: it is the menu button
function moonSvg(f, r = 11) {
	const c = r + 2, cos = Math.cos(2 * Math.PI * f), rx = Math.abs(cos) * r;
	const wax = f < 0.5, crescent = cos > 0;
	const outer = wax ? 1 : 0, inner = wax ? (crescent ? 0 : 1) : crescent ? 1 : 0;
	const lit = `M${c} ${c - r}A${r} ${r} 0 0 ${outer} ${c} ${c + r}A${rx.toFixed(2)} ${r} 0 0 ${inner} ${c} ${c - r}Z`;
	return `<svg class="moon-svg" viewBox="0 0 ${c * 2} ${c * 2}" width="${c * 2}" height="${c * 2}" aria-hidden="true"><circle cx="${c}" cy="${c}" r="${r}" class="moon-dark"/><path d="${lit}" class="moon-lit"/><circle cx="${c}" cy="${c}" r="${r + 1.5}" class="moon-ring"/></svg>`;
}
const MENU = [
	['Before you go', [
		['#/', 'The road', 'home', 'Addis to Langano, as you scroll'],
		['#/tickets', 'Tickets', 'tickets', 'One chapter, or the Eclipse family'],
		['#/manual', 'Field manual', 'manual', 'What to pack and how the camp works'],
		['#/record', 'The record', 'record', 'Every chapter since the first'],
		['#/merch', 'Merch', 'merch', 'Shirts, caps and things for the tent'],
		['./visualiser/', 'Visualiser', 'visualiser', 'Turns the music in the room into light']
	]],
	['Your trip', [
		['#/bookings', 'My booking', 'bookings', 'Change or cancel your room or tent'],
		['#/shuttle', 'Bus seat', 'shuttle', 'Save a seat from Atmosphere, Bole'],
		['#/bus', 'Where is the bus?', 'bus', '']
	]]
];
function nav(active) {
	const m = C.moonPhase();
	const t = S.get().trip;
	const light = document.documentElement.dataset.theme === 'light';
	return `<header class="nav">
		<a class="pill logo" href="#/" aria-label="Eclipse, home"><i class="mark" aria-hidden="true"></i>ECLIPSE</a>
		<div class="nav-right">
			<button class="pill sound-toggle" data-action="sound" aria-pressed="${soundOn}" aria-label="Sound"><span class="eq" aria-hidden="true"><i></i><i></i><i></i><i></i></span><span class="sound-label">${soundOn ? 'Mute' : 'Sound'}</span></button>
			<a class="tix" href="#/tickets" ${active === 'tickets' ? 'aria-current="page"' : ''}><b>Tickets</b><small>30 Dec</small></a>
			<button class="pill moon-btn" data-action="menu" aria-expanded="false" aria-controls="menu">${moonSvg(m.f)}<span>Menu</span></button>
		</div>
	</header>
	<div class="menu" id="menu" role="dialog" aria-modal="true" aria-label="Menu" inert aria-hidden="true">
		<div class="menu-in">
			${MENU.map(([g, items]) => `<section><h2>${g}</h2><ul>${items
				.map(([h, l, k, d], i) => `<li style="--i:${i}"><a href="${h}" ${active === k ? 'aria-current="page"' : ''}><span class="ml">${l}</span><span class="md">${k === 'bus' ? statusChip() : d}</span></a></li>`)
				.join('')}</ul></section>`).join('')}
			<div class="menu-foot">
				<p>${moonSvg(m.f, 7)} Moon tonight: ${m.lit}% ${m.name.toLowerCase()}</p>
				<button class="btn small ghost" data-action="theme">${light ? 'Night' : 'Day'}</button>
				<button class="btn small ghost" data-action="menu">Close</button>
			</div>
		</div>
	</div>`;
}
let pauseTimer = 0;
function setMenu(open) {
	const menu = document.getElementById('menu');
	if (!menu) return;
	menu.classList.toggle('open', open);
	clearTimeout(pauseTimer);
	if (open) pauseTimer = setTimeout(() => world?.setPaused(true), 850);
	else world?.setPaused(false);
	menu.inert = !open;
	menu.setAttribute('aria-hidden', String(!open));
	document.body.classList.toggle('menu-open', open);
	document.querySelectorAll('.moon-btn').forEach((b) => b.setAttribute('aria-expanded', String(open)));
	if (open) menu.querySelector('a')?.focus();
	else document.querySelector('.moon-btn')?.focus({ preventScroll: true });
}
addEventListener('keydown', (e) => {
	if (e.key !== 'Escape') return;
	if (document.body.classList.contains('menu-open')) setMenu(false);
	else if (document.body.dataset.view !== 'home' && !e.target.closest?.('input, select, textarea')) location.hash = '#/';
});
function footer() {
	const m = C.moonPhase();
	return `<footer class="foot">
		<dl class="foot-facts">
			<div><dt>Run by</dt><dd>Venture Addis, Addis Ababa</dd></div>
			<div><dt>Elsewhere</dt><dd><a href="https://www.instagram.com/eclipsetravelmusicfest/" target="_blank" rel="noopener">@eclipsetravelmusicfest</a></dd></div>
			<div><dt>Next contact</dt><dd>07.60°N 38.72°E</dd></div>
			<div><dt>Moon tonight</dt><dd>${m.lit}% ${m.name.toLowerCase()}</dd></div>
		</dl>
		<p>Prototype with mock data. Everything you do is saved in this browser.</p>
		<p><a href="#/desk">Crew desk</a> <button class="linkish" data-action="reset">Reset demo data</button></p>
	</footer>`;
}
function alertForm(title, line) {
	return `<form class="alert-form" data-form="alert" novalidate>
		<h2>${title}</h2>
		<p class="muted">${line}</p>
		<div class="inline"><label class="sr" for="alert-email">Email address</label><input id="alert-email" name="email" type="email" autocomplete="email" placeholder="you@address" value="${esc(ui.alertEmail ?? '')}" /><button class="btn small">Notify me</button></div>
		${ui.alertMsg ? `<p class="${ui.alertOk ? 'ok' : 'error'}" role="status">${esc(ui.alertMsg)}</p>` : ''}
	</form>`;
}
const passPrice = (p, plan) => `${S.birr(p.price)}${plan === 'family' ? '<em>/mo</em>' : ''}`;
const flashHtml = () => (flash ? `<p class="flash" role="status">${esc(flash)}</p>` : '');
function statusChip() {
	const t = S.get().trip;
	return `<span class="chip status-${t.status}"><i></i>${esc(S.STATUS[t.status][0])}</span>`;
}

// ------------------------------------------------------------------ mini map
// the real road, Atmosphere in Bole to the camp at Langano, projected flat (lng, lat)
const ROUTE = [[38.784, 8.989], [38.98, 8.75], [39.12, 8.59], [38.82, 8.15], [38.72, 7.93], [38.7, 7.84], [38.72, 7.6]];
const ROUTE_STOP_AT = [[0, 0], [2, 0.28], [4, 0.74], [6, 1]]; // [route point, scroll progress]
const geo = ([lng, lat]) => [(lng - 38.5) * 100, (9.06 - lat) * 100];
const RP = ROUTE.map(geo);
const RLEN = RP.map((_, i) => (i ? Math.hypot(RP[i][0] - RP[i - 1][0], RP[i][1] - RP[i - 1][1]) : 0)).map(((sum) => (v) => (sum += v))(0));
function miniMap() {
	const lake = (lng, lat, rx, ry) => { const [x, y] = geo([lng, lat]); return `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="${rx}" ry="${ry}"/><ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="${rx * 0.55}" ry="${ry * 0.55}"/>`; };
	const pts = RP.map((p) => p.map((v) => v.toFixed(1)).join(',')).join(' ');
	const dot = (i, label, anchor = 'start', dx = 5) => `<circle class="mm-stop" cx="${RP[i][0].toFixed(1)}" cy="${RP[i][1].toFixed(1)}" r="1.8"/><text x="${(RP[i][0] + dx).toFixed(1)}" y="${(RP[i][1] + 2).toFixed(1)}" text-anchor="${anchor}">${label}</text>`;
	return `<figure class="minimap" aria-label="Route from Addis Ababa to Lake Langano">
		<svg viewBox="-4 -6 86 160" width="86" height="160" role="img" aria-hidden="true">
			<g class="mm-lakes">${lake(38.83, 7.98, 6, 10)}${lake(38.79, 7.6, 7, 6)}${lake(38.6, 7.62, 3.5, 4)}</g>
			<polyline class="mm-road" points="${pts}"/>
			<polyline class="mm-done" points="${pts}" pathLength="1" stroke-dasharray="1" stroke-dashoffset="1"/>
			${dot(0, 'Addis', 'end', -5)}${dot(2, 'Mojo', 'end', -5)}${dot(4, 'Ziway', 'end', -5)}${dot(6, 'Langano', 'end', -5)}
			<circle class="mm-bus" r="3" cx="${RP[0][0]}" cy="${RP[0][1]}"/>
		</svg>
	</figure>`;
}
function moveMiniMap(p, e) {
	const mm = app.querySelector('.minimap');
	if (!mm) return;
	// scroll progress to distance along the road, segment by segment between stops
	let k = 1;
	while (k < ROUTE_STOP_AT.length - 1 && p > ROUTE_STOP_AT[k][1]) k++;
	const [i0, p0] = ROUTE_STOP_AT[k - 1], [i1, p1] = ROUTE_STOP_AT[k];
	const d = RLEN[i0] + (RLEN[i1] - RLEN[i0]) * Math.min(1, Math.max(0, (p - p0) / (p1 - p0)));
	let j = 1;
	while (j < RP.length - 1 && RLEN[j] < d) j++;
	const t = (d - RLEN[j - 1]) / Math.max(1e-6, RLEN[j] - RLEN[j - 1]);
	const bus = mm.querySelector('.mm-bus');
	bus.setAttribute('cx', (RP[j - 1][0] + (RP[j][0] - RP[j - 1][0]) * t).toFixed(2));
	bus.setAttribute('cy', (RP[j - 1][1] + (RP[j][1] - RP[j - 1][1]) * t).toFixed(2));
	mm.querySelector('.mm-done').setAttribute('stroke-dashoffset', (1 - d / RLEN[RLEN.length - 1]).toFixed(4));
	mm.classList.toggle('gone', e > 0.05);
}

// ------------------------------------------------------------------ views
const views = {
	home() {
		const t = S.get().trip;
		const s = S.get();
		const copy = {
			addis: ['8:00 AM, Atmosphere', `Everyone meets at ${esc(S.PICKUP.name)} in Bole and leaves together on one bus. ${S.seatsLeft()} of ${t.seats} seats left.`, '<a class="btn" href="#/shuttle">Save my seat</a>'],
			mojo: ['Down into the Rift', 'The city thins out and the road drops toward the Rift. Flat land, acacias, windows down.', ''],
			ziway: ['Lunch in Ziway', `We stop by the lake for about ${S.LUNCH.minutes} minutes. Eat, stretch, find the bathroom.`, `<a class="btn ghost" href="#/bus">Where's the bus now?</a>`],
			langano: ['Langano', 'The camp sits right on the lake. Tents under the acacias, rooms by the shore, and the rave down by the water. There is a cliff a short walk away for side quests.', '<a class="btn" href="#/bookings">Manage my booking</a>']
		};
		return {
			key: 'home',
			html: `${nav('home')}
			<section class="journey">
				<header class="hero-copy">
					<h1 class="mega">Eclipse</h1>
					<p class="coords">Lake Langano<br />30 Dec 2026 to 2 Jan 2027</p>
					<p class="hero-line">Techno and Afro tech on the edge of the Rift. Scroll to take the bus down.</p>
				</header>
				${S.STOPS.map((st, i) => `<article class="chap" style="top:calc(${(i / (S.STOPS.length - 1)).toFixed(4)} * (var(--drive) - 65svh) + 95svh)">
					<p class="chap-at">${esc(st.name)}</p>
					<h2>${copy[st.id][0]}</h2>
					<p>${copy[st.id][1]}</p>
					${copy[st.id][2]}
				</article>`).join('')}
				<div class="end-space" aria-hidden="true"></div>
				${miniMap()}
				<button class="next-cue" data-action="advance">Beds by the lake<span aria-hidden="true"></span></button>
			</section>
			<section class="after">
				<h2 class="title">Beds by the lake</h2>
				<ul class="stays">${s.options.map((o) => `<li><b>${esc(o.name)}</b><span>${esc(o.tagline)}</span><em>${S.birr(o.price)} a night, sleeps ${o.capacity}</em></li>`).join('')}</ul>
				<div class="row"><a class="btn" href="#/bookings">Manage my booking</a><a class="btn ghost" href="#/shuttle">Save a bus seat</a><a class="btn ghost" href="#/bus">Follow the bus live</a></div>
				<p class="muted">Three nights, ${esc(S.fmtDay(S.EDITION.start))} to ${esc(S.fmtDay(S.EDITION.end))}. The bus status right now: ${statusChip()}</p>
			</section>
			<section class="band-section record-teaser">
				<div class="split">
					<h2 class="title">Chapter XVII</h2>
					<p>Sixteen editions came before this one. Only XV at Lake Babugaya and XVI here at Langano left anything behind. The rest are held open, not dropped.</p>
				</div>
				<ol class="mini-ledger">${C.CHAPTERS.slice(-3).map((c) => `<li class="${c.current ? 'now' : ''}"><b>${c.n}</b><span>${esc(c.place)}</span><em>${esc(c.dates)}</em></li>`).join('')}</ol>
				<div class="row"><a class="btn ghost" href="#/record">Open the record</a><a class="btn ghost" href="#/manual">Read the field manual</a></div>
			</section>
			<section class="band-section">
				<div class="split">
					<h2 class="title">Put the eclipse on a wall</h2>
					<p>The visualiser listens to the music through your microphone and draws the lake, the Rift and the eclipse in time with it. Run the controls on your laptop and the picture on a projector.</p>
				</div>
				<div class="row"><a class="btn" href="./visualiser/" target="_blank">Open visualiser</a></div>
			</section>
			<section class="band-section">
				<div class="split">
					<h2 class="title">Who carries it</h2>
					<p>A lake has no power and no water. All of it arrives on a truck. <span class="muted">Names are placeholders.</span></p>
				</div>
				<div class="marquee" aria-label="Partners"><ul>${[...C.PARTNERS, ...C.PARTNERS].map(([n, k, since], i) => `<li ${i >= C.PARTNERS.length ? 'aria-hidden="true"' : ''}><svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="17"/><circle cx="20" cy="20" r="11"/><circle cx="${14 + (i % 4) * 4}" cy="20" r="6" class="f"/></svg><b>${esc(n)}</b><span>${esc(k)}, since ${since}</span></li>`).join('')}</ul></div>
			</section>
			<section class="band-section">${alertForm('Hear about XVIII first', 'Editions are announced about three weeks out. Leave an address and you get one message, the hour the next date is fixed.')}</section>
			${footer()}`,
			mount(root) {
				journeyEl = root.querySelector('.journey');
			}
		};
	},

	tickets() {
		const plan = ui.plan ?? 'once';
		const list = C.PASSES[plan];
		const mine = S.holds();
		return {
			key: 'tickets',
			focus: () => 1,
			html: `${nav('tickets')}
			<main class="page narrow">
				<h1 class="title">Passes for chapter XVII</h1>
				<p class="lede">Lake Langano, ${esc(S.fmtDay(S.EDITION.start))} to ${esc(S.fmtDay(S.EDITION.end))}. Holding now fixes your place and your price. If XVII doesn't run, you get it all back.</p>
				${flashHtml()}
				<div class="seg big" role="tablist" aria-label="How you want to come">
					<button role="tab" data-action="plan" data-plan="once" aria-selected="${plan === 'once'}">One chapter<small>Pay once, for XVII</small></button>
					<button role="tab" data-action="plan" data-plan="family" aria-selected="${plan === 'family'}">Eclipse family<small>Monthly, every chapter</small></button>
				</div>
				<ul class="passes">${list.map((p) => {
					const open = ui.pass === p.id;
					return `<li class="${open ? 'open' : ''}">
						<button class="pass-row" data-action="pick-pass" data-pass="${p.id}" aria-expanded="${open}">
							<span><b>${esc(p.name)}</b>${p.popular ? ' <i class="badge">Most taken</i>' : ''}<small>${esc(p.line)}</small></span>
							<strong>${passPrice(p, plan)}</strong>
						</button>
						${open ? `<form class="pass-form" data-form="hold" data-pass="${p.id}" novalidate>
							<ul class="ticks">${p.includes.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
							<div class="grid3">
								<label class="field">How many<select name="qty">${[1, 2, 3, 4, 5, 6].map((n) => `<option ${Number(ui.qty ?? 1) === n ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
								<label class="field">Name<input name="name" autocomplete="name" value="${esc(ui.name ?? '')}" /></label>
								<label class="field">Email<input name="email" type="email" autocomplete="email" value="${esc(ui.email ?? '')}" /></label>
							</div>
							${ui.error ? `<p class="error" role="alert">${esc(ui.error)}</p>` : ''}
							<button class="btn">Hold my place</button>
							<p class="muted small">Prototype: no payment is taken. ${plan === 'family' ? 'Charged monthly, cancel any time.' : ''}</p>
						</form>` : ''}
					</li>`;
				}).join('')}</ul>
				${mine.length ? `<section class="saved"><h2>My held places</h2><ul class="holds">${mine.map((h) => `<li class="${h.status}"><b>${h.code}</b><span>${h.qty} × ${esc(h.passName)}${h.plan === 'family' ? ' (monthly)' : ''}, ${S.birr(h.price * h.qty)}${h.plan === 'family' ? ' a month' : ''}</span>${h.status === 'held' ? `<button class="linkish" data-action="release" data-code="${h.code}">Release</button>` : '<em>Released</em>'}</li>`).join('')}</ul></section>` : ''}
				<p class="muted">Sleeping in a room or a bell tent instead? Those are booked separately: <a href="#/bookings">manage a room or tent booking</a>.</p>
				${alertForm('Rather just be told the next date?', 'Leave an address. You get one message, the hour the date is fixed, and nothing else.')}
			</main>${footer()}`
		};
	},

	record() {
		const observed = C.CHAPTERS.filter((c) => c.observed).length;
		const blank = C.CHAPTERS.filter((c) => !c.observed && !c.current).length;
		const days = Math.max(0, Math.round((Date.now() - Date.UTC(2026, 6, 5)) / 86400000));
		const open = ui.openN ?? 'XVII';
		return {
			key: 'record',
			focus: () => 0.62,
			html: `${nav('record')}
			<main class="page narrow">
				<h1 class="title">Every chapter, and the fourteen we can't prove.</h1>
				<p class="lede">Numbering implies a record. There isn't one. Only XV and XVI left anything behind. The rest are held open rather than dropped.</p>
				<p class="stats"><span><b>${observed}</b> on record</span><span><b>${blank}</b> with nothing</span><span>last contact <b>${days}</b> days ago</span></p>
				<ol class="ledger">${C.CHAPTERS.slice().reverse().map((c) => {
					const mem = S.memories(c.n);
					return `<li class="${c.observed ? 'obs' : c.current ? 'now' : 'blank'}"><details ${open === c.n ? 'open' : ''} data-n="${c.n}">
						<summary><span class="num">${c.n}</span><span class="where">${c.place ? esc(c.place) : 'Unobserved'}</span><span class="when">${c.current ? 'Next' : c.dates ? esc(c.dates) : ''}</span></summary>
						<div class="ledger-body">
							${c.text ? `<p>${esc(c.text)}</p>` : '<p>No date, no location. It exists in whoever was standing there.</p>'}
							${c.place ? `<dl><div><dt>Venue</dt><dd>${esc(c.place)}</dd></div><div><dt>Water</dt><dd>${esc(c.water)}</dd></div><div><dt>Position</dt><dd>${esc(c.pos)}</dd></div><div><dt>Dates</dt><dd>${esc(c.dates)}${c.note ? ` <small class="muted">(${esc(c.note)})</small>` : ''}</dd></div>${c.billed ? `<div><dt>Among those billed</dt><dd>${esc(c.billed)}</dd></div>` : ''}</dl>` : ''}
							${c.current ? '<div class="row"><a class="btn small" href="#/tickets">Get a pass</a><a class="btn small ghost" href="#/">Take the bus down</a></div>' : ''}
							${mem.length ? `<ul class="memories">${mem.map((m) => `<li>${esc(m.text)}<time>${S.fmtTime(m.at)}</time></li>`).join('')}</ul>` : ''}
							${c.current ? '' : `<form class="inline" data-form="memory" data-n="${c.n}" novalidate><label class="sr" for="mem-${c.n}">What do you remember about chapter ${c.n}?</label><input id="mem-${c.n}" name="text" maxlength="280" placeholder="What do you remember about ${c.n}?" /><button class="btn small ghost">Add</button></form>${ui.memError && ui.openN === c.n ? `<p class="error" role="alert">${esc(ui.memError)}</p>` : ''}`}
						</div>
					</details></li>`;
				}).join('')}</ol>
				<p class="muted small">Memories are saved in this browser for now.</p>
			</main>${footer()}`
		};
	},

	manual() {
		const total = C.LEGS.reduce((n, l) => n + l[2], 0);
		return {
			key: 'manual',
			focus: () => 0.4,
			html: `${nav('manual')}
			<main class="page narrow manual">
				<h1 class="title">Three nights on a lake, and what it takes.</h1>
				<p class="lede">The festival brings sound, water, power and a licence. You bring the ability to sleep outdoors.</p>
				<section><h2>The road out</h2><p class="muted">Addis to Langano, about ${total} km. Roughly four hours with lunch.</p>
					<ol class="legs">${C.LEGS.map(([a, b, km, t, note]) => `<li><b>${a} to ${b}</b><span>${km} km, ${t}</span><p>${note}</p></li>`).join('')}</ol>
					<p class="muted">The bus does all of this for you. <a href="#/shuttle">Save a seat</a>.</p></section>
				<section><h2>The ground itself</h2><p class="muted">Camp plan. Indicative only, it moves every edition.</p>
					${campPlan()}
					<dl class="key">${C.CAMP_KEY.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl></section>
				<section><h2>What to bring</h2><ul class="bring">${C.BRING.map(([k, v]) => `<li><b>${k}</b><span>${v}</span></li>`).join('')}</ul></section>
				<section><h2>How a night runs</h2><p class="muted">Times are approximate.</p><ol class="night">${C.NIGHT.map(([t, k, v]) => `<li><time>${t}</time><b>${k}</b><span>${v}</span></li>`).join('')}</ol></section>
				<section class="rules"><h2>Two rules, both enforced</h2>
					<div><h3>Take it out with you.</h3><p>The lakes are shared with people who live there year round. A festival that leaves a mess is not invited back.</p></div>
					<div><h3>Ask before you film anyone.</h3><p>A camp is not a stage. If someone says no, that is the end of it.</p></div></section>
			</main>${footer()}`
		};
	},

	merch() {
		const f = ui.filter ?? 'All';
		const kinds = ['All', 'Apparel', 'Accessories', 'Print'];
		const items = C.MERCH.filter((m) => f === 'All' || m.kind === f);
		const bag = S.bag();
		const total = bag.reduce((n, l) => n + l.price * l.qty, 0);
		const orders = S.orders();
		return {
			key: 'merch',
			focus: () => 1,
			html: `${nav('merch')}
			<main class="page">
				<h1 class="title">Everything here goes in a bag and comes back dusty.</h1>
				<p class="lede">Made once per edition and never reprinted. When a size is gone it stays gone. Reserve now, pick up at the merch tent by the gate.</p>
				${flashHtml()}
				<div class="seg" role="tablist" aria-label="Filter by kind">${kinds.map((k) => `<button role="tab" data-action="filter" data-kind="${k}" aria-selected="${f === k}">${k} <small>${k === 'All' ? C.MERCH.length : C.MERCH.filter((m) => m.kind === k).length}</small></button>`).join('')}</div>
				<ul class="shop">${items.map((m, i) => `<li>
					<div class="art" aria-hidden="true">${merchArt(m, i)}${m.edition ? `<span>Ed. ${m.edition}</span>` : ''}</div>
					<b>${esc(m.name)}</b><span class="muted">${m.kind}</span><strong>${S.birr(m.price)}</strong>
					<div class="row">${m.sizes ? `<label class="sr" for="size-${m.id}">Size</label><select id="size-${m.id}" data-size="${m.id}"><option value="">Size</option>${m.sizes.map((z) => `<option ${ui.sizes?.[m.id] === z ? 'selected' : ''}>${z}</option>`).join('')}</select>` : ''}<button class="btn small" data-action="add" data-id="${m.id}">Add to bag</button></div>
					${ui.addError === m.id ? '<p class="error small" role="alert">Pick a size first.</p>' : ''}
				</li>`).join('')}</ul>
				<section class="bag panel"><h2>Your bag</h2>
					${bag.length ? `<ul>${bag.map((l, i) => `<li><span>${esc(l.name)}${l.size ? ` (${l.size})` : ''}</span><div class="stepper"><button data-action="qty" data-i="${i}" data-d="-1" aria-label="One fewer">−</button><output>${l.qty}</output><button data-action="qty" data-i="${i}" data-d="1" aria-label="One more">+</button></div><b>${S.birr(l.price * l.qty)}</b></li>`).join('')}</ul>
					<p class="summary">Total <b>${S.birr(total)}</b>. Pay at pickup.</p>
					<form data-form="order" class="grid3" novalidate>
						<label class="field">Name<input name="name" autocomplete="name" value="${esc(ui.name ?? '')}" /></label>
						<label class="field">Email<input name="email" type="email" autocomplete="email" value="${esc(ui.email ?? '')}" /></label>
						<div class="field"><span>&nbsp;</span><button class="btn">Reserve for pickup</button></div>
					</form>
					${ui.error ? `<p class="error" role="alert">${esc(ui.error)}</p>` : ''}` : '<p class="muted">Nothing in it yet. Add something above.</p>'}
				</section>
				${orders.length ? `<section class="saved"><h2>My reservations</h2><ul class="holds">${orders.map((o) => `<li><b>${o.code}</b><span>${o.lines.reduce((n, l) => n + l.qty, 0)} items, ${S.birr(o.total)}. ${esc(o.pickup)}.</span></li>`).join('')}</ul></section>` : ''}
			</main>${footer()}`
		};
	},

	bookings() {
		const s = S.get();
		const saved = s.unlocked.map(S.findBooking).filter(Boolean);
		return {
			key: 'bookings',
			focus: () => 1,
			html: `${nav('bookings')}
						<main class="page two">
				<div>
					<h1 class="title">Got a bed by the lake?</h1>
					<p class="lede">Look up your room or tent to see your dates, switch things around or cancel.</p>
					<p class="hint">Just your email. On the live site we'd email you a link to your booking; in this demo it opens straight away. Try <code>selam@example.com</code> or <code>dawit@example.com</code>.</p>
				</div>
				<form class="card tag" data-form="lookup" novalidate>
					<h2>Find my booking</h2>
					<label class="field">Email you booked with<input name="email" type="email" autocomplete="email" value="${esc(ui.email ?? '')}" required /></label>
					${ui.error ? `<p class="error" role="alert">${esc(ui.error)}</p>` : ''}
					<button class="btn">Find my booking</button>
				</form>
				${
					saved.length
						? `<section class="saved"><h2>Your bookings</h2><ul>${saved
								.map((b) => `<li><a href="#/booking/${b.ref}"><b>${b.ref}</b> ${esc(S.option(b.optionId).name)}${b.status === 'cancelled' ? ' <span class="chip small">Cancelled</span>' : ''}</a></li>`)
								.join('')}</ul><button class="linkish" data-action="forget">Forget these on this device</button></section>`
						: ''
				}
			</main>${footer()}`
		};
	},

	booking(ref) {
		const b = S.findBooking(ref);
		if (!b || !S.isUnlocked(b.ref)) {
			location.hash = '#/bookings';
			return null;
		}
		const o = S.option(b.optionId);
		const a = S.attendee(b.attendeeId);
		const cancelled = b.status === 'cancelled';
		const nights = S.nightsBetween(b.checkIn, b.checkOut).length;
		const refund = S.refundFor(b);
		return {
			key: `booking-${b.ref}`,
			focus: () => 1,
			html: `${nav('bookings')}
						<main class="page narrow">
				<p><a class="back" href="#/bookings">All my bookings</a></p>
				<h1 class="title">${cancelled ? `This one's cancelled, ${esc(a.name.split(' ')[0])}.` : `See you by the lake, ${esc(a.name.split(' ')[0])}.`}</h1>
				${flashHtml()}
				<article class="ticket ${cancelled ? 'cancelled' : ''}">
					<div class="tix"><span class="kind">${o.kind === 'room' ? 'Room' : 'Tent'}</span><span class="ref">${b.ref}</span></div>
					<div class="body">
						<h2>${esc(o.name)}</h2>
						<p class="muted">${esc(o.tagline)}</p>
						<dl>
							<div><dt>Check in</dt><dd>${S.fmtDay(b.checkIn)}</dd></div>
							<div><dt>Check out</dt><dd>${S.fmtDay(b.checkOut)}</dd></div>
							<div><dt>Stay</dt><dd>${S.plural(nights, 'night')}, ${S.plural(b.guests, 'guest')}</dd></div>
							<div><dt>${cancelled ? 'Refund' : 'Paid'}</dt><dd>${S.birr(cancelled ? b.refundAmount : b.amountPaid)}</dd></div>
						</dl>
						${!cancelled && b.total !== b.amountPaid ? `<p class="balance">${b.total > b.amountPaid ? `${S.birr(b.total - b.amountPaid)} left to pay at check-in.` : `${S.birr(b.amountPaid - b.total)} on its way back to you.`}</p>` : ''}
					</div>
					${cancelled ? '<span class="stamp">Cancelled</span>' : ''}
				</article>
				${
					cancelled
						? ''
						: `<div class="row actions">
							<button class="btn" data-action="panel" data-panel="change" ${S.canChange(b) ? '' : 'disabled'} aria-expanded="${ui.panel === 'change'}">Change booking</button>
							<button class="btn ghost" data-action="panel" data-panel="cancel" aria-expanded="${ui.panel === 'cancel'}">Cancel booking</button>
						</div>
						${S.canChange(b) ? '' : `<p class="muted">Changes closed ${S.plural(S.POLICY.changeCutoffDays, 'day')} before check-in.</p>`}`
				}
				${ui.panel === 'change' ? changePanel(b) : ''}
				${
					ui.panel === 'cancel'
						? `<section class="panel">
							<h2>Cancel this booking?</h2>
							<p>${refund.amount > 0 ? `Cancel now and you get <strong>${S.birr(refund.amount)}</strong> back (${refund.percent}% of your stay${b.amountPaid > b.total ? ', plus what you overpaid' : ''}).` : "It's too close to check-in for a refund, so you won't get any money back."}</p>
							<p class="muted">Your spot goes back to the pool straight away. This can't be undone.</p>
							<div class="row"><button class="btn danger" data-action="cancel-booking">Cancel booking</button><button class="btn ghost" data-action="panel" data-panel="">Keep my booking</button></div>
						</section>`
						: ''
				}
				<section class="history">
					<h2>What's happened</h2>
					<ol>${[...b.history].reverse().map((h) => `<li><b>${esc(h.action)}</b>${h.detail ? ` <span>${esc(h.detail)}</span>` : ''}<time>${S.fmtTime(h.at)}</time></li>`).join('')}</ol>
					<details><summary>Change and refund rules</summary><ul>
						<li>Change your room, tent, dates or guests until ${S.plural(S.POLICY.changeCutoffDays, 'day')} before check-in.</li>
						${S.POLICY.refundTiers.map((t) => `<li>${t.minDaysBefore > 0 ? `Cancel ${S.plural(t.minDaysBefore, 'day')} or more before check-in: ${t.percent}% back.` : `Later than that: ${t.percent}% back.`}</li>`).join('')}
					</ul></details>
				</section>
			</main>${footer()}`
		};
	},

	shuttle() {
		const s = S.get();
		const t = s.trip;
		const left = S.seatsLeft();
		const mine = s.myPasses.map(S.findSeat).filter(Boolean);
		const pct = Math.round(((t.seats - left) / t.seats) * 100);
		const open = S.signupsOpen();
		return {
			key: 'shuttle',
			focus: () => 0,
			html: `${nav('shuttle')}
						<main class="page two">
				<div>
					<h1 class="title">One bus. Everyone. 8 AM.</h1>
					<section class="board">
						<p class="board-time">${new Date(t.departsAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Addis_Ababa' })}</p>
						<p class="board-day">${S.fmtTime(t.departsAt).split(',')[0]}</p>
						<dl>
							<div><dt>From</dt><dd>${esc(S.PICKUP.name)}</dd></div>
							<div><dt>To</dt><dd>Lake Langano</dd></div>
							<div><dt>Lunch</dt><dd>${esc(S.LUNCH.place)}</dd></div>
							<div><dt>Status</dt><dd>${statusChip()}</dd></div>
						</dl>
						<p class="muted">${esc(S.PICKUP.details)} <a href="https://www.google.com/maps/search/?api=1&query=${S.PICKUP.lat},${S.PICKUP.lng}" target="_blank" rel="noopener">Open in maps</a></p>
						<div class="meter" role="img" aria-label="${t.seats - left} of ${t.seats} seats taken"><i style="width:${pct}%"></i></div>
						<p><b>${S.plural(left, 'seat')} left</b> of ${t.seats}</p>
					</section>
				</div>
				<div>
					${flashHtml()}
					${
						open
							? `<form class="card tag" data-form="signup" novalidate>
								<h2>Save my seat</h2>
								<label class="field">Name<input name="name" autocomplete="name" value="${esc(ui.name ?? '')}" required /></label>
								<label class="field">Email<input name="email" type="email" autocomplete="email" value="${esc(ui.email ?? '')}" required /></label>
								<label class="field">Phone<input name="phone" type="tel" autocomplete="tel" placeholder="+251" value="${esc(ui.phone ?? '')}" /></label>
								<label class="field">Seats<select name="seats">${[1, 2, 3, 4, 5, 6].map((n) => `<option ${Number(ui.seats ?? 1) === n ? 'selected' : ''} ${n > left ? 'disabled' : ''}>${n}</option>`).join('')}</select></label>
								${ui.error ? `<p class="error" role="alert">${esc(ui.error)}</p>` : ''}
								<button class="btn" ${left < 1 ? 'disabled' : ''}>${left < 1 ? 'Bus is full' : 'Save my seat'}</button>
							</form>`
							: `<div class="card tag"><h2>Sign-ups are closed</h2><p>The bus has left Addis. <a href="#/bus">Follow it live</a>.</p></div>`
					}
					${mine.length ? `<section class="saved"><h2>My seat passes</h2><ul>${mine.map((p) => `<li><a href="#/pass/${p.code}"><b>${p.code}</b> ${S.plural(p.seats, 'seat')}${p.status === 'cancelled' ? ' <span class="chip small">Cancelled</span>' : ''}</a></li>`).join('')}</ul></section>` : ''}
				</div>
			</main>${footer()}`
		};
	},

	pass(code) {
		const p = S.findSeat(code);
		if (!p) {
			location.hash = '#/shuttle';
			return null;
		}
		const a = S.attendee(p.attendeeId);
		const t = S.get().trip;
		const cancelled = p.status === 'cancelled';
		return {
			key: `pass-${p.code}`,
			focus: () => 0,
			html: `${nav('shuttle')}
						<main class="page narrow">
				<p><a class="back" href="#/shuttle">Bus seats</a></p>
				<h1 class="title">${cancelled ? 'Seat released.' : `You're on the bus, ${esc(a.name.split(' ')[0])}.`}</h1>
				${flashHtml()}
				<article class="pass ${cancelled ? 'cancelled' : ''}">
					<div class="pass-code"><span>Show this to the crew</span><b>${p.code}</b></div>
					<div class="pass-op" aria-hidden="true"></div>
					<dl>
						<div><dt>Leaves</dt><dd>${S.fmtTime(t.departsAt)}</dd></div>
						<div><dt>From</dt><dd>${esc(S.PICKUP.name)}, Bole</dd></div>
						<div><dt>Seats</dt><dd>${p.seats}</dd></div>
						<div><dt>Name</dt><dd>${esc(a.name)}</dd></div>
					</dl>
					${cancelled ? '<span class="stamp">Released</span>' : ''}
				</article>
				${
					cancelled || !S.signupsOpen()
						? ''
						: ui.panel === 'cancel'
							? `<section class="panel"><h2>Give up your seats?</h2><p>They go back to the pool straight away.</p><div class="row"><button class="btn danger" data-action="cancel-seat" data-code="${p.code}">Release my seats</button><button class="btn ghost" data-action="panel" data-panel="">Keep them</button></div></section>`
							: `<div class="row actions"><a class="btn" href="#/bus">Follow the bus</a><button class="btn ghost" data-action="panel" data-panel="cancel">Release my seats</button></div>`
				}
			</main>${footer()}`
		};
	},

	bus() {
		const t = S.get().trip;
		return {
			key: 'bus',
			focus: () => S.get().trip.progress,
			html: `${nav('bus')}
			<main class="page narrow">
				<h1 class="title">Where's the bus?</h1>
				<div class="sticker status-${t.status}">
					<span class="chip status-${t.status}"><i></i>${esc(S.STATUS[t.status][0])}</span>
					<p>${esc(S.statusLine())}</p>
					<small class="muted">Updated ${S.fmtTime(t.updatedAt)}</small>
				</div>
				<ol class="stops">${S.STOPS.map((s) => `<li class="${t.progress >= s.at ? 'passed' : ''}"><i></i><b>${s.name}</b>${s.tag ? ` <em>${s.tag}</em>` : ''}</li>`).join('')}</ol>
				<p class="muted">Leaves ${esc(S.PICKUP.name)} ${S.fmtTime(t.departsAt)}. Lunch at ${esc(S.LUNCH.place)} for about ${S.LUNCH.minutes} minutes. Crew post updates from the <a href="#/desk">crew desk</a>.</p>
			</main>${footer()}`
		};
	},

	desk() {
		const t = S.get().trip;
		const riders = S.get().seats.filter((s) => s.status === 'confirmed' && !s.demo);
		return {
			key: 'desk',
			focus: () => S.get().trip.progress,
			html: `${nav('')}
						<main class="page narrow">
				<h1 class="title">Crew desk</h1>
				<p class="lede">One tap tells every rider where the bus is. Now: ${statusChip()}</p>
				<div class="desk">${S.DESK_BUTTONS.map(([label, status, prog], i) => `<button class="btn ${t.status === status && (prog === null || t.progress === prog) ? '' : 'ghost'}" data-action="status" data-i="${i}">${label}</button>`).join('')}</div>
				<form class="card" data-form="note">
					<label class="field">Note for riders (replaces the default line)<input name="note" value="${esc(t.note)}" placeholder="${esc(S.STATUS[t.status][1])}" /></label>
					<div class="row"><button class="btn small">Post note</button>${t.note ? '<button type="button" class="btn small ghost" data-action="clear-note">Clear note</button>' : ''}</div>
				</form>
				<section class="history"><h2>Riders (${S.seatsTaken()} seats)</h2>
					<ol>${riders.length ? riders.map((r) => { const a = S.attendee(r.attendeeId); return `<li><b>${r.code}</b> <span>${esc(a.name)}, ${S.plural(r.seats, 'seat')}${a.phone ? `, ${esc(a.phone)}` : ''}</span></li>`; }).join('') : '<li>No sign-ups from this browser yet. Demo riders fill the rest.</li>'}</ol>
				</section>
			</main>${footer()}`
		};
	}
};

function campPlan() {
	// contour-line camp plan, drawn to match the 3D world
	const rings = Array.from({ length: 9 }, (_, i) => `<ellipse cx="${520 + i * 6}" cy="${-40 + i * 4}" rx="${260 + i * 34}" ry="${150 + i * 22}" />`).join('');
	const z = (x, y, label, cls = '') => `<g class="pt ${cls}"><circle cx="${x}" cy="${y}" r="5"/><text x="${x + 10}" y="${y + 4}">${label}</text></g>`;
	return `<figure class="plan"><svg viewBox="0 0 600 360" role="img" aria-label="Camp plan: lake to the north, rig and floor by the shore, three camps, water points, two fire circles, gate and parking to the south">
		<g class="lines">${rings}</g>
		<path class="lake" d="M0 0 H600 V70 C520 96 430 64 330 86 C230 108 120 70 0 96 Z"/>
		<text class="lab" x="24" y="40">Lake Langano</text>
		<rect class="zone core" x="250" y="110" width="110" height="46" rx="6"/><text class="lab" x="262" y="138">Rig and floor</text>
		<rect class="zone" x="40" y="130" width="160" height="70" rx="6"/><text class="lab" x="52" y="170">Camp A, shore</text>
		<rect class="zone" x="400" y="130" width="170" height="80" rx="6"/><text class="lab" x="412" y="174">Camp B, acacia</text>
		<rect class="zone" x="120" y="230" width="200" height="64" rx="6"/><text class="lab" x="132" y="266">Camp C, far field</text>
		${z(220, 118, 'Water')}${z(380, 226, 'Water')}${z(340, 300, 'Water')}
		${z(228, 212, 'Fires', 'fire')}${z(470, 104, 'Fires', 'fire')}
		<rect class="zone core" x="380" y="300" width="190" height="40" rx="6"/><text class="lab" x="392" y="325">Gate, parking, medical</text>
	</svg><figcaption class="muted small">North is up. About 200 m from the shore to the gate.</figcaption></figure>`;
}
function merchArt(m, i) {
	const r = 14 + (i % 3) * 4;
	return `<svg viewBox="0 0 120 120">${Array.from({ length: 7 }, (_, k) => `<circle cx="60" cy="60" r="${r + k * 7}" />`).join('')}<circle class="f" cx="${54 + (i % 4) * 4}" cy="60" r="${r}" /></svg>`;
}

function changePanel(b) {
	const c = ui.change;
	const s = S.get();
	const kindOptions = s.options.filter((o) => o.kind === c.kind);
	const chosen = S.option(c.optionId);
	const nights = c.checkOut > c.checkIn ? S.nightsBetween(c.checkIn, c.checkOut) : [];
	const total = chosen ? chosen.price * nights.length : 0;
	const diff = total - b.amountPaid;
	const unchanged = c.optionId === b.optionId && c.checkIn === b.checkIn && c.checkOut === b.checkOut && c.guests === b.guests;
	let problem = null;
	if (!chosen) problem = 'Pick a room or tent.';
	else if (!nights.length) problem = 'Pick at least one night.';
	else if (c.guests > chosen.capacity) problem = `${chosen.name} sleeps up to ${chosen.capacity}.`;
	else if (S.freeFor(chosen.id, c.checkIn, c.checkOut, b.ref) < 1) problem = `${chosen.name} is full on those nights.`;
	const fn = S.festivalNights();
	return `<section class="panel">
		<h2>Change your stay</h2>
		<div class="seg" role="group" aria-label="Room or tent">
			${['room', 'tent'].map((k) => `<button type="button" data-action="kind" data-kind="${k}" aria-pressed="${c.kind === k}">${k === 'room' ? 'Room' : 'Tent'}</button>`).join('')}
		</div>
		<div class="options">${kindOptions
			.map((o) => {
				const free = S.freeFor(o.id, c.checkIn, c.checkOut, b.ref);
				return `<label class="option ${free < 1 ? 'full' : ''}"><input type="radio" name="opt" value="${o.id}" ${c.optionId === o.id ? 'checked' : ''} ${free < 1 ? 'disabled' : ''} data-action="opt" />
				<span><b>${esc(o.name)}</b><small>Sleeps ${o.capacity}, ${S.birr(o.price)} a night</small></span>
				<em>${free < 1 ? 'Full' : free <= 5 ? `${free} left` : 'Available'}</em></label>`;
			})
			.join('')}</div>
		<div class="grid3">
			<label class="field">Check in<select data-action="checkin">${fn.map((n) => `<option value="${n}" ${n === c.checkIn ? 'selected' : ''}>${S.fmtDay(n)}</option>`).join('')}</select></label>
			<label class="field">Check out<select data-action="checkout">${fn.filter((n) => n >= c.checkIn).map((n) => S.addDays(n, 1)).map((n) => `<option value="${n}" ${n === c.checkOut ? 'selected' : ''}>${S.fmtDay(n)}</option>`).join('')}</select></label>
			<div class="field"><span>Guests</span><div class="stepper"><button type="button" data-action="guests" data-d="-1" ${c.guests <= 1 ? 'disabled' : ''} aria-label="One fewer guest">−</button><output>${c.guests}</output><button type="button" data-action="guests" data-d="1" ${c.guests >= (chosen?.capacity ?? 1) ? 'disabled' : ''} aria-label="One more guest">+</button></div></div>
		</div>
		<p class="summary" aria-live="polite">${problem ? `<span class="warn">${esc(problem)}</span>` : unchanged ? "Nothing's changed yet." : `New total <b>${S.birr(total)}</b> for ${S.plural(nights.length, 'night')}. ${diff > 0 ? `You'll pay ${S.birr(diff)} more at check-in.` : diff < 0 ? `We'll refund ${S.birr(-diff)}.` : 'Same price as before.'}`}</p>
		${ui.error ? `<p class="error" role="alert">${esc(ui.error)}</p>` : ''}
		<div class="row"><button class="btn" data-action="save-change" ${problem || unchanged ? 'disabled' : ''}>Save changes</button><button type="button" class="btn ghost" data-action="panel" data-panel="">Never mind</button></div>
	</section>`;
}

// ------------------------------------------------------------------ router
let current = null;
function route() {
	const [, name = '', arg = ''] = location.hash.replace(/^#/, '').split('/');
	const map = { '': 'home', tickets: 'tickets', record: 'record', manual: 'manual', merch: 'merch', bookings: 'bookings', booking: 'booking', shuttle: 'shuttle', pass: 'pass', bus: 'bus', desk: 'desk' };
	return [map[name] ?? 'home', decodeURIComponent(arg)];
}
let enterTimer = 0;
function render({ keepUi = false } = {}) {
	const [name, arg] = route();
	const view = views[name](arg);
	if (!view) return;
	const sameView = current?.key === view.key;
	if (!sameView && !keepUi) ui = {};
	const y = scrollY;
	app.innerHTML = view.html;
	document.body.classList.remove('menu-open');
	clearTimeout(pauseTimer);
	world?.setPaused(false);
	if (!sameView) {
		// a new page rises in once; re-renders of the same page stay still
		document.body.classList.add('view-enter');
		clearTimeout(enterTimer);
		enterTimer = setTimeout(() => document.body.classList.remove('view-enter'), 700);
	}
	document.body.dataset.view = name;
	journeyEl = null;
	// every page is a sheet over the road; give each one a way back to it
	const sheet = name !== 'home' && app.querySelector('main.page');
	if (sheet) sheet.insertAdjacentHTML('afterbegin', '<a class="to-road" href="#/"><span aria-hidden="true">✕</span>Back to the road</a>');
	view.mount?.(app);
	if (sameView) scrollTo(0, y);
	else if (y) scrollTo(0, 0);
	current = view;
	if (world) aimWorld();
	else requestAnimationFrame(aimWorld); // measuring the page can wait until the browser lays it out anyway
	syncSoundUi();
}
/** Take the camera to where this page is on the road. */
function aimWorld() {
	if (!current?.focus) return onScroll();
	const p = current.focus();
	world?.setProgress(p);
	world?.setEnd(0);
	setLevel(p);
}
addEventListener('hashchange', () => {
	flash = null;
	render();
});
S.subscribe(() => render({ keepUi: true }));
addEventListener('storage', () => location.reload());

// ------------------------------------------------------------------ events
app.addEventListener('submit', (e) => {
	const form = e.target.closest('form');
	if (!form) return;
	e.preventDefault();
	const data = Object.fromEntries(new FormData(form));
	const kind = form.dataset.form;
	if (kind === 'lookup') {
		ui = { ...data };
		const found = S.lookupByEmail(data.email);
		const b = found.length === 1 ? found[0] : null;
		if (!found.length) {
			ui.error = 'No booking under that email. Use the address you booked with.';
			render({ keepUi: true });
			return;
		}
		ui = {};
		if (b) location.hash = `#/booking/${b.ref}`;
		else render();
	}
	if (kind === 'signup') {
		ui = { ...data };
		try {
			const seat = S.signUp({ ...data, seats: Number(data.seats) });
			ui = {};
			flash = 'Seat saved. See you at 8.';
			location.hash = `#/pass/${seat.code}`;
		} catch (err) {
			ui.error = err.message;
			render({ keepUi: true });
		}
	}
	if (kind === 'alert') {
		ui.alertEmail = data.email;
		try {
			S.addAlert(data.email);
			ui.alertOk = true;
			ui.alertMsg = "You're on the list. One message when the date is fixed.";
			ui.alertEmail = '';
		} catch (err) {
			ui.alertOk = false;
			ui.alertMsg = err.message;
		}
		render({ keepUi: true });
	}
	if (kind === 'memory') {
		ui.openN = form.dataset.n;
		ui.memError = null;
		try {
			S.addMemory(form.dataset.n, data.text);
		} catch (err) {
			ui.memError = err.message;
			render({ keepUi: true });
		}
	}
	if (kind === 'hold') {
		const plan = ui.plan ?? 'once';
		const pass = C.PASSES[plan].find((p) => p.id === form.dataset.pass);
		Object.assign(ui, { qty: data.qty, name: data.name, email: data.email, error: null });
		try {
			const h = S.holdPass({ pass, plan, qty: Number(data.qty), name: data.name, email: data.email });
			ui = { plan };
			flash = `Place held: ${h.code}. ${h.qty} × ${h.passName}. We'll email ${h.email} when payment opens.`;
			render({ keepUi: true });
		} catch (err) {
			ui.error = err.message;
			render({ keepUi: true });
		}
	}
	if (kind === 'order') {
		Object.assign(ui, { name: data.name, email: data.email, error: null });
		try {
			const o = S.placeOrder(data);
			ui = { filter: ui.filter };
			flash = `Reserved: ${o.code}. Pick it up at the merch tent by the gate and pay there.`;
			render({ keepUi: true });
		} catch (err) {
			ui.error = err.message;
			render({ keepUi: true });
		}
	}
	if (kind === 'note') {
		S.setStatus(S.get().trip.status, null, data.note.trim());
	}
});

app.addEventListener('click', (e) => {
	if (e.target.closest('.menu a') || e.target.classList?.contains('menu')) {
		setMenu(false);
		if (!e.target.closest('.menu a')) return;
	}
	const el = e.target.closest('[data-action]');
	if (!el || el.tagName === 'SELECT' || (el.tagName === 'INPUT' && el.type !== 'radio')) return;
	const a = el.dataset.action;
	const [name, arg] = route();
	if (a === 'menu') {
		setMenu(!document.body.classList.contains('menu-open'));
		return;
	}
	if (a === 'advance') {
		advance();
		return;
	}
	if (a === 'plan') {
		ui = { plan: el.dataset.plan };
		flash = null;
		render({ keepUi: true });
		return;
	}
	if (a === 'pick-pass') {
		ui.pass = ui.pass === el.dataset.pass ? null : el.dataset.pass;
		ui.error = null;
		render({ keepUi: true });
		return;
	}
	if (a === 'release') {
		S.releaseHold(el.dataset.code);
		return;
	}
	if (a === 'filter') {
		ui.filter = el.dataset.kind;
		render({ keepUi: true });
		return;
	}
	if (a === 'add') {
		const item = C.MERCH.find((m) => m.id === el.dataset.id);
		const size = app.querySelector(`[data-size="${item.id}"]`)?.value || ui.sizes?.[item.id];
		if (item.sizes && !size) {
			ui.addError = item.id;
			render({ keepUi: true });
			return;
		}
		ui.addError = null;
		flash = null;
		S.addToBag(item, size);
		return;
	}
	if (a === 'qty') {
		const i = Number(el.dataset.i);
		S.setBagQty(i, S.bag()[i].qty + Number(el.dataset.d));
		return;
	}
	if (a === 'theme') {
		setTheme(document.documentElement.dataset.theme === 'light' ? 'dark' : 'light');
		return;
	}
	if (a === 'sound') {
		soundAsk.hidden = true;
		soundOn ? stopSound() : startSound();
		return;
	}
	if (a === 'reset') {
		S.reset();
		flash = 'Demo data reset.';
		location.hash = '#/';
		render();
	}
	if (a === 'forget') S.forget();
	if (a === 'panel') {
		flash = null;
		ui.error = null;
		const p = el.dataset.panel;
		ui.panel = ui.panel === p ? null : p;
		if (p === 'change') {
			const b = S.findBooking(arg);
			ui.change = { kind: S.option(b.optionId).kind, optionId: b.optionId, checkIn: b.checkIn, checkOut: b.checkOut, guests: b.guests };
		}
		render({ keepUi: true });
	}
	if (a === 'kind') {
		const c = ui.change;
		c.kind = el.dataset.kind;
		if (S.option(c.optionId)?.kind !== c.kind) c.optionId = S.get().options.find((o) => o.kind === c.kind && S.freeFor(o.id, c.checkIn, c.checkOut, arg) > 0)?.id ?? '';
		render({ keepUi: true });
	}
	if (a === 'opt') {
		ui.change.optionId = el.value;
		render({ keepUi: true });
	}
	if (a === 'guests') {
		ui.change.guests += Number(el.dataset.d);
		render({ keepUi: true });
	}
	if (a === 'save-change') {
		try {
			S.changeBooking(arg, ui.change);
			ui = {};
			flash = 'Changes saved. Your ticket is updated.';
			render();
		} catch (err) {
			ui.error = err.message;
			render({ keepUi: true });
		}
	}
	if (a === 'cancel-booking') {
		S.cancelBooking(arg);
		ui = {};
		flash = 'Booking cancelled.';
		render();
	}
	if (a === 'cancel-seat') {
		S.cancelSeat(el.dataset.code);
		ui = {};
		flash = 'Seats released.';
		render();
	}
	if (a === 'status') {
		const [, status, prog] = S.DESK_BUTTONS[Number(el.dataset.i)];
		S.setStatus(status, prog);
	}
	if (a === 'clear-note') S.setStatus(S.get().trip.status, null, '');
});

app.addEventListener('change', (e) => {
	const el = e.target;
	if (el.dataset.size) {
		(ui.sizes ??= {})[el.dataset.size] = el.value;
		if (ui.addError === el.dataset.size) ui.addError = null;
		return;
	}
	if (!ui.change) return;
	if (el.dataset.action === 'checkin') {
		ui.change.checkIn = el.value;
		if (ui.change.checkOut <= el.value) ui.change.checkOut = S.addDays(el.value, 1);
		render({ keepUi: true });
	}
	if (el.dataset.action === 'checkout') {
		ui.change.checkOut = el.value;
		render({ keepUi: true });
	}
});

render();
{
	const whenIdle = () => ('requestIdleCallback' in window ? requestIdleCallback(startWorld, { timeout: 2000 }) : setTimeout(startWorld, 200));
	if (document.readyState === 'complete') whenIdle();
	else addEventListener('load', whenIdle, { once: true });
}

app.addEventListener('toggle', (e) => {
	const d = e.target;
	if (d.tagName === 'DETAILS' && d.dataset.n && d.open) ui.openN = d.dataset.n;
}, true);
