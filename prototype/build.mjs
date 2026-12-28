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
/** Fill in a page. root is the way back from it to the front page, because the site can live in a folder of its own. */
const page = (template, root, parts) => Object.entries({ ICON: icon, FONTS: fonts.replaceAll("'/fonts/", `'${root}fonts/`), ROOT: root, ...parts })
	.reduce((html, [name, text]) => html.replaceAll(`/*${name}*/`, () => text), readFileSync(template, 'utf8'));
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
		writeFileSync('dist/index.html', page('index.template.html', './', { CSS: css, JS: js }));
	} else writeFileSync('dist/' + basename(f.path), f.contents);
}

// The visualiser is two pages of its own, the controls and the projector window. It has no dependencies and shares
// its source with the SvelteKit site (src/lib/visualiser).
const look = readFileSync('../src/lib/visualiser/visualiser.css', 'utf8');
for (const [entry, dir, root, title, description] of [
	['src/visualiser-desk.js', 'dist/visualiser', '../', 'Eclipse visualiser', 'Live visuals for the Eclipse festival. Five scenes follow the music through a microphone and play on a projector, with your own text and sponsor logos.'],
	['src/visualiser-screen.js', 'dist/visualiser/screen', '../../', 'Eclipse visualiser, projector', 'The projector window of the Eclipse visualiser. Open the controls on another screen to run it.']
]) {
	mkdirSync(dir, { recursive: true });
	const built = await build({
		entryPoints: { page: entry },
		bundle: true,
		minify: true,
		format: 'iife',
		target: 'es2022',
		write: false,
		outdir: dir,
		loader: { '.webp': 'file' },
		assetNames: '[name]',
		publicPath: './',
		tsconfigRaw: {}
	});
	for (const f of built.outputFiles) {
		if (basename(f.path) !== 'page.js') { writeFileSync(dir + '/' + basename(f.path), f.contents); continue; }
		const js = f.text.replace(/<\/script/g, '<\\/script');
		writeFileSync(dir + '/index.html', page('visualiser.template.html', root, { TITLE: title, DESCRIPTION: description, CSS: look, JS: js }));
	}
}
console.log('built dist/');
