// @ts-nocheck
// Typefaces for the text. Each one falls back to an Ethiopic face, so Amharic works in all of them.
const sans = '"Noto Sans Ethiopic", system-ui, sans-serif', serif = '"Noto Serif Ethiopic", serif';
const font = (id, name, style, family, back = sans) => ({ id, name, at: (px) => `${style} ${px}px "${family}", ${back}`, style: `${style} 1em "${family}", ${back}` });
export const FONTS = [
	font('wide', 'Wide', '500', 'Unbounded'),
	font('poster', 'Poster', '400', 'Anton'),
	font('serif', 'Serif', 'italic 400', 'Instrument Serif', serif),
	font('machine', 'Machine', '400', 'Michroma'),
	font('bent', 'Bent', '800', 'Syne'),
	font('heavy', 'Heavy', '400', 'Dela Gothic One'),
	font('black', 'Blackletter', '400', 'Pirata One', serif),
	font('pixel', 'Pixel', '400', 'Silkscreen')
];
/** A typeface of the crew's own: one installed on this computer (local) or one read from a file (data). Plain values, so it can be saved. */
export function ownFont({ id, name, local, data }) {
	const family = `own-${id.replace(/[^\w]/g, '-')}`;
	return { ...font(id, name, '400', family), family, src: data ? `url(${data})` : `local("${name}"), local("${local}")` };
}
export const fontOf = (id, own = []) => {
	const mine = own.find((f) => f.id === id);
	return mine ? ownFont(mine) : (FONTS.find((f) => f.id === id) ?? FONTS[0]);
};
const SHEET = 'https://fonts.googleapis.com/css2?family=Anton&family=Instrument+Serif:ital@1&family=Michroma&family=Syne:wght@800&family=Dela+Gothic+One&family=Pirata+One&family=Silkscreen&family=Noto+Sans+Ethiopic:wght@500&family=Noto+Serif+Ethiopic:wght@500&display=swap';
const sheets = new WeakMap();
/** The faces that are not part of the site itself. They are asked for once the page is on screen, never before it. */
export function addSheet(doc) {
	if (!sheets.has(doc)) sheets.set(doc, new Promise((done) => {
		const link = doc.createElement('link');
		link.rel = 'stylesheet';
		link.href = SHEET;
		link.onload = link.onerror = done;
		doc.head.append(link);
	}));
	return sheets.get(doc);
}
const faces = new WeakMap();
/** Get a typeface ready to be used. The controls and the projector are separate pages, so each has to be given its own. */
export function addFace(font, doc = document) {
	if (!font.src) return addSheet(doc);
	if (!faces.has(doc)) faces.set(doc, new Map());
	const have = faces.get(doc);
	if (!have.has(font.id)) {
		const face = new doc.defaultView.FontFace(font.family, font.src);
		doc.fonts.add(face);
		have.set(font.id, face.load());
	}
	return have.get(font.id);
}
/** Read a font file, and check that the browser can use it. */
export async function readFont(file) {
	const data = await new Promise((done, fail) => {
		const r = new FileReader();
		r.onload = () => done(r.result);
		r.onerror = fail;
		r.readAsDataURL(file);
	});
	const own = { id: `file ${file.name} ${file.size}`, name: file.name.replace(/\.\w+$/, '').replace(/[-_]+/g, ' '), data };
	await addFace(ownFont(own));
	return own;
}
