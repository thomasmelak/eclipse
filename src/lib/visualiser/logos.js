// @ts-nocheck
// Sponsor logos: cleans up whatever file arrives, draws it for the picture, and decides where each one sits.
export const MAX_LOGOS = 12;
const BOX_W = 1000, BOX_H = 500;

function load(src) {
	return new Promise((done, fail) => {
		const img = new Image();
		img.onload = () => done(img);
		img.onerror = () => fail(new Error('unreadable'));
		img.src = src;
	});
}
const lum = (r, g, b) => (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;

/** Read an image file into { id, name, ratio, src }: background removed if it is a flat colour, margins trimmed, sized for a projector. */
export async function readLogo(file) {
	const url = URL.createObjectURL(file);
	try {
		const img = await load(url);
		const iw = img.naturalWidth || 600, ih = img.naturalHeight || 300; // an SVG may not say how big it is
		const k = Math.min(1400 / iw, 1400 / ih, /svg/.test(file.type) ? 99 : 1);
		const c = document.createElement('canvas');
		c.width = Math.max(1, Math.round(iw * k));
		c.height = Math.max(1, Math.round(ih * k));
		const g = c.getContext('2d', { willReadFrequently: true });
		g.drawImage(img, 0, 0, c.width, c.height);
		const px = g.getImageData(0, 0, c.width, c.height), d = px.data;
		// four solid corners of one colour mean the logo came on a background
		const at = [0, c.width - 1, (c.height - 1) * c.width, c.height * c.width - 1].map((i) => i * 4);
		const [r0, g0, b0] = d.slice(at[0], at[0] + 3);
		if (at.every((i) => d[i + 3] > 250 && Math.hypot(d[i] - r0, d[i + 1] - g0, d[i + 2] - b0) < 24))
			for (let i = 0; i < d.length; i += 4) {
				const a = Math.min(1, Math.max(0, (Math.hypot(d[i] - r0, d[i + 1] - g0, d[i + 2] - b0) - 14) / 70));
				d[i + 3] = a * 255;
				// take the background back out of soft edges, so no halo is left
				if (a > 0 && a < 1) for (const [j, bg] of [[0, r0], [1, g0], [2, b0]]) d[i + j] = (d[i + j] - bg * (1 - a)) / a;
			}
		let x0 = c.width, y0 = c.height, x1 = -1, y1 = -1;
		for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > 20) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
		if (x1 < 0) throw new Error('empty');
		g.putImageData(px, 0, 0);
		const w = x1 - x0 + 1, h = y1 - y0 + 1, s = Math.min(1, BOX_W / w, BOX_H / h);
		const out = document.createElement('canvas');
		out.width = Math.max(1, Math.round(w * s));
		out.height = Math.max(1, Math.round(h * s));
		const o = out.getContext('2d');
		o.imageSmoothingQuality = 'high';
		o.drawImage(c, x0, y0, w, h, 0, 0, out.width, out.height);
		return { id: Math.random().toString(36).slice(2), name: file.name.replace(/\.\w+$/, ''), ratio: out.width / out.height, src: out.toDataURL('image/png') };
	} finally { URL.revokeObjectURL(url); }
}

/**
 * One colour for every logo. Each separate shape (a badge, a letter) becomes solid ink, and whatever contrasts
 * inside it is cut out, so lettering on a badge survives and a dark name beside a bright icon stays as strong.
 */
function stencil(img) {
	const c = document.createElement('canvas'), w = (c.width = img.naturalWidth), h = (c.height = img.naturalHeight);
	const g = c.getContext('2d', { willReadFrequently: true });
	g.drawImage(img, 0, 0);
	const px = g.getImageData(0, 0, w, h), d = px.data, seen = new Uint8Array(w * h), queue = new Int32Array(w * h);
	const light = (i) => lum(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]);
	for (let start = 0; start < w * h; start++) {
		if (seen[start] || d[start * 4 + 3] < 40) continue;
		let end = 0;
		const tones = new Float32Array(16);
		seen[start] = 1;
		queue[end++] = start;
		for (let k = 0; k < end; k++) {
			const i = queue[k], x = i % w;
			tones[Math.min(15, Math.floor(light(i) * 16))] += d[i * 4 + 3];
			for (const j of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w])
				if (j >= 0 && j < w * h && !seen[j] && d[j * 4 + 3] >= 40) { seen[j] = 1; queue[end++] = j; }
		}
		const main = (tones.indexOf(Math.max(...tones)) + 0.5) / 16;
		for (let k = 0; k < end; k++) {
			const i = queue[k], away = Math.min(1, Math.max(0, (Math.abs(light(i) - main) - 0.12) / 0.4));
			d[i * 4 + 3] *= 1 - 0.9 * away;
		}
	}
	for (let i = 0; i < d.length; i += 4) d[i] = d[i + 1] = d[i + 2] = 255;
	g.putImageData(px, 0, 0);
	return c;
}
function tone(img) {
	const c = document.createElement('canvas');
	c.width = c.height = 48;
	const g = c.getContext('2d', { willReadFrequently: true });
	g.drawImage(img, 0, 0, 48, 48);
	const d = g.getImageData(0, 0, 48, 48).data;
	let s = 0, n = 0;
	for (let i = 0; i < d.length; i += 4) { s += lum(d[i], d[i + 1], d[i + 2]) * d[i + 3]; n += d[i + 3]; }
	return n ? s / n : 1;
}

const CARD = 3.2; // width to height of the card behind a logo in its own colours
/** One logo ready for the picture: a stencil to be tinted, or its own colours on a card. */
export async function drawLogo(logo, original) {
	const img = await load(logo.src);
	if (!original) return stencil(img);
	const c = document.createElement('canvas'), g = c.getContext('2d');
	c.width = 1200;
	c.height = 1200 / CARD;
	// its own colours need a ground they were made for: cream under dark logos, black under light ones
	g.fillStyle = tone(img) < 0.62 ? '#ece6d9' : '#0b0b0a';
	g.beginPath();
	g.roundRect(0, 0, c.width, c.height, c.height * 0.14);
	g.fill();
	const [w, h] = fit(logo.ratio, c.width * 0.84, c.height * 0.74);
	g.imageSmoothingQuality = 'high';
	g.drawImage(img, (c.width - w) / 2, (c.height - h) / 2, w, h);
	return c;
}
/** Equal area rather than equal height, so a wide wordmark and a round badge look the same size. */
function fit(ratio, w, h) {
	const tall = Math.min(w / ratio, h, Math.sqrt((w * h * 0.42) / ratio));
	return [tall * ratio, tall];
}

/**
 * Where every logo sits on a screen of this shape: { id, name, x, y, w, h, k }, centre and size as fractions of the
 * screen, y from the top. A logo that was moved by hand keeps its place; k is how much it was resized.
 */
export function layoutLogos({ logos, logoMode, logoOriginal, logoSize, logoPlace }, aspect) {
	const n = logos.length, wall = logoMode === 'wall', placed = logoPlace[wall ? 'wall' : 'strip'] ?? {};
	const rows = wall ? (n <= 3 ? 1 : n <= 8 ? 2 : 3) : n <= 7 ? 1 : 2, per = Math.ceil(n / rows);
	// lengths here are in screen heights, so the screen is `aspect` wide and 1 tall
	const rowH = wall ? 0.8 / rows : Math.min(0.092, 0.066 * aspect) * logoSize, top = wall ? 0.1 : 0.978 - rows * rowH;
	const cellW = Math.min((aspect * (wall ? 0.84 : 0.92)) / per, rowH * (wall ? 2.4 : 4.2));
	const boxW = cellW * (wall ? Math.min(0.94, 0.68 * logoSize) : 0.74), boxH = rowH * (wall ? Math.min(0.9, 0.42 * logoSize) : 0.92);
	return logos.map(({ id, name, ratio }, i) => {
		const row = Math.floor(i / per), inRow = Math.min(per, n - row * per), own = placed[id], k = own?.k ?? 1;
		const wide = Math.min(boxW, boxH * CARD), [w0, h0] = logoOriginal ? [wide, wide / CARD] : fit(ratio, boxW, boxH);
		const w = (w0 * k) / aspect, h = h0 * k;
		const inside = (v, size) => (size >= 1 ? 0.5 : Math.min(1 - size / 2, Math.max(size / 2, v)));
		return { id, name, k, w, h, x: inside(own?.x ?? 0.5 + (((i % per) - (inRow - 1) / 2) * cellW) / aspect, w), y: inside(own?.y ?? top + (row + 0.5) * rowH, h) };
	});
}
