// Draws the small picture of each scene that the visualiser's controls show: src/lib/visualiser/stills.
// They are ready-made so that opening the page does not have to draw them all. Run this again when a scene changes.
// Needs Playwright, which the site itself does not. From prototype/:
//   npm i --no-save playwright && node tools/scene-stills.mjs
import { build } from 'esbuild';
import { writeFileSync } from 'fs';
import { chromium } from 'playwright';

const js = (await build({
	stdin: {
		contents: `
			import { createRenderer, DEFAULTS } from '../src/lib/visualiser/renderer.js';
			import { createPretend } from '../src/lib/visualiser/pretend.js';
			import { createDive } from '../src/lib/visualiser/dive.js';
			import { createPlunge } from '../src/lib/visualiser/plunge.js';
			const seeded = (n) => () => (n += 0.618) % 1; // always the same way in
			window.draw = async () => {
				const canvas = document.createElement('canvas'), R = createRenderer(canvas, { small: true }), small = document.createElement('canvas');
				R.size(1024, 576);
				Object.assign(small, { width: 384, height: 216 });
				const g = small.getContext('2d'), out = {};
				g.imageSmoothingQuality = 'high';
				for (const s of R.scenes) {
					await R.prepare(s.id);
					const music = createPretend({ arrange: false });
					music.skip(s.id === 'embers' ? 11 : 9.25);
					if (s.id === 'mandelbrot') Object.assign(music.frame, { dive: -1, way: createDive(seeded(0)) });
					if (s.id === 'mandelbulb') music.frame.plunge = Object.assign(createPlunge(seeded(0.71)), { deep: 2.2 });
					for (let i = 0; i < (s.needs ? 40 : 3) || R.scene(s.id).busy; i++) R.render(s.steady ? music.frame : music.step(1 / 60), { ...DEFAULTS, scene: s.id }, i ? 1 / 60 : 2);
					g.drawImage(canvas, 0, 0, 384, 216);
					out[s.id] = small.toDataURL('image/webp', 0.7).split(',')[1];
				}
				return out;
			};`,
		resolveDir: '.'
	},
	bundle: true, format: 'iife', write: false, tsconfigRaw: {}
})).outputFiles[0].text;

const browser = await chromium.launch();
const page = await browser.newPage();
await page.addScriptTag({ content: js });
const stills = await page.evaluate(() => window.draw());
await browser.close();
for (const [id, data] of Object.entries(stills)) {
	const file = Buffer.from(data, 'base64');
	writeFileSync(`../src/lib/visualiser/stills/${id}.webp`, file);
	console.log(id, file.length, 'bytes');
}
