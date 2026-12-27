// @ts-nocheck
// Sponsor logos and extra lines of text, laid over the picture as ordinary images and letters. The picture may be drawn
// with fewer pixels to keep up with the music; these are always drawn with every pixel the projector has.
import { dressLogo, onCard } from './logos.js';
import { layoutAll, forgetShapes, LETTER } from './texts.js';
import { fontOf, addFace } from './fonts.js';
import { PALETTES } from './palettes.js';

export function mountLogos(canvas) {
	const doc = canvas.ownerDocument, layer = doc.createElement('div');
	layer.className = 'vl';
	canvas.after(layer);
	const cards = new Map(); // one per logo and colour, and one per text: { el, face, look }
	let drawn = '', wasScene = '';

	function add(logo, ink) {
		const el = doc.createElement('div'), face = doc.createElement('i'), card = { el, face };
		el.className = 'vl-logo';
		el.append(face);
		layer.append(el);
		dressLogo(logo, ink).then((look) => {
			card.look = look;
			if (look.ground) {
				const [w, h] = onCard(logo.ratio);
				el.style.background = look.ground;
				face.style.cssText = `width:${w * 100}%;height:${h * 100}%`;
			} else el.classList.add('bare');
			const picture = `url("${look.src}")`;
			if (look.mask) { face.style.webkitMaskImage = face.style.maskImage = picture; face.dataset.ink = ink; }
			else face.style.backgroundImage = picture;
			drawn = ''; // place it, and let it fade in
		}, () => {});
		return card;
	}
	function addText() {
		const el = doc.createElement('div'), face = doc.createElement('b');
		el.className = 'vl-logo vl-text';
		el.append(face);
		layer.append(el);
		el.clientWidth; // so that it fades in
		return { el, face, look: {} };
	}
	const onFonts = () => { forgetShapes(); drawn = ''; };
	doc.fonts.addEventListener('loadingdone', onFonts);
	function drop(key, card) {
		cards.delete(key);
		card.el.classList.remove('on');
		setTimeout(() => { card.el.remove(); if (card.look?.mask) URL.revokeObjectURL(card.look.src); }, 400);
	}
	/** Called every frame; does nothing until a setting or the shape of the screen changes. */
	function sync(set) {
		const w = layer.clientWidth, h = layer.clientHeight;
		const key = JSON.stringify([w, h, set.logos.map((l) => l.id), set.texts, set.font, set.logoMode, set.logoHide, set.logoInk, set.logoSize, set.logoPlace, set.palette, set.blackout]);
		if (key === drawn || !w || !h) return;
		drawn = key;
		const spots = layoutAll(set, w / h), lines = set.texts.filter((t) => t.text.trim());
		for (const [k, card] of cards) if (!set.logos.some((l) => k === `${l.id}/${set.logoInk}`) && !lines.some((t) => t.id === k)) drop(k, card);
		const place = ({ el, look }, spot) => {
			if (spot) Object.assign(el.style, { left: `${(spot.x - spot.w / 2) * 100}%`, top: `${(spot.y - spot.h / 2) * 100}%`, width: `${spot.w * 100}%`, height: `${spot.h * 100}%` });
			el.classList.toggle('on', !!look && !!spot && !set.blackout);
		};
		for (const logo of set.logos) {
			const k = `${logo.id}/${set.logoInk}`;
			if (!cards.has(k)) cards.set(k, add(logo, set.logoInk));
			place(cards.get(k), spots.find((s) => s.id === logo.id));
		}
		const font = fontOf(set.font, set.fonts);
		if (lines.length) addFace(font, doc).catch(() => {});
		for (const { id, text, ink } of lines) {
			if (!cards.has(id)) cards.set(id, addText());
			const card = cards.get(id);
			card.face.textContent = text.trim();
			card.face.style.font = font.style.replace('1em', `${LETTER}cqh`);
			card.face.dataset.ink = ink;
			place(card, spots.find((s) => s.id === id));
		}
		const scene = (PALETTES.find((p) => p.id === set.palette) ?? PALETTES[0]).colors[1].map((v) => Math.round(255 * Math.min(1, v) ** (1 / 2.2)));
		if (String(scene) !== wasScene) layer.style.setProperty('--scene', `rgb(${(wasScene = String(scene))})`);
	}
	return { sync, remove() { for (const [k, c] of cards) drop(k, c); doc.fonts.removeEventListener('loadingdone', onFonts); layer.remove(); } };
}
