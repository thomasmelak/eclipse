// @ts-nocheck
// Typefaces for the DJ name. Each one falls back to an Ethiopic face, so Amharic names work in all of them.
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
export const fontOf = (id) => FONTS.find((f) => f.id === id) ?? FONTS[0];
export const FONT_HREF = 'https://fonts.googleapis.com/css2?family=Unbounded:wght@300;400;500&family=Inter+Tight:wght@500;600&family=Anton&family=Instrument+Serif:ital@1&family=Michroma&family=Syne:wght@800&family=Dela+Gothic+One&family=Pirata+One&family=Silkscreen&family=Noto+Sans+Ethiopic:wght@500&family=Noto+Serif+Ethiopic:wght@500&display=swap';
