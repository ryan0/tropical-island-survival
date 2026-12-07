import type { BufferGeometry } from 'three';
import { FULL_TURN, type Triple } from '../../core/maths';
import {
  addBallTriangles,
  addLeafStrip,
  createTriangles,
  type Corner,
  type LeafRow,
} from './plant-triangles';

// Things lying on the ground under the trees, and things washed up on the beach.

/**
 * A fallen palm frond, dried out: the same feather picture as the fronds on the trees, lying on
 * the ground with its midrib arched a little and its leaflets drooping to the soil either side.
 */
export function fallenFrond(): BufferGeometry {
  const SEGMENTS = 6;
  const frond = createTriangles();
  let previous: LeafRow | null = null;
  for (let j = 0; j <= SEGMENTS; j++) {
    const t = j / SEGMENTS;
    const x = 3.6 * t;
    const midribZ = 0.5 * t * t;
    const midribY = 0.06 + 0.16 * Math.sin(Math.PI * t);
    const w = 0.75 * (0.45 + 0.55 * Math.sin(Math.PI * Math.min(1, 0.15 + 0.8 * t)));
    const row: LeafRow = [
      [x, 0.03, midribZ - w, t, 0, 0, 1, 0.2],
      [x, midribY, midribZ, t, 0.5, 0, 1, 0],
      [x, 0.03, midribZ + w, t, 1, 0, 1, -0.2],
    ];
    if (previous !== null) addLeafStrip(frond, previous, row);
    previous = row;
  }
  return frond.geometry();
}

/** From the foot up. The lowest two spread into roots, lobed five times round. */
const STUMP_RINGS = [
  { height: -0.3, radius: 0.74, roots: 0.25 },
  { height: 0.07, radius: 0.46, roots: 0.1 },
  { height: 0.2, radius: 0.35, roots: 0 },
  { height: 0.4, radius: 0.3, roots: 0 },
  { height: 0.6, radius: 0.28, roots: 0 },
] as const;
const PALE_WOOD: Triple = [1.5, 1.7, 1.85];

/**
 * A palm stump: the swollen foot of a trunk, roots spreading into the ground, snapped off
 * unevenly at knee height, pale wood showing in the break.
 */
export function stump(): BufferGeometry {
  const SIDES = 10;
  const TOP = STUMP_RINGS.length - 1;
  const triangles = createTriangles();
  const rings = STUMP_RINGS.map(({ height, radius, roots }, j) => {
    const ring: Corner[] = [];
    for (let a = 0; a <= SIDES; a++) {
      const th = (a / SIDES) * FULL_TURN;
      const lump = 1 + 0.1 * Math.sin(th * 3 + j) + roots * Math.sin(th * 5);
      const jagged = j === TOP ? 0.1 * Math.sin(th * 2 + 1) + 0.07 * Math.sin(th * 5) : 0;
      // Dark at the foot, streaked above.
      const shade = j < 2 ? 0.62 : 0.8 + 0.25 * Math.sin(th * 7 + j * 2);
      ring.push([
        Math.cos(th) * radius * lump,
        height + jagged,
        Math.sin(th) * radius * lump,
        (a / SIDES) * 2,
        height,
        Math.cos(th),
        0.25,
        Math.sin(th),
        shade,
      ]);
    }
    return ring;
  });

  for (let j = 0; j < TOP; j++) {
    for (let a = 0; a < SIDES; a++) {
      triangles.add(rings[j][a], rings[j + 1][a + 1], rings[j][a + 1]);
      triangles.add(rings[j][a], rings[j + 1][a], rings[j + 1][a + 1]);
    }
  }
  const top = rings[TOP];
  for (let a = 0; a < SIDES; a++) {
    const [x0, y0, z0] = top[a];
    const [x1, y1, z1] = top[a + 1];
    triangles.add(
      [0, 0.5, 0, 0.5, 0.5, 0, 1, 0, [0.8, 0.85, 0.9]],
      [x1, y1, z1, 0.6, 0.5, 0, 1, 0, PALE_WOOD],
      [x0, y0, z0, 0.4, 0.5, 0, 1, 0, PALE_WOOD],
    );
  }
  return triangles.geometry();
}

/** A ball made knobbly and squashed, its foot sunk a little into the sand. */
function washedUpLump(knobs: number, squash: number): BufferGeometry {
  const SEGMENTS = 7;
  const RINGS = 5;
  const triangles = createTriangles();
  const corners: Corner[] = [];
  for (let ring = 0; ring <= RINGS; ring++) {
    for (let segment = 0; segment <= SEGMENTS; segment++) {
      const th = (segment / SEGMENTS) * FULL_TURN;
      const ph = (ring / RINGS) * Math.PI;
      const nx = Math.sin(ph) * Math.cos(th);
      const ny = Math.cos(ph);
      const nz = Math.sin(ph) * Math.sin(th);
      const r = 1 + knobs * (Math.sin(th * 3 + ph * 4) * 0.5 + Math.sin(th * 5 - ph * 3 + 1) * 0.3);
      const shade = 0.72 + 0.28 * (ny * 0.5 + 0.5) + knobs * 0.4 * Math.sin(th * 7 + ph * 9);
      corners.push([
        nx * r,
        ny * r * squash + squash * 0.55,
        nz * r,
        0,
        0,
        nx,
        ny * 0.8 + 0.2,
        nz,
        shade,
      ]);
    }
  }
  addBallTriangles(corners, SEGMENTS, RINGS, (a, b, c) => {
    triangles.add(a, b, c);
  });
  return triangles.geometry();
}

/** A lump of coral rock washed up on the beach: pale and knobbly. */
export function coralLump(): BufferGeometry {
  return washedUpLump(0.22, 0.6);
}

/** A coconut washed up on the beach: smooth and brown. */
export function coconut(): BufferGeometry {
  return washedUpLump(0.03, 0.8);
}
