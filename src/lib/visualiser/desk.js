// @ts-nocheck
// The controls: listens to the room, picks what is on screen, and opens the projector window.
// The projector window reads window.eclipseDesk directly, so both screens share one set of ears and one set of settings.
import { createListener } from './listener.js';
import { DEFAULTS } from './renderer.js';
import { createStage } from './stage.js';
import { PALETTES, ROLES, moodOf } from './palettes.js';
import { readLogo, MAX_LOGOS, INKS } from './logos.js';
import { MAX_TEXTS, TEXT_INKS, forgetShapes } from './texts.js';
import { mountFontPicker } from './font-picker.js';
import { mountHandles } from './handles.js';
import totality from './stills/totality.webp';
import rift from './stills/rift.webp';
import weave from './stills/weave.webp';
import embers from './stills/embers.webp';
import mandelbrot from './stills/mandelbrot.webp';
import mandelbulb from './stills/mandelbulb.webp';

const STORE = 'eclipse-visualiser', LOGO_STORE = 'eclipse-visualiser-logos', FONT_STORE = 'eclipse-visualiser-fonts';
const STILLS = { totality, rift, weave, embers, mandelbrot, mandelbulb }; // drawn by prototype/tools/scene-stills.mjs
const FADERS = [
	['intensity', 'Reaction', 0.2, 2, 'How hard the picture reacts to the music'],
	['motion', 'Movement', 0.2, 2.2, 'How fast everything drifts between beats'],
	['glow', 'Glow', 0, 2, 'How far the light spreads'],
	['trails', 'Trails', 0, 1, 'How long light hangs in the air']
];
// the logos and extra texts are arranged on the preview, and reach the projector together when Update is clicked
const PLANNED = ['logos', 'texts', 'logoMode', 'logoInk', 'logoSize', 'logoPlace'];
const CHANGES = [[0, 'By hand'], [16, '16 bars'], [32, '32 bars'], [64, '64 bars']];

const stripes = (colors) => `linear-gradient(90deg,${colors.map((c, i) => `${c} ${i * 33.4}% ${(i + 1) * 33.4}%`).join(',')})`;

// line up and space out: a guide, then the things it lines up
const bar = (x, y, w, h) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="1"/>`;
const LINES = [
	['left', 'Align left edges', bar(2, 1, 1.5, 18) + bar(5, 4, 12, 4.5) + bar(5, 11.5, 7, 4.5)],
	['centre', 'Align centres', bar(9.25, 1, 1.5, 18) + bar(4, 4, 12, 4.5) + bar(6.5, 11.5, 7, 4.5)],
	['right', 'Align right edges', bar(16.5, 1, 1.5, 18) + bar(3, 4, 12, 4.5) + bar(8, 11.5, 7, 4.5)],
	['top', 'Align top edges', bar(1, 2, 18, 1.5) + bar(4, 5, 4.5, 12) + bar(11.5, 5, 4.5, 7)],
	['middle', 'Align middles', bar(1, 9.25, 18, 1.5) + bar(4, 4, 4.5, 12) + bar(11.5, 6.5, 4.5, 7)],
	['bottom', 'Align bottom edges', bar(1, 16.5, 18, 1.5) + bar(4, 3, 4.5, 12) + bar(11.5, 8, 4.5, 7)],
	['across', 'Equal gaps across', bar(1, 1, 1.5, 18) + bar(17.5, 1, 1.5, 18) + bar(7.75, 4, 4.5, 12)],
	['down', 'Equal gaps down', bar(1, 1, 18, 1.5) + bar(1, 17.5, 18, 1.5) + bar(4, 7.75, 12, 4.5)]
];

export function mountDesk(root, { screenUrl = './screen/', homeUrl = '../' } = {}) {
	const read = (key, or) => { try { return JSON.parse(localStorage.getItem(key)) ?? or; } catch { return or; } };
	const saved = read(STORE, {});
	const settings = { ...DEFAULTS, ...saved.settings, logos: [], fonts: read(FONT_STORE, []), blackout: false };
	if (!saved.settings?.logoInk && saved.settings) settings.logoInk = saved.settings.logoOriginal ? 'original' : 'white'; // before there was a choice
	delete settings.logoOriginal;
	const plan = Object.assign(Object.create(settings), ...PLANNED.map((k) => ({ [k]: saved.plan?.[k] ?? settings[k] }))); // everything else it reads from settings
	{
		const kept = read(LOGO_STORE, []), only = (ids) => (ids ? kept.filter((l) => ids.includes(l.id)) : kept);
		settings.logos = only(saved.shown);
		plan.logos = only(saved.plan?.shown);
	}
	const ears = createListener();
	ears.sensitivity = saved.sensitivity ?? 1;
	let device = saved.device ?? '', screen = null;
	const save = () => { try { localStorage.setItem(STORE, JSON.stringify({ settings: { ...settings, logos: undefined, fonts: undefined }, shown: settings.logos.map((l) => l.id), plan: { ...plan, logos: undefined, shown: plan.logos.map((l) => l.id) }, device, sensitivity: ears.sensitivity })); } catch { /* private window */ } };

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
					<div class="vd-row"><button class="vd-btn main" data-do="listen">Start listening</button><button class="vd-btn" data-do="demo">Play demo track</button></div>
					<p class="vd-note" role="status"></p>
					<label class="vd-field">Input<select data-set="device"><option value="">Default microphone</option></select></label>
					<canvas class="vd-meter" aria-hidden="true"></canvas>
					<div class="vd-row vd-tempo"><canvas class="vd-moon" aria-hidden="true"></canvas><p><output>122</output> BPM<small></small></p><button class="vd-btn" data-do="tap">Tap tempo</button></div>
					<label class="vd-fader">Sensitivity<input type="range" min="0.4" max="2.5" step="0.01" data-set="sensitivity"></label>
				</section>
				<section>
					<div class="vd-row"><h2><label for="vd-name">Primary text</label></h2><label class="vd-check"><input type="checkbox" data-tick="wordHide">Hide text</label></div>
					<form class="vd-row vd-name"><input id="vd-name" maxlength="40" autocomplete="off" spellcheck="false" placeholder="Add custom text"><button class="vd-btn">Update primary text</button></form>
					<div class="vd-field"><span aria-hidden="true">Font</span><div class="vd-font"></div></div>
				</section>
				<section class="vd-sponsors">
					<div class="vd-row"><h2>Logos and text</h2><label class="vd-check vd-some"><input type="checkbox" data-tick="logoHide">Hide logos</label></div>
					<ul class="vd-logos"></ul>
					<div class="vd-row"><label class="vd-btn vd-file">Add logos<input type="file" accept="image/*,.svg" multiple></label><button class="vd-btn" data-do="text">Add text</button></div>
					<ul class="vd-texts"></ul>
					<p class="vd-note vd-logo-note" role="status"></p>
					<div class="vd-seg inks vd-some" role="radiogroup" aria-label="Logo colour">${INKS.map(([v, l]) => `<label><input type="radio" name="ink" value="${v}"><span>${l}</span></label>`).join('')}</div>
					<div class="vd-seg two vd-some" role="radiogroup" aria-label="Logo layout">${[['strip', 'Strip'], ['wall', 'Full screen']].map(([v, l]) => `<label><input type="radio" name="logos" value="${v}"><span>${l}</span></label>`).join('')}</div>
					<label class="vd-fader vd-some">Size<input type="range" min="0.5" max="2" step="0.01" data-set="logoSize"></label>
					<div class="vd-lines vd-any" role="group" aria-label="Line up logos and text">${LINES.map(([v, l, d]) => `<button data-line="${v}" title="${l}" aria-label="${l}"><svg viewBox="0 0 20 20" aria-hidden="true">${d}</svg></button>`).join('')}</div>
					<div class="vd-row vd-tip vd-any"><p>Drag a logo or text on the preview to move it, pull its corner to resize it. The buttons line up all of them, or only the ones you shift-click.</p><button class="vd-btn" data-do="tidy" hidden>Put back</button></div>
					<div class="vd-row vd-send"><p role="status"></p><button class="vd-btn" data-do="logos">Update logos and text</button></div>
				</section>
				<section>
					<h2>Look</h2>
					<div class="vd-moods" role="group" aria-label="Colours">${PALETTES.map((p) => `<button data-palette="${p.id}"><i style="background:${stripes(p.swatch)}"></i>${p.name}</button>`).join('')}<button data-palette="custom"><i></i>Custom</button>${ROLES.map(([name, tip], i) => `<label title="${tip}"><input type="color" data-color="${i}">${name}</label>`).join('')}</div>
					${FADERS.map(([k, l, a, b, tip]) => `<label class="vd-fader" title="${tip}">${l}<input type="range" min="${a}" max="${b}" step="0.01" data-set="${k}"></label>`).join('')}
				</section>
			</div>
		</main>
	</div>`;
	const $ = (s) => root.querySelector(s);
	const note = $('.vd-note'), nameInput = $('#vd-name');

	// ---------------------------------------------------------------- what plays on both screens
	let changedAt = 0, dropSeen = 0, dropAt = -99, checked = -1;
	function frame() {
		const f = ears.read();
		if (f.time === checked) return f;
		f.motion = settings.motion;
		checked = f.time;
		// a new scene after so many bars, but never in the middle of a story: a breakdown, its riser and the first
		// four bars after the drop all belong to the scene they started in
		if (f.dropId !== dropSeen) { dropSeen = f.dropId; dropAt = f.beat; }
		if (settings.auto && (f.beat - changedAt) / 4 >= settings.auto && f.brk < 0.05 && !f.rise && f.beat - dropAt > 16) next();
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
			else if (key === ' ') ears.press();
			else if (key === 'b') DO.blackout();
			else if (key === 't') ears.tap();
		},
		/** The drop lasts for as long as its key or button is held. */
		release(key) { if (key === ' ') ears.release(); },
		fullscreenRefused() { status('Double-click the projector window to fill the screen.'); }
	});

	// ---------------------------------------------------------------- preview
	let stage = null;
	function startPreview() {
		const sorry = (err) => { console.warn(err); $('.sorry').hidden = false; };
		try { stage = createStage($('.vd-view canvas'), { frame, settings: () => plan, small: true, fps: 30 }); }
		catch (err) { return sorry(err); }
		stage.ready.catch(sorry);
		scenes = stage.renderer.scenes;
		$('.vd-scenes').innerHTML = scenes.map((s, i) => `<button data-scene="${s.id}" title="${s.line}"><img alt="" width="256" height="144" src="${STILLS[s.id]}"><span><kbd>${i + 1}</kbd>${s.name}</span></button>`).join('');
		sync();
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
		const own = settings.colors ?? moodOf(settings).swatch; // until you choose your own, Custom starts from the colours in use
		root.querySelectorAll('[data-color]').forEach((el, i) => (el.value = own[i]));
		$('[data-palette="custom"] i').style.background = stripes(own);
		root.querySelectorAll('[name="auto"]').forEach((r) => (r.checked = Number(r.value) === settings.auto));
		setPressed('[data-do="blackout"]', settings.blackout);
		$('.vd-dark').hidden = !settings.blackout;
		handles.sync();
		const mic = ears.mode === 'mic', demo = ears.mode === 'demo';
		$('[data-do="listen"]').textContent = mic ? 'Stop listening' : 'Start listening';
		$('[data-do="listen"]').classList.toggle('main', !mic);
		$('[data-do="demo"]').textContent = demo ? 'Stop demo track' : 'Play demo track';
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
	const handles = mountHandles($('.vd-view'), { settings: () => plan, onchange(done) { if (done) save(); syncTidy(); syncSend(); } });
	const syncTidy = () => { $('[data-do="tidy"]').hidden = !handles.moved(); };
	const send = $('.vd-send'), stateOf = (o) => JSON.stringify(PLANNED.map((k) => (k === 'logos' ? o.logos.map((l) => l.id) : k === 'texts' ? o.texts.filter((t) => t.text.trim()) : o[k])));
	/** Is what is on the preview also on the projector? */
	function syncSend() {
		const waiting = stateOf(plan) !== stateOf(settings);
		send.hidden = !plan.logos.length && !plan.texts.length && !waiting;
		send.querySelector('button').disabled = !waiting;
		send.querySelector('button').classList.toggle('main', waiting);
		send.querySelector('p').textContent = waiting ? 'Not on the projector yet.' : '';
	}
	function sendLogos() {
		for (const k of PLANNED) settings[k] = plan[k];
		keepLogos();
		save();
		syncSend();
	}
	function keepLogos() {
		const all = [...plan.logos, ...settings.logos.filter((l) => !plan.logos.some((p) => p.id === l.id))];
		try { localStorage.setItem(LOGO_STORE, JSON.stringify(all)); }
		catch { logoNote.textContent = 'These logos will show tonight, but there is no room to remember them for next time.'; }
	}
	const sponsors = $('.vd-sponsors'), logoNote = $('.vd-logo-note'), fileInput = $('.vd-file input');
	function setLogos(list) {
		plan.logos = list;
		plan.logoPlace = Object.fromEntries(Object.entries(plan.logoPlace).map(([mode, places]) => [mode, Object.fromEntries(Object.entries(places).filter(([id]) => [...list, ...plan.texts].some((l) => l.id === id)))]));
		save();
		keepLogos();
		syncLogos();
	}
	function syncLogos() {
		$('.vd-logos').replaceChildren(...plan.logos.map((l) => {
			const li = document.createElement('li'), img = new Image(), x = document.createElement('button');
			img.src = l.src;
			img.alt = l.name;
			x.dataset.logo = l.id;
			x.textContent = '✕';
			x.setAttribute('aria-label', `Remove ${l.name}`);
			li.append(img, x);
			return li;
		}));
		root.querySelectorAll('.vd-some').forEach((el) => (el.hidden = !plan.logos.length));
		root.querySelectorAll('.vd-any').forEach((el) => (el.hidden = !plan.logos.length && !plan.texts.length));
		root.querySelectorAll('[name="logos"]').forEach((r) => (r.checked = r.value === plan.logoMode));
		root.querySelectorAll('[name="ink"]').forEach((r) => (r.checked = r.value === plan.logoInk));
		handles.sync();
		syncTidy();
		syncSend();
	}
	// ---------------------------------------------------------------- extra lines of text
	/** Each text is replaced, never changed in place: the projector still holds the old one. */
	function setText(id, change) {
		plan.texts = change ? plan.texts.map((t) => (t.id === id ? { ...t, ...change } : t)) : plan.texts.filter((t) => t.id !== id);
		save();
		syncLogos();
	}
	function syncTexts() {
		$('.vd-texts').replaceChildren(...plan.texts.map((t, i) => {
			const li = document.createElement('li'), input = document.createElement('input'), ink = document.createElement('select'), x = document.createElement('button');
			Object.assign(input, { value: t.text, maxLength: 60, placeholder: 'Type your text', autocomplete: 'off', spellcheck: false });
			input.setAttribute('aria-label', `Text ${i + 1}`);
			input.addEventListener('input', () => setText(t.id, { text: input.value }));
			ink.append(...TEXT_INKS.map(([v, l]) => new Option(l, v, false, v === t.ink)));
			ink.setAttribute('aria-label', `Colour of text ${i + 1}`);
			ink.addEventListener('change', () => setText(t.id, { ink: ink.value }));
			x.textContent = '✕';
			x.setAttribute('aria-label', `Remove text ${i + 1}`);
			x.addEventListener('click', () => { setText(t.id, null); syncTexts(); });
			li.append(input, ink, x);
			return li;
		}));
		$('[data-do="text"]').disabled = plan.texts.length >= MAX_TEXTS;
	}
	function addText() {
		plan.texts = [...plan.texts, { id: Math.random().toString(36).slice(2), text: '', ink: 'scene' }];
		syncTexts();
		syncLogos();
		$('.vd-texts li:last-child input').focus();
	}
	const onFonts = () => { forgetShapes(); handles.sync(); }; // a typeface has arrived, so the letters have a new width
	document.fonts.addEventListener('loadingdone', onFonts);
	async function addLogos(files) {
		logoNote.textContent = '';
		const room = MAX_LOGOS - plan.logos.length, good = [], bad = [];
		for (const file of [...files].slice(0, room)) {
			try { good.push(await readLogo(file)); } catch { bad.push(file.name); }
		}
		setLogos([...plan.logos, ...good]);
		if (bad.length) logoNote.textContent = `Couldn't read ${bad.join(', ')}. Use a PNG, SVG or JPG.`;
		else if (files.length > room) logoNote.textContent = `There is room for ${MAX_LOGOS} logos. Remove one to add another.`;
	}
	fileInput.addEventListener('change', () => { addLogos(fileInput.files).finally(() => (fileInput.value = '')); });
	sponsors.addEventListener('dragover', (e) => { e.preventDefault(); sponsors.classList.add('over'); });
	sponsors.addEventListener('dragleave', (e) => { if (!sponsors.contains(e.relatedTarget)) sponsors.classList.remove('over'); });
	sponsors.addEventListener('drop', (e) => { e.preventDefault(); sponsors.classList.remove('over'); addLogos(e.dataTransfer.files); });
	syncTexts();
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
		const own = k === 'logoSize' ? plan : settings;
		el.value = k === 'sensitivity' ? ears.sensitivity : own[k];
		paint();
		const set = () => {
			if (k === 'sensitivity') ears.sensitivity = Number(el.value);
			else own[k] = Number(el.value);
			paint();
			save();
			if (k === 'logoSize') { handles.sync(); syncSend(); }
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
			handles.sync();
			try { localStorage.setItem(FONT_STORE, JSON.stringify(own)); } catch { /* too big to remember: it still works tonight */ }
		}
	});
	root.addEventListener('change', (e) => {
		if (e.target.name === 'logos') { plan.logoMode = e.target.value; save(); syncLogos(); }
		if (e.target.name === 'ink') { plan.logoInk = e.target.value; save(); syncLogos(); }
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
		tidy() { handles.reset(); syncSend(); },
		logos: sendLogos,
		text: addText,
		blackout() { settings.blackout = !settings.blackout; sync(); }
	};
	root.addEventListener('click', (e) => {
		const b = e.target.closest('button');
		if (!b) return;
		if (b.dataset.do) DO[b.dataset.do]?.();
		if (b.dataset.line) handles.arrange(b.dataset.line);
		if (b.dataset.scene) pick(b.dataset.scene);
		if (b.dataset.logo) { logoNote.textContent = ''; setLogos(plan.logos.filter((l) => l.id !== b.dataset.logo)); }
		if (b.dataset.palette) { if (b.dataset.palette === 'custom') settings.colors ??= moodOf(settings).swatch; settings.palette = b.dataset.palette; save(); sync(); }
	});
	for (const el of root.querySelectorAll('[data-color]')) el.addEventListener('input', () => {
		settings.colors = (settings.colors ?? moodOf(settings).swatch).map((c, i) => (i === Number(el.dataset.color) ? el.value : c));
		settings.palette = 'custom';
		save();
		sync();
	});
	// the drop button answers to the press, not the click, and holds for as long as it is held
	const pad = $('[data-do="drop"]');
	const letGo = () => { ears.release(); pad.classList.remove('down'); };
	pad.addEventListener('pointerdown', (e) => { if (e.button) return; pad.setPointerCapture(e.pointerId); ears.press(); pad.classList.add('down'); });
	for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) pad.addEventListener(type, letGo);
	pad.addEventListener('click', (e) => { if (!e.detail) { ears.press(); setTimeout(letGo, 250); } }); // Enter, or a screen reader
	addEventListener('blur', letGo);
	const onKey = (e) => {
		if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
		if (e.target.matches?.('input:not([type="range"], [type="radio"], [type="checkbox"], [type="file"], [type="color"]), select')) { if (e.key === 'Escape') e.target.blur(); return; }
		if (e.key === ' ' || e.key === 'n') e.preventDefault();
		if (e.key === ' ') pad.classList.add('down');
		if (e.key === 'f') fullScreen();
		else if (e.key === 'n') nameInput.select();
		else desk.press(e.key);
	};
	addEventListener('keydown', onKey);
	const onKeyUp = (e) => {
		if (e.key !== ' ') return;
		letGo();
		if (e.target.matches?.('button, [type="color"]')) e.preventDefault(); // or a focused button would fire as well
	};
	addEventListener('keyup', onKeyUp);

	// ---------------------------------------------------------------- meter
	const meter = $('.vd-meter'), moon = $('.vd-moon'), bpm = $('.vd-tempo output'), sure = $('.vd-tempo small');
	const fit = (c) => { const r = c.getBoundingClientRect(), d = devicePixelRatio || 1, w = Math.round(r.width * d), h = Math.round(r.height * d); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } return [c.getContext('2d'), w, h, d]; };
	let raf = 0, tick = 0, wasOpen = false, silent = 0, shaped = '';
	function drawMeters(f) {
		{
			const [g, w, h, d] = fit(meter);
			g.clearRect(0, 0, w, h);
			const n = 48, gap = 2 * d, bw = (w - gap * (n - 1)) / n;
			for (let i = 0; i < n; i++) {
				const v = f.live && f.play ? Math.max(f.spec[Math.floor((i / n) * 122)], f.spec[Math.floor((i / n) * 122) + 1]) : 0;
				g.fillStyle = v > 0.82 ? '#e3bf7a' : '#ece6d9';
				g.globalAlpha = 0.16 + 0.84 * v;
				const bh = Math.max(2 * d, v * h);
				g.fillRect(i * (bw + gap), h - bh, bw, bh);
			}
			g.globalAlpha = 1;
		}
		{
			// the beat as a small eclipse: it flares on the kick, and does what the moon in the scenes does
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
			g.arc(w / 2 - r * 0.78 * f.open, h / 2 + r * 0.94 * f.open, r, 0, 7);
			g.fill();
		}
	}
	function draw() {
		raf = requestAnimationFrame(draw);
		const f = frame();
		tick++;
		if (f.play || f.kick > 0.002 || tick % 12 === 1) drawMeters(f); // with no music there is little to see
		if (tick % 12) return;
		bpm.textContent = Math.round(f.bpm);
		sure.textContent = !f.live || f.quiet ? '' : f.play < 0.05 ? 'No music' : f.drop > 0.35 ? 'Drop' : f.rise ? 'Riser' : f.brk > 0.3 ? 'Breakdown' : f.locked ? 'Locked to the kick' : 'Finding the beat';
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
		cancelAnimationFrame(raf);
		removeEventListener('keydown', onKey);
		removeEventListener('keyup', onKeyUp);
		removeEventListener('blur', letGo);
		removeEventListener('beforeunload', onLeave);
		navigator.mediaDevices?.removeEventListener?.('devicechange', inputs);
		ears.stop();
		stage?.stop();
		document.fonts.removeEventListener('loadingdone', onFonts);
		handles.remove();
		picker.remove();
		if (isOpen()) screen.close();
		delete window.eclipseDesk;
		root.replaceChildren();
	};
}
