// @ts-nocheck
// The font dropdown. Every typeface is shown in its own lettering, spelling the primary text when there is one.
// Besides the festival's own set it offers the fonts installed on this computer, and font files.
import { FONTS, fontOf, ownFont, addFace, readFont } from './fonts.js';

const KEEP = 8; // how many of the crew's own fonts stay in the list
/** own is the saved list of the crew's own fonts. onpick(id, own) gets the choice and the new list. */
export function mountFontPicker(host, { value, own = [], label = 'Font', sample = () => '', onpick }) {
	const uid = `vf-${Math.random().toString(36).slice(2, 7)}`;
	host.classList.add('vf');
	host.innerHTML = `<button type="button" class="vf-open" aria-haspopup="listbox" aria-expanded="false"><span></span></button>
	<div class="vf-pop" popover="auto">
		<div class="vf-find" hidden><button type="button" class="vf-back" aria-label="Back to the festival's fonts">←</button><input type="search" placeholder="Search your fonts" aria-label="Search your fonts" role="combobox" aria-expanded="true" aria-controls="${uid}" autocomplete="off" spellcheck="false"></div>
		<div class="vf-list" id="${uid}" role="listbox" aria-label="${label}" tabindex="0"></div>
		<p class="vf-note" role="status"></p>
		<div class="vf-more"><button type="button" class="vf-local">Fonts on this computer</button><label>Add a font file<input type="file" accept=".ttf,.otf,.woff,.woff2"></label></div>
	</div>`;
	const $ = (s) => host.querySelector(s);
	const button = $('.vf-open'), pop = $('.vf-pop'), list = $('.vf-list'), find = $('.vf-find'), search = find.querySelector('input'), note = $('.vf-note'), more = $('.vf-more'), file = more.querySelector('input');
	let now = value, at = 0, rows = [], installed = null, closedAt = -1e3;

	function paint() {
		const f = fontOf(now, own), face = button.firstChild;
		face.textContent = f.name;
		button.title = f.name;
		button.setAttribute('aria-label', `${label}: ${f.name}`);
		addFace(f).catch(() => {}).then(() => { if (now === f.id || !f.src) face.style.font = f.style; });
	}
	// a face is only fetched once its row is in view: a designer's computer can hold thousands
	const seen = new IntersectionObserver((entries) => {
		for (const { isIntersecting, target } of entries) if (isIntersecting) {
			seen.unobserve(target);
			const f = ownFont(rows[target.dataset.i]);
			addFace(f).then(() => (target.firstChild.style.font = f.style), () => {});
		}
	}, { root: list, rootMargin: '200px' });
	function fill(fonts) {
		rows = fonts;
		seen.disconnect();
		const text = sample().trim();
		list.replaceChildren(...fonts.map((f, i) => {
			const row = document.createElement('div'), face = document.createElement('b'), name = document.createElement('small');
			const mine = f.local || f.data;
			face.textContent = text || f.name;
			name.textContent = text || mine ? f.name : '';
			if (!mine) face.style.font = f.style;
			row.append(face, name);
			row.id = `${uid}-${i}`;
			row.dataset.i = i;
			row.setAttribute('role', 'option');
			row.setAttribute('aria-label', f.name);
			row.setAttribute('aria-selected', String(f.id === now));
			if (mine) seen.observe(row);
			return row;
		}));
		point(Math.max(0, fonts.findIndex((f) => f.id === now)));
	}
	function point(i, scroll = true) {
		if (!rows.length) return;
		list.children[at]?.classList.remove('at');
		at = (i + rows.length) % rows.length;
		const row = list.children[at];
		row.classList.add('at');
		for (const el of [list, search]) el.setAttribute('aria-activedescendant', row.id);
		if (scroll) row.scrollIntoView({ block: 'nearest' });
	}
	function place() {
		const b = button.getBoundingClientRect(), w = Math.min(innerWidth - 16, Math.max(b.width, 320));
		const below = innerHeight - b.bottom - 14, above = b.top - 14, up = below < 380 && above > below;
		Object.assign(pop.style, {
			width: `${w}px`, left: `${Math.max(8, b.left + w > innerWidth - 20 ? b.right - w : b.left)}px`, maxHeight: `${Math.min(520, up ? above : below)}px`,
			top: up ? 'auto' : `${b.bottom + 6}px`, bottom: up ? `${innerHeight - b.top + 6}px` : 'auto'
		});
	}
	function home() {
		find.hidden = true;
		more.hidden = false;
		note.textContent = '';
		fill([...FONTS, ...own]);
		list.focus({ preventScroll: true });
	}
	function show() {
		pop.showPopover();
		place();
		home();
	}
	function choose(f) {
		if (f.local || f.data) own = [f, ...own.filter((o) => o.id !== f.id)].slice(0, KEEP);
		now = f.id;
		pop.hidePopover();
		button.focus();
		paint();
		onpick(now, own);
	}
	async function local() {
		const sorry = 'This browser keeps its list of fonts private. Add a font file instead.';
		if (!window.queryLocalFonts) { note.textContent = sorry; return; }
		if (!installed?.length) {
			note.textContent = 'Allow this page to see your fonts…';
			try {
				installed = (await window.queryLocalFonts()).filter((f) => !f.family.startsWith('.')).map((f) => ({ id: `local ${f.postscriptName}`, name: f.fullName, local: f.postscriptName }))
					.sort((a, b) => a.name.localeCompare(b.name));
			} catch { installed = null; }
			if (!installed?.length) { note.textContent = sorry; return; }
		}
		note.textContent = '';
		find.hidden = false;
		more.hidden = true;
		search.value = '';
		fill(installed);
		search.focus();
	}
	search.addEventListener('input', () => {
		const words = search.value.toLowerCase().split(/\s+/);
		at = 0;
		fill(installed.filter((f) => words.every((w) => f.name.toLowerCase().includes(w))));
		point(0);
		note.textContent = rows.length ? '' : `No font on this computer is called “${search.value.trim()}”.`;
	});
	$('.vf-back').addEventListener('click', home);
	$('.vf-local').addEventListener('click', local);
	file.addEventListener('change', async () => {
		const [f] = file.files;
		file.value = '';
		if (!f) return;
		try { choose(await readFont(f)); } catch { note.textContent = `Couldn't read ${f.name}. Use a TTF, OTF or WOFF file.`; }
	});

	// pressing the button while the list is open has already closed it by the time the click arrives
	button.addEventListener('click', () => { if (performance.now() - closedAt > 250) show(); });
	button.addEventListener('keydown', (e) => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); e.stopPropagation(); show(); } });
	pop.addEventListener('toggle', (e) => {
		button.setAttribute('aria-expanded', String(e.newState === 'open'));
		if (e.newState !== 'open') closedAt = performance.now();
	});
	list.addEventListener('pointermove', (e) => { const row = e.target.closest('[role="option"]'); if (row && Number(row.dataset.i) !== at) point(Number(row.dataset.i), false); });
	list.addEventListener('click', (e) => { const row = e.target.closest('[role="option"]'); if (row) choose(rows[row.dataset.i]); });
	pop.addEventListener('keydown', (e) => {
		e.stopPropagation(); // the dropdown has the keyboard while it is open
		if (e.target !== list && e.target !== search) return;
		const to = { ArrowDown: at + 1, ArrowUp: at - 1 }[e.key] ?? (e.target === list ? { Home: 0, End: rows.length - 1 }[e.key] : undefined);
		if (to !== undefined) { e.preventDefault(); point(to); }
		else if (rows.length && (e.key === 'Enter' || (e.key === ' ' && e.target === list))) { e.preventDefault(); choose(rows[at]); }
		else if (e.target === list && e.key.length === 1) {
			const starts = (f) => f.name.toLowerCase().startsWith(e.key.toLowerCase());
			const i = rows.findIndex((f, j) => j > at && starts(f)), first = rows.findIndex(starts);
			if (first >= 0) point(i >= 0 ? i : first);
		}
	});
	const onSize = () => { if (pop.matches(':popover-open')) place(); };
	addEventListener('resize', onSize);
	paint();
	return {
		set(id) { now = id; paint(); },
		remove() { removeEventListener('resize', onSize); seen.disconnect(); }
	};
}
