// Builds the static prototype into dist/: one index.html with the app inlined, plus the van model,
// which the page fetches once it is idle. No server: bookings, seats and orders live in localStorage.
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync, rmSync } from 'fs';
import { basename } from 'path';
import { FONT_HREF } from '../src/lib/visualiser/fonts.js';

rmSync('dist', { recursive: true, force: true });
mkdirSync('dist');
const css = readFileSync('src/styles.css', 'utf8');
const r = await build({
	entryPoints: ['src/app.js'],
	bundle: true,
	minify: true,
	format: 'iife',
	target: 'es2020',
	write: false,
	outdir: 'dist',
	loader: { '.glb': 'file' },
	assetNames: '[name]',
	publicPath: './',
	define: { VAN_FALLBACK: 'null' }
});
for (const f of r.outputFiles) {
	if (f.path.endsWith('.js')) {
		const js = f.text.replace(/<\/script/g, '<\\/script');
		const html = readFileSync('index.template.html', 'utf8').replace('/*CSS*/', () => css).replace('/*JS*/', () => js);
		writeFileSync('dist/index.html', html);
	} else writeFileSync('dist/' + basename(f.path), f.contents);
}

// The visualiser is two pages of its own, the controls and the projector window. It has no dependencies and shares
// its source with the SvelteKit site (src/lib/visualiser).
const look = readFileSync('../src/lib/visualiser/visualiser.css', 'utf8');
const shell = readFileSync('visualiser.template.html', 'utf8');
for (const [entry, dir, title] of [
	['src/visualiser-desk.js', 'dist/visualiser', 'Eclipse visualiser'],
	['src/visualiser-screen.js', 'dist/visualiser/screen', 'Eclipse visualiser, projector']
]) {
	const page = await build({ entryPoints: [entry], bundle: true, minify: true, format: 'iife', target: 'es2022', write: false, tsconfigRaw: {} });
	const js = page.outputFiles[0].text.replace(/<\/script/g, '<\\/script');
	mkdirSync(dir, { recursive: true });
	writeFileSync(dir + '/index.html', shell.replace('/*TITLE*/', () => title).replace('/*FONTS*/', () => FONT_HREF).replace('/*CSS*/', () => look).replace('/*JS*/', () => js));
}
console.log('built dist/');
