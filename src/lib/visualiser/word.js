// @ts-nocheck
// The name on screen, drawn once into a texture that every scene uses in its own way.
// Red is the letters, green is a soft halo around them.
import { FONTS } from './fonts.js';

export const WORD_W = 2048, WORD_H = 512;

function lines(text) {
	const t = text.trim().replace(/\s+/g, ' ');
	if (t.length < 15 || !t.includes(' ')) return [t];
	// long names break at the space nearest the middle
	let cut = -1;
	for (let i = 0; i < t.length; i++) if (t[i] === ' ' && (cut < 0 || Math.abs(i - t.length / 2) < Math.abs(cut - t.length / 2))) cut = i;
	return [t.slice(0, cut), t.slice(cut + 1)];
}

/** Returns { canvas, width, base }: the share of the texture the letters fill, and how far the last baseline sits below the middle. */
export function drawWord(text, font = FONTS[0]) {
	const c = document.createElement('canvas');
	c.width = WORD_W;
	c.height = WORD_H;
	const g = c.getContext('2d', { willReadFrequently: true });
	g.fillStyle = '#000';
	g.fillRect(0, 0, WORD_W, WORD_H);
	const rows = lines(text);
	if (!rows[0]) return { canvas: c, width: 0, base: 0.25 };
	g.textAlign = 'center';
	g.textBaseline = 'alphabetic';
	// size by the height of the capitals, so narrow and wide faces carry the same weight on the wall
	g.font = font.at(200);
	const widest = Math.max(...rows.map((r) => g.measureText(r).width)) / 200;
	const tall = g.measureText('H').actualBoundingBoxAscent / 200 || 0.72;
	const px = Math.min((rows.length > 1 ? 145 : 245) / tall, (WORD_W * 0.92) / widest);
	g.font = font.at(px);
	const cap = px * tall, gap = cap * 1.45;
	const y0 = WORD_H / 2 + cap / 2 - ((rows.length - 1) * gap) / 2;
	g.globalCompositeOperation = 'lighter';
	const put = (dx) => rows.forEach((r, i) => g.fillText(r, WORD_W / 2 + dx, y0 + i * gap));
	g.fillStyle = '#f00';
	put(0);
	// the halo is a shadow cast from letters parked outside the canvas (works in every browser, unlike filter: blur)
	g.shadowColor = '#0f0';
	g.shadowBlur = 46;
	g.shadowOffsetX = WORD_W * 2;
	put(-WORD_W * 2);
	return { canvas: c, width: Math.max(...rows.map((r) => g.measureText(r).width)) / WORD_W, base: (y0 + (rows.length - 1) * gap - WORD_H / 2) / WORD_H };
}

/** Random points inside the letters, in texture units centred on zero (x -2..2, y -0.5..0.5). */
export function wordPoints(canvas, count) {
	const d = canvas.getContext('2d').getImageData(0, 0, WORD_W, WORD_H).data;
	const inside = [];
	for (let y = 0; y < WORD_H; y += 2) for (let x = 0; x < WORD_W; x += 2) if (d[(y * WORD_W + x) * 4] > 128) inside.push(x, y);
	const out = new Float32Array(count * 2);
	if (!inside.length) return out;
	for (let i = 0; i < count; i++) {
		const k = Math.floor(Math.random() * (inside.length / 2)) * 2;
		out[i * 2] = ((inside[k] + Math.random() * 2) / WORD_W - 0.5) * 4;
		out[i * 2 + 1] = 0.5 - (inside[k + 1] + Math.random() * 2) / WORD_H;
	}
	return out;
}
