// @ts-nocheck
// Handles over a live picture: drag a logo or a line of text to move it, pull its corner to resize it, line several up at once.
import { layoutAll } from './texts.js';

const SNAP = 7; // pixels
/** box covers the picture exactly. settings() returns the live settings; onchange(done) is called as they are edited. */
export function mountHandles(box, { settings, onchange }) {
	const layer = document.createElement('div');
	layer.className = 'vh';
	const across = document.createElement('i'), down = document.createElement('i');
	across.className = 'vh-line across';
	down.className = 'vh-line down';
	across.hidden = down.hidden = true;
	layer.append(across, down);
	box.append(layer);

	const items = new Map(), picked = new Set(); // shift-click picks several, for lining up
	let spots = [], aspect = 16 / 9, held = null;
	const mode = () => (settings().logoMode === 'wall' ? 'wall' : 'strip');
	function sync() {
		const s = settings(), r = layer.getBoundingClientRect();
		if (r.width > 1 && r.height > 1) aspect = r.width / r.height;
		spots = s.blackout ? [] : layoutAll(s, aspect);
		for (const [id, el] of items) if (!spots.some((p) => p.id === id)) { el.remove(); items.delete(id); picked.delete(id); }
		for (const p of spots) {
			let el = items.get(p.id);
			if (!el) {
				el = document.createElement('div');
				el.className = 'vh-item';
				el.tabIndex = 0;
				el.dataset.id = p.id;
				el.setAttribute('role', 'group');
				el.append(Object.assign(document.createElement('i'), { className: 'vh-grip' }));
				items.set(p.id, el);
				layer.append(el);
			}
			el.setAttribute('aria-label', `${p.name}. Arrow keys move it, plus and minus resize it.`);
			el.style.cssText = `left:${(p.x - p.w / 2) * 100}%;top:${(p.y - p.h / 2) * 100}%;width:${p.w * 100}%;height:${p.h * 100}%`;
			el.classList.toggle('picked', picked.has(p.id));
		}
	}
	/** Line up the picked ones, or all of them: left, centre, right, top, middle, bottom, or 'across' and 'down' for equal gaps. */
	function arrange(how) {
		const some = spots.filter((p) => picked.has(p.id)), list = some.length > 1 ? some : spots;
		if (list.length < 2) return;
		const [v, size] = ['left', 'centre', 'right', 'across'].includes(how) ? ['x', 'w'] : ['y', 'h'];
		const from = Math.min(...list.map((p) => p[v] - p[size] / 2)), to = Math.max(...list.map((p) => p[v] + p[size] / 2)), at = new Map();
		if (how === 'across' || how === 'down') {
			const line = [...list].sort((a, b) => a[v] - b[v]), full = line.reduce((s, p) => s + p[size], 0), n = line.length - 1;
			let gap = (to - from - full) / n, edge = from;
			// too close together to have a gap: open one up, as far as the screen allows
			if (gap < 0.02) {
				gap = Math.min(0.02, (0.96 - full) / n);
				edge = Math.max(0.02, Math.min((from + to - full - gap * n) / 2, 0.98 - full - gap * n));
			}
			for (const p of line) { at.set(p.id, edge + p[size] / 2); edge += p[size] + gap; }
		} else for (const p of list) at.set(p.id, how === 'left' || how === 'top' ? from + p[size] / 2 : how === 'right' || how === 'bottom' ? to - p[size] / 2 : (from + to) / 2);
		const s = settings(), all = { ...s.logoPlace[mode()] };
		// everything is pinned where it is, so the ones that were never moved don't shift later
		for (const p of list) all[p.id] = { x: p.x, y: p.y, k: p.k, [v]: at.get(p.id) };
		s.logoPlace = { ...s.logoPlace, [mode()]: all };
		sync();
		onchange(true);
	}
	function put(id, place, done) {
		const s = settings(), all = { ...s.logoPlace[mode()] };
		if (place) all[id] = place;
		else delete all[id];
		s.logoPlace = { ...s.logoPlace, [mode()]: all };
		sync();
		onchange(done);
	}
	/** Pull a centre onto the middle of the picture, or into line with another logo. */
	function snap(v, lines, span, guide, side) {
		const hit = lines.reduce((a, b) => (Math.abs(b - v) < Math.abs(a - v) ? b : a), 0.5);
		const on = Math.abs(hit - v) * span < SNAP;
		guide.hidden = !on;
		guide.style[side] = `${hit * 100}%`;
		return on ? hit : v;
	}
	function onDown(e) {
		const el = e.target.closest('.vh-item');
		if (!el || e.button) return;
		e.preventDefault();
		if (e.shiftKey) { if (!picked.delete(el.dataset.id)) picked.add(el.dataset.id); }
		else if (!picked.has(el.dataset.id)) picked.clear();
		sync();
		el.focus({ preventScroll: true });
		const p = spots.find((q) => q.id === el.dataset.id);
		held = { el, p, sx: e.clientX, sy: e.clientY, size: e.target.className === 'vh-grip', moved: false };
		el.setPointerCapture(e.pointerId);
		el.classList.add('held');
	}
	function onMove(e) {
		if (!held) return;
		const r = layer.getBoundingClientRect(), { p } = held, dx = (e.clientX - held.sx) / r.width, dy = (e.clientY - held.sy) / r.height;
		if (!held.moved && Math.hypot(e.clientX - held.sx, e.clientY - held.sy) < 3) return;
		held.moved = true;
		if (held.size) {
			// the opposite corner stays where it is
			const left = p.x - p.w / 2, top = p.y - p.h / 2;
			const most = Math.min((1 - left) / p.w, (1 - top) / p.h), least = Math.min(1, 0.02 / p.h);
			const f = Math.max(least, Math.min(most, Math.max((p.w + dx) / p.w, (p.h + dy) / p.h)));
			put(p.id, { x: left + (p.w * f) / 2, y: top + (p.h * f) / 2, k: p.k * f });
		} else {
			const rest = spots.filter((q) => q.id !== p.id);
			const x = snap(p.x + dx, rest.map((q) => q.x), r.width, down, 'left'), y = snap(p.y + dy, rest.map((q) => q.y), r.height, across, 'top');
			put(p.id, { x, y, k: p.k });
		}
	}
	function onUp() {
		if (!held) return;
		held.el.classList.remove('held');
		across.hidden = down.hidden = true;
		if (held.moved) onchange(true);
		held = null;
	}
	function onKey(e) {
		const p = spots.find((q) => q.id === e.target.dataset?.id);
		if (!p || e.metaKey || e.ctrlKey || e.altKey) return;
		const step = e.shiftKey ? 0.04 : 0.005, go = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
		const grow = { '+': 1.05, '=': 1.05, '-': 1 / 1.05 }[e.key];
		if (e.key === 'Escape') return e.target.blur();
		if (!go && !grow) return;
		e.preventDefault();
		e.stopPropagation();
		put(p.id, { x: p.x + (go?.[0] ?? 0), y: p.y + (go?.[1] ?? 0), k: Math.max(0.2, Math.min(12, p.k * (grow ?? 1))) }, true);
	}
	// double-click sends a logo back to its place in the line
	const onDouble = (e) => { const el = e.target.closest('.vh-item'); if (el) { e.stopPropagation(); put(el.dataset.id, null, true); } };
	layer.addEventListener('pointerdown', onDown);
	layer.addEventListener('pointermove', onMove);
	layer.addEventListener('pointerup', onUp);
	layer.addEventListener('pointercancel', onUp);
	layer.addEventListener('keydown', onKey);
	layer.addEventListener('dblclick', onDouble);
	const onAway = (e) => { if (picked.size && box.contains(e.target) && !e.target.closest('.vh-item')) { picked.clear(); sync(); } }; // a click on the picture itself lets them go
	document.addEventListener('pointerdown', onAway);
	const watch = new ResizeObserver(sync);
	watch.observe(layer);
	return {
		sync, arrange,
		/** Has anything been moved in the layout on screen? */
		moved: () => Object.keys(settings().logoPlace[mode()] ?? {}).length > 0,
		reset() { const s = settings(); s.logoPlace = { ...s.logoPlace, [mode()]: {} }; sync(); onchange(true); },
		remove() { watch.disconnect(); document.removeEventListener('pointerdown', onAway); layer.remove(); }
	};
}
