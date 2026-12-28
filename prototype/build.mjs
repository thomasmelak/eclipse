// Builds the static prototype into dist/: index.html with the app inlined, plus the 3D road and the van model,
// which the page fetches once it is idle. No server: bookings, seats and orders live in localStorage.
import { build } from 'esbuild';
import { cpSync, readFileSync, writeFileSync, mkdirSync, rmSync } from 'fs';
import { basename } from 'path';

rmSync('dist', { recursive: true, force: true });
mkdirSync('dist');
cpSync('../static/fonts', 'dist/fonts', { recursive: true });
const css = readFileSync('src/styles.css', 'utf8');
const fonts = readFileSync('../src/lib/fonts.css', 'utf8');
const icon = 'data:image/svg+xml,' + encodeURIComponent(readFileSync('../src/lib/assets/favicon.svg', 'utf8').trim());
/** Fill in the page. */
const page = (parts) => Object.entries({ ICON: icon, FONTS: fonts.replaceAll("'/fonts/", "'./fonts/"), ROOT: './', ...parts })
	.reduce((html, [name, text]) => html.replaceAll(`/*${name}*/`, () => text), readFileSync('index.template.html', 'utf8'));
const r = await build({
	entryPoints: ['src/app.js'],
	bundle: true,
	minify: true,
	format: 'esm',
	splitting: true,
	target: 'es2022',
	write: false,
	outdir: 'dist',
	loader: { '.glb': 'file' },
	assetNames: '[name]',
	chunkNames: '[name]-[hash]',
	publicPath: './',
	define: { VAN_FALLBACK: 'null' }
});
for (const f of r.outputFiles) {
	if (basename(f.path) === 'app.js') {
		const js = f.text.replace(/<\/script/g, '<\\/script');
		writeFileSync('dist/index.html', page({ CSS: css, JS: js }));
	} else writeFileSync('dist/' + basename(f.path), f.contents);
}

console.log('built dist/');
