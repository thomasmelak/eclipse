// @ts-nocheck
// Sponsor logos: cleans up whatever file arrives, and lays the set out as a strip or a full-screen wall.
export const MAX_LOGOS = 12;
const BOX_W = 720, BOX_H = 360;

function load(src) {
	return new Promise((done, fail) => {
		const img = new Image();
		img.onload = () => done(img);
		img.onerror = () => fail(new Error('unreadable'));
		img.src = src;
	});
}
const lum = (r, g, b) => (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;

/** Read an image file into { id, name, src }: background removed if it is a flat colour, margins trimmed, sized for a projector. */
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
		return { id: Math.random().toString(36).slice(2), name: file.name.replace(/\.\w+$/, ''), src: out.toDataURL('image/png') };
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

/** Lay the logos out on a transparent canvas shaped like the area they fill. mode: 'strip' or 'wall'. */
export async function drawLogos(logos, { mode, original, aspect }) {
	const imgs = (await Promise.all(logos.map((l) => load(l.src).catch(() => null)))).filter(Boolean);
	const c = document.createElement('canvas');
	c.width = 2048;
	c.height = Math.max(16, Math.round(2048 / aspect));
	const g = c.getContext('2d'), n = imgs.length;
	if (!n) return c;
	g.imageSmoothingQuality = 'high';
	const rows = mode === 'strip' || n <= 3 ? 1 : n <= 8 ? 2 : 3;
	const per = Math.ceil(n / rows), rowH = c.height / rows, pad = original ? 0.16 : 0;
	const cellW = Math.min(c.width / per, mode === 'strip' ? c.height * 4.2 : rowH * 2.4);
	const boxW = cellW * (mode === 'strip' ? 0.74 : 0.68), boxH = rowH * (mode === 'strip' ? 0.92 : 0.42);
	imgs.forEach((img, i) => {
		const row = Math.floor(i / per), inRow = Math.min(per, n - row * per);
		const x = c.width / 2 + ((i % per) - (inRow - 1) / 2) * cellW, y = (row + 0.5) * rowH;
		const w0 = img.naturalWidth, h0 = img.naturalHeight, bw = boxW * (1 - pad), bh = boxH * (1 - pad * 1.6);
		// equal area rather than equal height, so a wide wordmark and a round badge look the same size
		const s = Math.min(bw / w0, bh / h0, Math.sqrt((bw * bh * 0.42) / (w0 * h0)));
		const w = w0 * s, h = h0 * s;
		if (original) {
			// its own colours need a ground they were made for: cream under dark logos, black under light ones
			g.fillStyle = tone(img) < 0.62 ? '#ece6d9' : '#0b0b0a';
			g.beginPath();
			g.roundRect(x - boxW / 2, y - boxH / 2, boxW, boxH, boxH * 0.14);
			g.fill();
		}
		g.drawImage(original ? img : stencil(img), x - w / 2, y - h / 2, w, h);
	});
	return c;
}
