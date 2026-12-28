// @ts-nocheck
// Runs a renderer on a canvas at the screen's own pace, and lowers the resolution if the machine can't keep up.
import { createRenderer } from './renderer.js';
import { mountLogos } from './logo-layer.js';

const MAX_W = 2560, MAX_SCREEN = 3840; // the scenes, and the last pass that lays them on the screen
/** frame(dt) returns the numbers to draw; settings() returns the current settings. */
export function createStage(canvas, { frame, settings, small = false, fps = 0, onscale } = {}) {
	const R = createRenderer(canvas, { small }), logos = mountLogos(canvas);
	const view = canvas.ownerDocument.defaultView; // a canvas in another window ticks with that window
	let up = false, scale = R.slow ? 0.5 : 1, last = 0, raf = 0, slow = 0, counted = 0, running = true, warming = true, late = 0, early = 0, patience = 6;
	let pace = 16.7, full = 0; // milliseconds a frame should take, and what it took at full resolution
	const fit = () => {
		const r = canvas.getBoundingClientRect();
		const dpr = Math.min(view.devicePixelRatio || 1, small ? 1.5 : 2);
		const w = Math.min(MAX_SCREEN, Math.round(r.width * dpr));
		if (r.width > 1) R.size(w, Math.max(2, Math.round((w * r.height) / r.width)), Math.min(1, MAX_W / w) * scale);
	};
	/** Resolves when the first picture can be drawn. The other scenes follow behind it. */
	const ready = R.prepare(settings().scene).then(() => {
		up = true;
		R.warm().catch(console.warn).finally(() => { warming = false; counted = slow = 0; });
	});
	const watch = new view.ResizeObserver(fit);
	watch.observe(canvas);
	fit();
	function loop(ms) {
		raf = view.requestAnimationFrame(loop);
		if (!running || !up) return;
		const t = ms / 1000, gap = t - last;
		if (fps && gap < 1 / fps - 0.004) return;
		last = t;
		const set = settings(), f = frame(Math.min(0.1, Math.max(0.001, gap)));
		// while music plays a late frame must not make it jump, but a change made in silence may take the time it took
		const drawn = R.render(f, set, Math.min(f.play || gap > 2 ? 0.1 : 0.5, Math.max(0.001, gap)));
		logos.sync(set);
		if (small || warming || !drawn || gap > 0.5) return;
		// Three seconds of missed frames in a row: draw fewer pixels. A stutter while scenes load or a window moves is not
		// a reason to. When it has run smoothly for a while, try more pixels again, waiting longer each time that fails.
		// Some projectors only show 30 pictures a second: if fewer pixels change nothing, that is its pace, so give them all back.
		counted++;
		slow += gap;
		if (counted < 90) return;
		const ms_ = (slow / 90) * 1000;
		counted = slow = 0;
		late = ms_ > pace * 1.26 ? late + 1 : 0;
		early = ms_ < pace * 1.1 ? early + 1 : 0;
		if (late >= 2 && scale > 0.5) {
			late = 0;
			if (scale === 1) full = ms_;
			if (scale < 0.68 && ms_ > full * 0.93) {
				pace = ms_;
				scale = 1;
			} else {
				patience = Math.min(240, patience * 2);
				scale = Math.max(0.5, scale * (ms_ > 34 ? 0.72 : 0.86));
			}
		} else if (early >= patience && scale < 1) {
			scale = Math.min(1, scale / 0.86);
			early = 0;
		} else return;
		fit();
		onscale?.(scale);
	}
	raf = view.requestAnimationFrame(loop);
	return {
		renderer: R, ready,
		pause(v) { running = !v; },
		stop() { view.cancelAnimationFrame(raf); watch.disconnect(); logos.remove(); R.dispose(); }
	};
}
