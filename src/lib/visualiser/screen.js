// @ts-nocheck
// The projector window: nothing but the picture. It takes its sound and settings from the controls window that opened it.
import { createStage } from './stage.js';
import { createListener } from './listener.js';
import { DEFAULTS } from './renderer.js';

export function mountScreen(root, { deskUrl = '../' } = {}) {
	root.innerHTML = `<div class="vs"><canvas></canvas><p class="vs-hint" role="status"></p></div>`;
	const box = root.querySelector('.vs'), hint = root.querySelector('.vs-hint');
	const alone = createListener(); // with no controls there is no music, so the picture stands still
	let last = { ...DEFAULTS, auto: 0 }, known = null, stage = null, lock = null, timer = 0;

	function desk() {
		try {
			const d = window.opener && !window.opener.closed ? window.opener.eclipseDesk : null;
			if (d && d !== known) { known = d; d.attach(window); }
			return d;
		} catch { return null; }
	}
	const settings = () => { const d = desk(); if (d) last = { ...d.settings }; return last; };
	const frame = () => (desk() ?? { frame: alone.read }).frame();

	const full = () => document.fullscreenElement ?? document.webkitFullscreenElement;
	// the window may also have been made full screen by the system (the green button on a Mac, F11 on Windows), which the page is not told about
	const bySystem = matchMedia('(display-mode: fullscreen)');
	const fills = () => !!full() || bySystem.matches || (outerWidth >= window.screen.width - 2 && (outerHeight > window.screen.availHeight + 2 || innerHeight >= window.screen.height - 2));
	async function goFull() {
		try { await (document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }) ?? document.documentElement.webkitRequestFullscreen?.()); }
		catch { desk()?.fullscreenRefused(); }
	}
	const leaveFull = () => (document.exitFullscreen ?? document.webkitExitFullscreen)?.call(document);
	function show(ms = 3000) {
		box.classList.add('awake');
		clearTimeout(timer);
		timer = setTimeout(() => box.classList.remove('awake'), ms);
		if (!window.opener) hint.innerHTML = `This is the projector window. <a href="${deskUrl}">Open the controls</a> to run it.`;
		else hint.textContent = fills() ? '' : 'Drag this window to the projector, then double-click to fill the screen.';
	}
	const onMessage = (e) => { if (e.origin === location.origin && e.data === 'eclipse:fullscreen') full() ? leaveFull() : goFull(); };
	const onKey = (e) => {
		if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
		if (e.key === 'f') full() ? leaveFull() : goFull();
		else desk()?.press(e.key);
	};
	const onKeyUp = (e) => desk()?.release(e.key);
	const letGo = () => desk()?.release(' ');
	const onDouble = () => (full() ? leaveFull() : goFull());
	const onMove = () => show();
	const onFull = () => { box.classList.remove('awake'); if (window.opener && fills()) hint.textContent = ''; };
	const onResize = () => { if (window.opener && fills()) hint.textContent = ''; };
	// keep the projector from going to sleep mid-set
	const stayAwake = async () => { if (document.visibilityState === 'visible') try { lock = await navigator.wakeLock?.request('screen'); } catch { /* not supported or low battery */ } };

	addEventListener('message', onMessage);
	addEventListener('keydown', onKey);
	addEventListener('keyup', onKeyUp);
	addEventListener('blur', letGo);
	addEventListener('pointermove', onMove);
	box.addEventListener('dblclick', onDouble);
	document.addEventListener('fullscreenchange', onFull);
	bySystem.addEventListener('change', onFull);
	addEventListener('resize', onResize);
	document.addEventListener('visibilitychange', stayAwake);
	stayAwake();
	show(7000);
	const sorry = (err) => {
		console.warn(err);
		box.classList.add('awake', 'stuck');
		hint.textContent = "The visualiser needs WebGL2. Turn on hardware acceleration in the browser's settings, then reload.";
	};
	try {
		stage = createStage(root.querySelector('canvas'), { frame, settings });
		stage.ready.catch(sorry);
	} catch (err) { sorry(err); }
	return () => {
		stage?.stop();
		lock?.release();
		removeEventListener('message', onMessage);
		removeEventListener('keydown', onKey);
		removeEventListener('keyup', onKeyUp);
		removeEventListener('blur', letGo);
		removeEventListener('pointermove', onMove);
		document.removeEventListener('fullscreenchange', onFull);
		bySystem.removeEventListener('change', onFull);
		removeEventListener('resize', onResize);
		document.removeEventListener('visibilitychange', stayAwake);
		root.replaceChildren();
	};
}
