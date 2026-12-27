// @ts-nocheck
// The projector window: nothing but the picture. It takes its sound and settings from the controls window that opened it.
import { createStage } from './stage.js';
import { createListener } from './listener.js';
import { DEFAULTS } from './renderer.js';

export function mountScreen(root, { deskUrl = '../' } = {}) {
	root.innerHTML = `<div class="vs"><canvas></canvas><p class="vs-hint" role="status"></p></div>`;
	const box = root.querySelector('.vs'), hint = root.querySelector('.vs-hint');
	const alone = createListener(); // with no controls it drifts quietly instead of going dark
	let last = { ...DEFAULTS, auto: 0 }, known = null, stage = null, gone = false, lock = null, timer = 0;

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
		else hint.textContent = full() ? '' : 'Drag this window to the projector, then double-click to fill the screen.';
	}
	const onMessage = (e) => { if (e.origin === location.origin && e.data === 'eclipse:fullscreen') full() ? leaveFull() : goFull(); };
	const onKey = (e) => {
		if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
		if (e.key === 'f') full() ? leaveFull() : goFull();
		else desk()?.press(e.key);
	};
	const onDouble = () => (full() ? leaveFull() : goFull());
	const onMove = () => show();
	const onFull = () => { box.classList.remove('awake'); };
	// keep the projector from going to sleep mid-set
	const stayAwake = async () => { if (document.visibilityState === 'visible') try { lock = await navigator.wakeLock?.request('screen'); } catch { /* not supported or low battery */ } };

	addEventListener('message', onMessage);
	addEventListener('keydown', onKey);
	addEventListener('pointermove', onMove);
	box.addEventListener('dblclick', onDouble);
	document.addEventListener('fullscreenchange', onFull);
	document.addEventListener('visibilitychange', stayAwake);
	stayAwake();
	show(7000);
	(async () => {
		try { await Promise.race([document.fonts.load('500 100px Unbounded'), new Promise((r) => setTimeout(r, 1500))]); } catch { /* falls back to the system font */ }
		if (gone) return;
		try { stage = createStage(root.querySelector('canvas'), { frame, settings }); }
		catch (err) {
			console.warn(err);
			box.classList.add('awake', 'stuck');
			hint.textContent = "The visualiser needs WebGL2. Turn on hardware acceleration in the browser's settings, then reload.";
		}
	})();
	return () => {
		gone = true;
		stage?.stop();
		lock?.release();
		removeEventListener('message', onMessage);
		removeEventListener('keydown', onKey);
		removeEventListener('pointermove', onMove);
		document.removeEventListener('fullscreenchange', onFull);
		document.removeEventListener('visibilitychange', stayAwake);
		root.replaceChildren();
	};
}
