// @ts-nocheck
// Extra lines of text laid over the picture (a stage, a set time, a thank you). They are placed like the logos.
import { layoutLogos } from './logos.js';
import { fontOf } from './fonts.js';

export const MAX_TEXTS = 8;
export const TEXT_INKS = [['scene', 'Scene colour'], ['white', 'White']];
const LINE = 1.25; // height of the box round the letters, in font sizes
export const LETTER = 100 / LINE; // and the letters as a share of that box, in percent

let pen = null;
const sizes = new Map();
/** Width to height of a line of text. Forget the answers when a typeface finishes loading. */
function shape(text, font) {
	const key = `${font.style}/${text}`;
	if (!sizes.has(key)) {
		pen ??= document.createElement('canvas').getContext('2d');
		pen.font = font.at(100);
		sizes.set(key, (pen.measureText(text).width + 24) / (100 * LINE));
	}
	return sizes.get(key);
}
export const forgetShapes = () => sizes.clear();

function layoutTexts({ texts, font, fonts, logoMode, logoPlace }, aspect) {
	const placed = logoPlace[logoMode === 'wall' ? 'wall' : 'strip'] ?? {}, face = fontOf(font, fonts);
	return texts.filter((t) => t.text.trim()).map(({ id, text }, i) => {
		const ratio = shape(text.trim(), face), own = placed[id], k = own?.k ?? 1;
		const h = Math.min(0.075, (0.9 * aspect) / ratio) * k, w = (h * ratio) / aspect; // h in screen heights, w in screen widths
		const inside = (v, size) => (size >= 1 ? 0.5 : Math.min(1 - size / 2, Math.max(size / 2, v)));
		return { id, name: text.trim(), k, w, h, x: inside(own?.x ?? 0.5, w), y: inside(own?.y ?? 0.075 + i * 0.085, h) };
	});
}
/** Everything that is laid over the picture and can be moved: the logos, then the texts. */
export const layoutAll = (set, aspect) => [...(set.logoHide ? [] : layoutLogos(set, aspect)), ...layoutTexts(set, aspect)];
