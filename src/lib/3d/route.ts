import { BufferAttribute, BufferGeometry, CatmullRomCurve3, Vector3 } from 'three';

/**
 * The Addis Ababa → Lake Langano road as a 3D curve (stylised, not to scale).
 * t = 0 is Addis, t = 1 is the Langano campsite.
 */
export const route = new CatmullRomCurve3(
	[
		new Vector3(0, 0, 0),
		new Vector3(30, 0, -12),
		new Vector3(58, 0, 6),
		new Vector3(86, 0, 22),
		new Vector3(112, 0, 4),
		new Vector3(138, 0, -18),
		new Vector3(166, 0, -6),
		new Vector3(190, 0, 14),
		new Vector3(214, 0, 8)
	],
	false,
	'catmullrom',
	0.4
);

const tmpTangent = new Vector3();

export function pointAt(t: number, target = new Vector3()) {
	return route.getPointAt(Math.min(1, Math.max(0, t)), target);
}

/** Heading (rotation around Y) for an object facing +X travelling along the road. */
export function headingAt(t: number) {
	route.getTangentAt(Math.min(1, Math.max(0, t)), tmpTangent);
	return Math.atan2(-tmpTangent.z, tmpTangent.x);
}

/** A flat ribbon following the route, used for the road surface. */
export function ribbonGeometry(width: number, segments = 400, y = 0.01) {
	const positions = new Float32Array((segments + 1) * 2 * 3);
	const indices: number[] = [];
	const p = new Vector3();
	const tan = new Vector3();
	const side = new Vector3();
	const up = new Vector3(0, 1, 0);

	for (let i = 0; i <= segments; i++) {
		const t = i / segments;
		route.getPointAt(t, p);
		route.getTangentAt(t, tan);
		side.crossVectors(up, tan).normalize().multiplyScalar(width / 2);
		positions.set([p.x + side.x, y, p.z + side.z, p.x - side.x, y, p.z - side.z], i * 6);
		if (i < segments) {
			const a = i * 2;
			indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
		}
	}

	const geo = new BufferGeometry();
	geo.setAttribute('position', new BufferAttribute(positions, 3));
	geo.setIndex(indices);
	geo.computeVertexNormals();
	return geo;
}

/** Small deterministic PRNG so the scenery is the same on every visit. */
export function rng(seed: number) {
	return () => {
		seed = (seed * 16807) % 2147483647;
		return (seed - 1) / 2147483646;
	};
}
