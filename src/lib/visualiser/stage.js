// @ts-nocheck
// Runs a renderer on a canvas at the screen's own pace, and lowers the resolution if the machine can't keep up.
import { createRenderer } from './renderer.js';

const MAX_W = 2560;
/** frame(dt) returns the numbers to draw; settings() returns the current settings. */
export function createStage(canvas, { frame, settings, small = false, fps = 0, onscale } = {}) {
	const R = createRenderer(canvas, { small });
	const view = canvas.ownerDocument.defaultView; // a canvas in another window ticks with that window
	let scale = 1, last = 0, raf = 0, slow = 0, counted = 0, running = true;
	const fit = () => {
		const r = canvas.getBoundingClientRect();
		const dpr = Math.min(view.devicePixelRatio || 1, small ? 1.5 : 2);
		const w = Math.min(MAX_W, r.width * dpr) * scale;
		if (r.width > 1) R.size(Math.max(2, Math.round(w)), Math.max(2, Math.round((w * r.height) / r.width)));
	};
	R.warm();
	const watch = new view.ResizeObserver(fit);
	watch.observe(canvas);
	fit();
	function loop(ms) {
		raf = view.requestAnimationFrame(loop);
		if (!running) return;
		const t = ms / 1000, gap = t - last;
		if (fps && gap < 1 / fps - 0.004) return;
		last = t;
		const dt = Math.min(0.1, Math.max(0.001, gap));
		R.render(frame(dt), settings(), dt);
		if (small || gap > 0.5) return;
		// after a second and a half of missed frames, draw fewer pixels
		counted++;
		slow += gap;
		if (counted === 90) {
			const ms_ = (slow / 90) * 1000;
			if (ms_ > 21 && scale > 0.4) { scale *= ms_ > 34 ? 0.7 : 0.85; fit(); onscale?.(scale); }
			counted = slow = 0;
		}
	}
	raf = view.requestAnimationFrame(loop);
	return {
		renderer: R,
		pause(v) { running = !v; },
		stop() { view.cancelAnimationFrame(raf); watch.disconnect(); R.dispose(); }
	};
}
