// @ts-nocheck
// The way down for the Mandelbrot scene. Deep in the edge of the set hide small copies of the whole, as black as a moon.
// Each stage of the dive falls from the whole set into one of these copies, and inside its black body the next whole set is
// waiting, so there is no bottom. Depth counts how often the picture has grown by e (2.718), and only ever adds up.
export const PLACES = [
	// how many steps before it repeats, its size, how it is turned, and where it is
	[39, 2.1658324153224824e-6, 0.5531004644800617, -0.7436423016578859461, 0.1318265198125947235],
	[12, 2.3768376052607373e-6, -1.6829678126527756, -0.1702688405393419296, -1.064796399699299667],
	[41, 4.539851698117995e-6, -1.147331461318154, 0.2725440919105675674, 0.4854912478226515484],
	[42, 2.4167219460147226e-7, -2.6162523669095186, -0.08017722405122713034, 0.6567418929040477086],
	[24, 8.413904256178216e-8, -0.7828914160600194, 0.2812845262664462867, 0.008733389666243432519],
	[30, 2.3064855817588022e-5, -1.1923532546152147, -0.7483601073774087723, 0.1073065888929753337],
	[38, 3.126329116780627e-8, -1.4782825989736312, 0.4288540600877229468, -0.2313391362931228176],
	[37, 6.392093196887596e-8, 2.651655156318897, 0.2751864786881687417, 0.4800598004211863681]
];
export const FAR = 3.4; // a stage begins this far out from its way in, just clear of the whole set
const NEST = 0.225; // a circle that is well inside the black of a body of size 1
const SIZE = 0.2; // how large a body stands on screen when the dive rests at it, as a share of the picture's height
const REST = Math.log(SIZE * NEST);
const smooth = (a, b, v) => { const x = Math.min(1, Math.max(0, (v - a) / (b - a))); return x * x * (3 - 2 * x); };

const starts = [0], turns = [0];
PLACES.forEach(([, size, turn], i) => {
	starts.push(starts[i] + Math.log(FAR / (NEST * size)));
	turns.push(turns[i] - turn);
});
const N = PLACES.length, ROUND = starts[N], TURN = turns[N];

/** One stage: where it starts and ends, where to rest so that its body is a moon in the middle, and how far it is turned. */
export function stage(i) {
	const round = Math.floor(i / N), k = i - round * N;
	return { i, place: k, start: round * ROUND + starts[k], end: round * ROUND + starts[k + 1], rest: round * ROUND + starts[k + 1] + REST, turn: round * TURN + turns[k], after: round * TURN + turns[k + 1] };
}
export function stageAt(depth) {
	const round = Math.floor(depth / ROUND), at = depth - round * ROUND;
	let k = 0;
	while (k < N - 1 && at >= starts[k + 1]) k++;
	return stage(round * N + k);
}
/** Where to wait out a breakdown: at the next body, or the last one if it has only just gone by. */
export function restNear(depth) {
	const s = stageAt(depth), before = stage(s.i - 1);
	return s.i > 0 && depth - before.rest < 4 ? before.rest : depth - s.rest > 2 ? stage(s.i + 1).rest : s.rest;
}
/** 1 while the black of a body fills the picture and the next set is still small. */
export function dark(depth) {
	const s = stageAt(depth), end = depth - s.start < 2 ? s.start : s.end;
	return smooth(end - 2, end - 1.2, depth) * (1 - smooth(end - 0.2, end + 0.8, depth));
}
/** How the picture is turned at this depth, so that every body arrives upright, and where the way in is on the screen. */
export function view(depth) {
	const s = stageAt(depth), turn = Math.PI / 2 - s.turn + (s.turn - s.after) * smooth(s.start + 1.2, s.rest, depth);
	// a body stands in the middle of the picture, although the way in is not its middle. So does the whole set after it
	const at = [0, -0.42 * SIZE * Math.exp(depth - s.rest) * (1 - smooth(s.rest + 0.4, s.rest + 1.8, depth))];
	for (const whole of [s, stage(s.i + 1)]) {
		const [, , , x, y] = PLACES[whole.place], a = Math.atan2(y, x + 0.45) - whole.turn - turn;
		const far = (Math.hypot(x + 0.45, y) / FAR) * Math.exp(depth - whole.start) * smooth(whole.start - 2.4, whole.start - 0.6, depth) * (1 - smooth(whole.start, whole.start + 2.2, depth));
		at[0] += Math.cos(a) * far;
		at[1] += Math.sin(a) * far;
	}
	return { turn, at };
}
