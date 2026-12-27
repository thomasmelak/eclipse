// @ts-nocheck
// Four moods. deep: the dark behind everything, line: the drawn lines, glow: the light, hot: the edge of the fire.
const hex = (h) => [1, 3, 5].map((i) => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2);
const mood = (id, name, deep, line, glow, hot) => ({ id, name, swatch: [line, glow, hot], colors: [deep, line, glow, hot].map(hex) });
export const PALETTES = [
	mood('gold', 'Totality', '#100e0c', '#fbeed6', '#f3ae4b', '#e2551c'),
	mood('ember', 'Campfire', '#140a07', '#ffdcae', '#ff7a2b', '#d3230f'),
	mood('moon', 'Moonlight', '#0a0e13', '#eef2f4', '#a9c3d6', '#d9a95a'),
	mood('floor', 'Dance floor', '#0f0917', '#ffe6f6', '#ff4aa6', '#4a63ff')
];
