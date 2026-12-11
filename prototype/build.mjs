// Builds the static prototype into dist/: one index.html with the app inlined, plus the van model,
// which the page fetches once it is idle. No server: bookings, seats and orders live in localStorage.
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync, rmSync } from 'fs';
import { basename } from 'path';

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
console.log('built dist/');
