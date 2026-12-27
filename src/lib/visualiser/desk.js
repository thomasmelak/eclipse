// @ts-nocheck
// The controls: listens to the room, picks what is on screen, and opens the projector window.
// The projector window reads window.eclipseDesk directly, so both screens share one set of ears and one set of settings.
import { createListener } from './listener.js';
import { createPretend } from './pretend.js';
import { createRenderer, DEFAULTS } from './renderer.js';
import { createStage } from './stage.js';
import { PALETTES } from './palettes.js';
import { readLogo, MAX_LOGOS } from './logos.js';
import { mountFontPicker } from './font-picker.js';
import { mountHandles } from './handles.js';

const STORE = 'eclipse-visualiser', LOGO_STORE = 'eclipse-visualiser-logos', FONT_STORE = 'eclipse-visualiser-fonts';
const FADERS = [
	['intensity', 'Reaction', 0.2, 1.6, 'How hard the picture reacts to the music'],
	['motion', 'Movement', 0.2, 2.2, 'How fast everything drifts between beats'],
	['glow', 'Glow', 0, 2, 'How far the light spreads'],
	['trails', 'Trails', 0, 1, 'How long light hangs in the air']
];
const CHANGES = [[0, 'By hand'], [16, '16 bars'], [32, '32 bars'], [64, '64 bars']];

export function mountDesk(root, { screenUrl = './screen/', homeUrl = '../' } = {}) {
	const read = (key, or) => { try { return JSON.parse(localStorage.getItem(key)) ?? or; } catch { return or; } };
	const saved = read(STORE, {});
	const settings = { ...DEFAULTS, ...saved.settings, logos: read(LOGO_STORE, []), fonts: read(FONT_STORE, []), blackout: false };
	const ears = createListener();
	ears.sensitivity = saved.sensitivity ?? 1;
	let device = saved.device ?? '', screen = null, gone = false;
	const save = () => { try { localStorage.setItem(STORE, JSON.stringify({ settings: { ...settings, logos: undefined, fonts: undefined }, device, sensitivity: ears.sensitivity })); } catch { /* private window */ } };

	root.innerHTML = `
	<div class="vd">
		<header>
			<a class="vd-logo" href="${homeUrl}">ECLIPSE</a><h1>Visualiser</h1>
			<p class="vd-screen" role="status"></p>
			<button class="vd-btn" data-do="full" hidden>Full screen</button>
			<button class="vd-btn main" data-do="screen">Open projector window</button>
		</header>
		<main>
			<div class="vd-left">
				<div class="vd-view"><canvas aria-label="Live preview"></canvas><p class="vd-dark" hidden>Blackout. The projector is dark.</p><p class="vd-dark sorry" hidden>The preview needs WebGL2. Turn on hardware acceleration in the browser's settings, then reload.</p></div>
				<div class="vd-scenes" role="group" aria-label="Scene"></div>
				<div class="vd-pads">
					<button class="vd-pad" data-do="drop"><b>Drop</b><small>Space</small></button>
					<button class="vd-pad" data-do="blackout" aria-pressed="false"><b>Blackout</b><small>B</small></button>
					<fieldset class="vd-change"><legend>Change scene</legend><div class="vd-seg">${CHANGES.map(([v, l]) => `<label><input type="radio" name="auto" value="${v}"><span>${l}</span></label>`).join('')}</div></fieldset>
				</div>
			</div>
			<div class="vd-right">
				<section class="vd-sound">
					<h2>Sound</h2>
					<div class="vd-row"><button class="vd-btn main" data-do="listen">Start listening</button><button class="vd-btn" data-do="demo">Play demo beat</button></div>
					<p class="vd-note" role="status"></p>
					<label class="vd-field">Input<select data-set="device"><option value="">Default microphone</option></select></label>
					<canvas class="vd-meter" aria-hidden="true"></canvas>
					<div class="vd-row vd-tempo"><canvas class="vd-moon" aria-hidden="true"></canvas><p><output>122</output> BPM<small></small></p><button class="vd-btn" data-do="tap">Tap tempo</button></div>
					<label class="vd-fader">Sensitivity<input type="range" min="0.4" max="2.5" step="0.01" data-set="sensitivity"></label>
				</section>
				<section>
					<div class="vd-row"><h2><label for="vd-name">DJ name</label></h2><label class="vd-check"><input type="checkbox" data-tick="wordHide">Hide name</label></div>
					<form class="vd-row vd-name"><input id="vd-name" maxlength="40" autocomplete="off" spellcheck="false" placeholder="Add custom text"><button class="vd-btn">Update</button></form>
					<div class="vd-field"><span aria-hidden="true">Font</span><div class="vd-font"></div></div>
				</section>
				<section class="vd-sponsors">
					<div class="vd-row"><h2>Sponsor logos</h2><label class="vd-check vd-some"><input type="checkbox" data-tick="logoHide">Hide logos</label></div>
					<ul class="vd-logos"></ul>
					<div class="vd-row"><label class="vd-btn vd-file">Add logos<input type="file" accept="image/*,.svg" multiple></label><label class="vd-check vd-some"><input type="checkbox" data-tick="logoOriginal">Original colours</label></div>
					<p class="vd-note vd-logo-note" role="status"></p>
					<div class="vd-seg two vd-some" role="radiogroup" aria-label="Logo layout">${[['strip', 'Strip'], ['wall', 'Full screen']].map(([v, l]) => `<label><input type="radio" name="logos" value="${v}"><span>${l}</span></label>`).join('')}</div>
					<label class="vd-fader vd-some">Size<input type="range" min="0.5" max="2" step="0.01" data-set="logoSize"></label>
					<div class="vd-row vd-tip vd-some"><p>Drag a logo on the preview to move it. Pull its corner to resize it.</p><button class="vd-btn" data-do="tidy" hidden>Put back</button></div>
				</section>
				<section>
					<h2>Look</h2>
					<div class="vd-moods" role="group" aria-label="Colours">${PALETTES.map((p) => `<button data-palette="${p.id}"><i style="background:linear-gradient(90deg,${p.swatch.map((c, i) => `${c} ${i * 33.4}% ${(i + 1) * 33.4}%`).join(',')})"></i>${p.name}</button>`).join('')}</div>
					${FADERS.map(([k, l, a, b, tip]) => `<label class="vd-fader" title="${tip}">${l}<input type="range" min="${a}" max="${b}" step="0.01" data-set="${k}"></label>`).join('')}
				</section>
			</div>
		</main>
	</div>`;
	const $ = (s) => root.querySelector(s);
	const note = $('.vd-note'), nameInput = $('#vd-name');

	// ---------------------------------------------------------------- what plays on both screens
	let changedAt = 0, dropSeen = 0, checked = -1;
	function frame() {
		const f = ears.read();
		if (f.time === checked) return f;
		checked = f.time;
		// a new scene after so many bars; a drop close to the end of that stretch is a better moment, so take it
		if (settings.auto) {
			const bars = (f.beat - changedAt) / 4;
			const dropped = f.dropId !== dropSeen && bars > settings.auto * 0.5;
			if (bars >= settings.auto || dropped) next();
		}
		dropSeen = f.dropId;
		return f;
	}
	function pick(id) {
		settings.scene = id;
		changedAt = ears.frame.beat;
		save();
		sync();
	}
	let scenes = [];
	function next() {
		const i = scenes.findIndex((s) => s.id === settings.scene);
		if (scenes.length) pick(scenes[(i + 1) % scenes.length].id);
	}

	const desk = (window.eclipseDesk = {
		settings, frame,
		/** The projector window calls this when it is ready, and again if this page was reloaded. */
		attach(win) {
			screen = win;
			sync();
		},
		/** Shortcuts, which work from either window. */
		press(key) {
			const s = scenes[Number(key) - 1];
			if (s) pick(s.id);
			else if (key === ' ') ears.drop();
			else if (key === 'b') DO.blackout();
			else if (key === 't') ears.tap();
		},
		fullscreenRefused() { status('Double-click the projector window to fill the screen.'); }
	});

	// ---------------------------------------------------------------- preview and thumbnails
	let stage = null;
	async function startPreview() {
		try {
			stage = createStage($('.vd-view canvas'), { frame, settings: () => settings, small: true, fps: 30 });
		} catch (err) {
			console.warn(err);
			$('.sorry').hidden = false;
			return;
		}
		scenes = stage.renderer.scenes;
		$('.vd-scenes').innerHTML = scenes.map((s, i) => `<button data-scene="${s.id}" title="${s.line}"><img alt=""><span><kbd>${i + 1}</kbd>${s.name}</span></button>`).join('');
		sync();
		const c = document.createElement('canvas'), R = createRenderer(c, { small: true });
		R.size(256, 144);
		for (const s of scenes) {
			await new Promise((r) => setTimeout(r, 60));
			if (gone) break;
			const p = createPretend();
			p.skip(s.id === 'embers' ? 11 : 9.25);
			const look = { ...DEFAULTS, scene: s.id };
			for (let i = 0; i < (s.needs ? 40 : 3); i++) R.render(p.step(1 / 60), look, i ? 1 / 60 : 2);
			$(`[data-scene="${s.id}"] img`).src = c.toDataURL('image/jpeg', 0.85);
		}
		R.dispose();
	}

	// ---------------------------------------------------------------- sound
	async function inputs() {
		if (!navigator.mediaDevices?.enumerateDevices) return;
		const list = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'audioinput' && d.deviceId);
		if (!list.length) return;
		const sel = $('[data-set="device"]');
		sel.replaceChildren(...list.map((d, i) => new Option(d.label || `Input ${i + 1}`, d.deviceId)));
		sel.value = list.some((d) => d.deviceId === device) ? device : list[0].deviceId;
	}
	const WHY = {
		NotAllowedError: 'The microphone is blocked. Allow it from the icon in the address bar, then start listening again.',
		NotFoundError: 'No microphone found. Plug one in, or connect the mixer through an audio interface.',
		NotReadableError: 'Another app is using that input. Close it there, then start listening again.'
	};
	async function listen(id = device) {
		if (!navigator.mediaDevices?.getUserMedia) return status('This browser can only listen on a secure (https) page.');
		status('Waiting for the browser to allow the microphone…');
		try {
			device = (await ears.listen(id)) ?? id;
			status('');
			sync();
			await inputs();
			save();
		} catch (err) {
			if (id && (err.name === 'OverconstrainedError' || err.name === 'NotFoundError')) return listen(device = ''); // the saved input isn't plugged in today
			status(WHY[err.name] ?? 'That input would not start. Pick another one from the list.');
		}
		sync();
	}
	ears.onlost = () => { status('The input was unplugged. Reconnect it or pick another one.'); sync(); };
	let said = '';
	function status(text) { said = text; note.textContent = text; }

	// ---------------------------------------------------------------- the projector window
	const isOpen = () => !!screen && !screen.closed;
	async function openScreen() {
		if (isOpen()) return screen.focus();
		// open straight away, while the click still counts, and move it once we know where the projector is
		screen = window.open(screenUrl, 'eclipse-screen', 'popup,width=1280,height=720');
		if (!screen) return status('The browser blocked the new window. Allow pop-ups for this site, then try again.');
		sync();
		if (!window.getScreenDetails || !window.screen.isExtended) return;
		try {
			const { screens, currentScreen } = await window.getScreenDetails();
			const other = screens.find((s) => s !== currentScreen);
			if (!other || !isOpen()) return;
			screen.moveTo(other.availLeft, other.availTop);
			screen.resizeTo(other.availWidth, other.availHeight);
		} catch { /* not allowed: the window is dragged across by hand */ }
	}
	function fullScreen() {
		if (!isOpen()) return;
		try {
			// hands this click over to the other window, which needs one before it may fill its screen
			screen.postMessage('eclipse:fullscreen', { targetOrigin: location.origin, delegate: 'fullscreen' });
		} catch { desk.fullscreenRefused(); }
	}

	// ---------------------------------------------------------------- controls
	const setPressed = (sel, on) => $(sel)?.setAttribute('aria-pressed', String(on));
	function sync() {
		root.querySelectorAll('[data-scene]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.scene === settings.scene)));
		root.querySelectorAll('[data-palette]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.palette === settings.palette)));
		root.querySelectorAll('[name="auto"]').forEach((r) => (r.checked = Number(r.value) === settings.auto));
		setPressed('[data-do="blackout"]', settings.blackout);
		$('.vd-dark').hidden = !settings.blackout;
		handles.sync();
		const mic = ears.mode === 'mic', demo = ears.mode === 'demo';
		$('[data-do="listen"]').textContent = mic ? 'Stop listening' : 'Start listening';
		$('[data-do="listen"]').classList.toggle('main', !mic);
		$('[data-do="demo"]').textContent = demo ? 'Stop demo beat' : 'Play demo beat';
		const open = isOpen();
		$('[data-do="screen"]').textContent = open ? 'Show projector window' : 'Open projector window';
		$('[data-do="screen"]').classList.toggle('main', !open);
		$('[data-do="full"]').hidden = !open;
		$('.vd-screen').textContent = open ? 'Projector window is open' : '';
		syncName();
	}
	function syncName() {
		// typing is only a draft: the picture keeps the old name until Update is pressed
		const waiting = nameInput.value.trim() !== settings.word.trim();
		const b = $('.vd-name button');
		b.disabled = !waiting;
		b.classList.toggle('main', waiting);
	}
	// ---------------------------------------------------------------- sponsor logos
	const handles = mountHandles($('.vd-view'), { settings: () => settings, onchange(done) { if (done) save(); syncTidy(); } });
	const syncTidy = () => { $('[data-do="tidy"]').hidden = !handles.moved(); };
	const sponsors = $('.vd-sponsors'), logoNote = $('.vd-logo-note'), fileInput = $('.vd-file input');
	function setLogos(list) {
		settings.logos = list;
		for (const places of Object.values(settings.logoPlace)) for (const id in places) if (!list.some((l) => l.id === id)) delete places[id];
		save();
		try { localStorage.setItem(LOGO_STORE, JSON.stringify(list)); }
		catch { logoNote.textContent = 'These logos will show tonight, but there is no room to remember them for next time.'; }
		syncLogos();
	}
	function syncLogos() {
		$('.vd-logos').replaceChildren(...settings.logos.map((l) => {
			const li = document.createElement('li'), img = new Image(), x = document.createElement('button');
			img.src = l.src;
			img.alt = l.name;
			x.dataset.logo = l.id;
			x.textContent = '✕';
			x.setAttribute('aria-label', `Remove ${l.name}`);
			li.append(img, x);
			return li;
		}));
		root.querySelectorAll('.vd-some').forEach((el) => (el.hidden = !settings.logos.length));
		root.querySelectorAll('[name="logos"]').forEach((r) => (r.checked = r.value === settings.logoMode));
		handles.sync();
		syncTidy();
	}
	async function addLogos(files) {
		logoNote.textContent = '';
		const room = MAX_LOGOS - settings.logos.length, good = [], bad = [];
		for (const file of [...files].slice(0, room)) {
			try { good.push(await readLogo(file)); } catch { bad.push(file.name); }
		}
		setLogos([...settings.logos, ...good]);
		if (bad.length) logoNote.textContent = `Couldn't read ${bad.join(', ')}. Use a PNG, SVG or JPG.`;
		else if (files.length > room) logoNote.textContent = `There is room for ${MAX_LOGOS} logos. Remove one to add another.`;
	}
	fileInput.addEventListener('change', () => { addLogos(fileInput.files).finally(() => (fileInput.value = '')); });
	sponsors.addEventListener('dragover', (e) => { e.preventDefault(); sponsors.classList.add('over'); });
	sponsors.addEventListener('dragleave', (e) => { if (!sponsors.contains(e.relatedTarget)) sponsors.classList.remove('over'); });
	sponsors.addEventListener('drop', (e) => { e.preventDefault(); sponsors.classList.remove('over'); addLogos(e.dataTransfer.files); });
	syncLogos();

	nameInput.value = settings.word;
	nameInput.addEventListener('input', syncName);
	$('.vd-name').addEventListener('submit', (e) => {
		e.preventDefault();
		settings.word = nameInput.value.trim();
		save();
		sync();
	});
	for (const el of root.querySelectorAll('input[type="range"]')) {
		const k = el.dataset.set, paint = () => el.style.setProperty('--at', `${((el.value - el.min) / (el.max - el.min)) * 100}%`);
		el.value = k === 'sensitivity' ? ears.sensitivity : settings[k];
		paint();
		const set = () => {
			if (k === 'sensitivity') ears.sensitivity = Number(el.value);
			else settings[k] = Number(el.value);
			paint();
			save();
			if (k === 'logoSize') handles.sync();
		};
		el.addEventListener('input', set);
		// double-click puts a fader back where it started
		el.addEventListener('dblclick', () => { el.value = k === 'sensitivity' ? 1 : DEFAULTS[k]; set(); });
	}
	for (const el of root.querySelectorAll('[data-tick]')) el.checked = settings[el.dataset.tick];
	const picker = mountFontPicker($('.vd-font'), {
		value: settings.font, own: settings.fonts, sample: () => nameInput.value || settings.word,
		onpick(id, own) {
			settings.font = id;
			settings.fonts = own;
			save();
			try { localStorage.setItem(FONT_STORE, JSON.stringify(own)); } catch { /* too big to remember: it still works tonight */ }
		}
	});
	root.addEventListener('change', (e) => {
		if (e.target.name === 'logos') { settings.logoMode = e.target.value; save(); syncLogos(); }
		if (e.target.dataset.tick) { settings[e.target.dataset.tick] = e.target.checked; save(); syncLogos(); }
		if (e.target.name === 'auto') { settings.auto = Number(e.target.value); changedAt = ears.frame.beat; save(); }
		if (e.target.dataset.set === 'device') { device = e.target.value; ears.mode === 'mic' ? listen(device) : save(); }
	});
	const DO = {
		screen: openScreen,
		full: fullScreen,
		listen() { if (ears.mode === 'mic') { ears.stop(); status(''); sync(); } else listen(); },
		demo() { ears.mode === 'demo' ? ears.stop() : ears.demo(); status(''); sync(); },
		tap: ears.tap,
		drop: ears.drop,
		tidy: handles.reset,
		blackout() { settings.blackout = !settings.blackout; sync(); }
	};
	root.addEventListener('click', (e) => {
		const b = e.target.closest('button');
		if (!b) return;
		if (b.dataset.do) DO[b.dataset.do]();
		if (b.dataset.scene) pick(b.dataset.scene);
		if (b.dataset.logo) { logoNote.textContent = ''; setLogos(settings.logos.filter((l) => l.id !== b.dataset.logo)); }
		if (b.dataset.palette) { settings.palette = b.dataset.palette; save(); sync(); }
	});
	const onKey = (e) => {
		if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
		if (e.target.matches?.('input:not([type="range"], [type="radio"], [type="checkbox"], [type="file"]), select')) { if (e.key === 'Escape') e.target.blur(); return; }
		if (e.key === ' ' || e.key === 'n') e.preventDefault();
		if (e.key === 'f') fullScreen();
		else if (e.key === 'n') nameInput.select();
		else desk.press(e.key);
	};
	addEventListener('keydown', onKey);
	// a focused button would also fire on the space bar's release: the drop has already happened
	const onKeyUp = (e) => { if (e.key === ' ' && e.target.matches?.('button')) e.preventDefault(); };
	addEventListener('keyup', onKeyUp);

	// ---------------------------------------------------------------- meter
	const meter = $('.vd-meter'), moon = $('.vd-moon'), bpm = $('.vd-tempo output'), sure = $('.vd-tempo small');
	const fit = (c) => { const r = c.getBoundingClientRect(), d = devicePixelRatio || 1, w = Math.round(r.width * d), h = Math.round(r.height * d); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } return [c.getContext('2d'), w, h, d]; };
	let raf = 0, tick = 0, wasOpen = false, silent = 0, shaped = '';
	function draw() {
		raf = requestAnimationFrame(draw);
		const f = frame();
		{
			const [g, w, h, d] = fit(meter);
			g.clearRect(0, 0, w, h);
			const n = 48, gap = 2 * d, bw = (w - gap * (n - 1)) / n;
			for (let i = 0; i < n; i++) {
				const v = f.live && !f.quiet ? Math.max(f.spec[Math.floor((i / n) * 122)], f.spec[Math.floor((i / n) * 122) + 1]) : 0;
				g.fillStyle = v > 0.82 ? '#e3bf7a' : '#ece6d9';
				g.globalAlpha = 0.16 + 0.84 * v;
				const bh = Math.max(2 * d, v * h);
				g.fillRect(i * (bw + gap), h - bh, bw, bh);
			}
			g.globalAlpha = 1;
		}
		{
			// the beat as a small eclipse: it flares on the kick, and slides open in a breakdown
			const [g, w, h] = fit(moon), r = w * 0.27;
			g.clearRect(0, 0, w, h);
			const glow = g.createRadialGradient(w / 2, h / 2, r * 0.8, w / 2, h / 2, w * 0.5);
			glow.addColorStop(0, `rgba(227,191,122,${0.25 + 0.75 * f.kick})`);
			glow.addColorStop(1, 'rgba(227,191,122,0)');
			g.fillStyle = glow;
			g.fillRect(0, 0, w, h);
			g.fillStyle = '#ffe9bd';
			g.beginPath();
			g.arc(w / 2, h / 2, r * 1.06, 0, 7);
			g.fill();
			g.fillStyle = '#0b0b0a';
			g.beginPath();
			g.arc(w / 2 - r * 0.6 * f.brk, h / 2 - r * 0.35 * f.brk, r, 0, 7);
			g.fill();
		}
		if (++tick % 12) return;
		bpm.textContent = Math.round(f.bpm);
		sure.textContent = !f.live || f.quiet ? '' : f.brk > 0.3 ? 'Breakdown' : f.locked ? 'Locked to the kick' : 'Finding the beat';
		silent = ears.mode === 'mic' && f.quiet ? silent + 1 : 0;
		if (!said) note.textContent = silent > 15 ? "Listening, but it's silent. Turn the input up or pick another one." : '';
		if (isOpen() !== wasOpen) { wasOpen = isOpen(); sync(); }
		// the preview takes the projector's shape, so a logo sits in the same spot on both
		const w = wasOpen && screen.innerWidth, h = wasOpen && screen.innerHeight, shape = w && h ? Math.min(2.6, Math.max(1, w / h)).toFixed(3) : '1.778';
		if (shape !== shaped) $('.vd-view').style.setProperty('--shape', (shaped = shape));
	}
	raf = requestAnimationFrame(draw);

	const onLeave = (e) => { if (isOpen()) e.preventDefault(); }; // closing the controls would leave the projector without sound
	addEventListener('beforeunload', onLeave);
	navigator.mediaDevices?.addEventListener?.('devicechange', inputs);
	inputs().catch(() => {});
	sync();
	startPreview();
	return () => {
		gone = true;
		cancelAnimationFrame(raf);
		removeEventListener('keydown', onKey);
		removeEventListener('keyup', onKeyUp);
		removeEventListener('beforeunload', onLeave);
		navigator.mediaDevices?.removeEventListener?.('devicechange', inputs);
		ears.stop();
		stage?.stop();
		handles.remove();
		picker.remove();
		if (isOpen()) screen.close();
		delete window.eclipseDesk;
		root.replaceChildren();
	};
}
