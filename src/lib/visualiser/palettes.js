// @ts-nocheck
// Four moods, and one of your own. deep: the dark behind everything, line: the drawn lines, glow: the light, hot: the edge of the fire.
const hex = (h) => [1, 3, 5].map((i) => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2);
const mood = (id, name, deep, line, glow, hot) => ({ id, name, swatch: [line, glow, hot], colors: [deep, line, glow, hot].map(hex) });
export const PALETTES = [
	mood('gold', 'Totality', '#100e0c', '#fbeed6', '#f3ae4b', '#e2551c'),
	mood('ember', 'Campfire', '#140a07', '#ffdcae', '#ff7a2b', '#d3230f'),
	mood('moon', 'Moonlight', '#0a0e13', '#eef2f4', '#a9c3d6', '#d9a95a'),
	mood('floor', 'Dance floor', '#0f0917', '#ffe6f6', '#ff4aa6', '#4a63ff')
];

/** The colours to choose for a mood of your own, and how bright each has to be at least, or the picture and the text would sink into the dark. */
export const ROLES = [
	['Lines', 'The drawn lines and the text', 0.6],
	['Light', 'The glow around the eclipse', 0.5],
	['Haze', 'The deeper colour further out', 0.35]
];
const parts = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const toHex = (c) => `#${c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`;
function own(colors) {
	const [line, glow, hot] = colors.map((h, i) => {
		const c = parts(h), top = Math.max(...c), least = 255 * ROLES[i][2];
		return top >= least ? c : c.map((v) => (top ? (v / top) * least : least)); // brighter, but the same colour
	});
	// the dark behind it all is nearly black, with a breath of the other two
	const deep = glow.map((v, i) => 7 + 5 * (v / Math.max(...glow) + hot[i] / Math.max(...hot)));
	return mood('custom', 'Custom', ...[deep, line, glow, hot].map(toHex));
}
let made = null, madeOf = '';
/** The mood that these settings ask for. */
export function moodOf({ palette, colors }) {
	if (palette !== 'custom' || !colors) return PALETTES.find((p) => p.id === palette) ?? PALETTES[0];
	if (String(colors) !== madeOf) made = own(colors);
	madeOf = String(colors);
	return made;
}
