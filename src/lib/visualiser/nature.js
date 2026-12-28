// @ts-nocheck
// The Langano shore, grown rather than drawn: one acacia generator feeds both the silhouettes around the lake
// and the trees made of sparks.
export function rng(seed) {
	return () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
}
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const unit = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

/**
 * An umbrella thorn, one unit tall: a short trunk that forks low, limbs that lean out and flatten as they reach the
 * crown, and a crown of thin, separate layers. Returns branch pieces [from, to, thickness] and leaf points [x, y, z, size].
 */
export function acacia(seed, spread = 1) {
	const r = rng(seed);
	const branches = [], leaves = [];
	const TOP = 0.93;
	function limb(p, dir, len, w, depth) {
		const steps = 7;
		const bend = (r() - 0.5) * 0.35;
		for (let i = 0; i < steps; i++) {
			// climbing limbs flatten out under the crown, the way these trees do
			const near = Math.min(1, Math.max(0, (p[1] - 0.52) / (TOP - 0.52)));
			dir = unit([dir[0] + (r() - 0.5) * 0.22 - dir[2] * bend * 0.2, dir[1] * (1 - near * 0.3) + 0.035 * (1 - near), dir[2] + (r() - 0.5) * 0.22 + dir[0] * bend * 0.2]);
			const q = add(p, dir, len / steps);
			q[1] = Math.min(q[1], TOP + 0.03);
			const w2 = w * (1 - 0.32 / steps);
			branches.push([p, q, w]);
			p = q;
			w = w2;
		}
		if (depth === 0 || p[1] > TOP) {
			const pads = 2 + Math.floor(r() * 2);
			for (let k = 0; k < pads; k++) {
				const c = [p[0] + (r() - 0.5) * 0.12, p[1] + 0.012 + r() * 0.035, p[2] + (r() - 0.5) * 0.12];
				const wide = 0.055 + r() * 0.07;
				const n = 46;
				for (let i = 0; i < n; i++) {
					const a = r() * 6.283, d = Math.sqrt(r()) * wide;
					// flat underneath, domed on top
					leaves.push([c[0] + Math.cos(a) * d, c[1] + r() * 0.03 * (1 - (d / wide) ** 2) - 0.003, c[2] + Math.sin(a) * d, 0.5 + r()]);
				}
			}
			return;
		}
		const forks = depth > 3 ? 3 : r() < 0.35 ? 3 : 2;
		const turn = r() * 6.283;
		for (let i = 0; i < forks; i++) {
			const a = turn + (i / forks) * 6.283 + (r() - 0.5) * 0.7;
			const out = (depth > 3 ? 0.62 : 0.55) * spread * (0.75 + r() * 0.5);
			limb(p, unit([dir[0] + Math.cos(a) * out, dir[1] + 0.12, dir[2] + Math.sin(a) * out]), len * (0.72 + r() * 0.16), w * (forks === 3 ? 0.62 : 0.7), depth - 1);
		}
	}
	const lean = (r() - 0.5) * 0.3;
	limb([0, -0.02, 0], unit([lean, 1, (r() - 0.5) * 0.2]), 0.27, 0.03, 4);
	return { branches, leaves };
}

/** Paint the near shore as a mask: red is the silhouette, green is lantern light. A few thousand strokes, so it is
 *  painted in pieces: it stops after each one, and hands over the canvas at the end. */
export function* paintShore(width = 2048) {
	const c = document.createElement('canvas');
	const H = width / 2; // the texture is two screen-heights wide and one high
	c.width = width;
	c.height = H;
	const g = c.getContext('2d');
	g.fillStyle = '#000';
	g.fillRect(0, 0, width, H);
	g.globalCompositeOperation = 'lighter'; // each channel is its own layer
	const r = rng(41);
	const ground = (x) => {
		const u = x / width;
		const side = Math.abs(u - 0.5) * 2;
		return H * (0.985 - 0.085 * side ** 1.7 - 0.012 * Math.sin(u * 21) * side - 0.006 * Math.sin(u * 57 + 2));
	};
	g.fillStyle = '#f00';
	g.beginPath();
	g.moveTo(0, H);
	for (let x = 0; x <= width; x += 4) g.lineTo(x, ground(x) + (r() - 0.5) * 1.6);
	g.lineTo(width, H);
	g.fill();
	// dry grass along the bank
	g.strokeStyle = '#f00';
	for (let i = 0; i < 2600; i++) {
		const x = r() * width, side = Math.abs(x / width - 0.5) * 2;
		const h = (3 + r() * 13) * (0.35 + side) * (width / 2048), lean = (r() - 0.4) * h * 0.8;
		g.lineWidth = (0.6 + r() * 0.8) * (width / 2048);
		g.beginPath();
		g.moveTo(x, ground(x) + 2);
		g.quadraticCurveTo(x + lean * 0.3, ground(x) - h * 0.6, x + lean, ground(x) - h);
		g.stroke();
		if (i % 400 === 0) yield;
	}
	const S = width / 2048;
	function* tree(x, size, seed, spread, flip = 1) {
		const t = acacia(seed, spread), y0 = ground(x) + 6 * S, s = size * H;
		const px = (p) => [x + p[0] * s * flip, y0 - p[1] * s];
		g.lineCap = 'round';
		for (const [a, b, w] of t.branches) {
			g.lineWidth = Math.max(0.9 * S, w * s * (size > 0.5 ? 1.1 : 1.6));
			g.beginPath();
			g.moveTo(...px(a));
			g.lineTo(...px(b));
			g.stroke();
		}
		yield;
		g.fillStyle = '#f00';
		let n = 0;
		const each = size > 0.5 ? 4 : 2; // the near trees carry more, finer leaves
		for (const l of t.leaves) {
			if (++n % 200 === 0) yield;
			const [lx, ly] = px(l);
			for (let i = 0; i < each; i++) {
				g.beginPath();
				g.ellipse(lx + (r() - 0.5) * 16 * S * size, ly + (r() - 0.5) * 6 * S * size, (1.1 + 1.2 * l[3]) * S, (0.6 + 0.6 * l[3]) * S, (r() - 0.5) * 1.4, 0, 6.283);
				g.fill();
			}
		}
	}
	function tent(x, w, lit) {
		const y = ground(x) + 5 * S, h = w * 0.58;
		const shape = () => {
			g.beginPath();
			g.moveTo(x - w * 0.62, y);
			g.quadraticCurveTo(x - w * 0.2, y - h * 0.5, x, y - h);
			g.quadraticCurveTo(x + w * 0.24, y - h * 0.5, x + w * 0.7, y);
			g.closePath();
		};
		g.fillStyle = '#f00';
		shape();
		g.fill();
		g.lineWidth = 1.2 * S;
		for (const [ex, k] of [[-0.95, 0.9], [1.05, 0.9]]) { g.beginPath(); g.moveTo(x, y - h * k); g.lineTo(x + w * ex, y + 2); g.stroke(); }
		if (!lit) return;
		// a lamp inside, warm through the canvas and brightest at the door
		g.save();
		shape();
		g.clip();
		const glow = g.createRadialGradient(x - w * 0.05, y - h * 0.18, 0, x - w * 0.05, y - h * 0.18, w * 0.62);
		glow.addColorStop(0, `rgba(0,255,0,${0.75 * lit})`);
		glow.addColorStop(0.45, `rgba(0,255,0,${0.3 * lit})`);
		glow.addColorStop(1, 'rgba(0,255,0,0.03)');
		g.fillStyle = glow;
		g.fillRect(x - w, y - h, w * 2, h);
		g.restore();
	}
	yield* tree(width * 0.085, 0.8, 11, 1.15);
	yield* tree(width * 0.235, 0.36, 23, 1.2, -1);
	yield* tree(width * 0.94, 0.62, 37, 1.2, -1);
	yield* tree(width * 0.83, 0.31, 52, 1.15);
	tent(width * 0.165, 92 * S, 0.9);
	tent(width * 0.29, 60 * S, 0.7);
	tent(width * 0.775, 66 * S, 0.8);
	tent(width * 0.885, 98 * S, 1);
	return c;
}
