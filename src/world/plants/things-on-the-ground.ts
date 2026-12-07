import type { BufferGeometry } from 'three';
import { FULL_TURN, type Triple } from '../../core/maths';
import { palmsConfig } from './palms-config';
import {
  addBallTriangles,
  addLeafStrip,
  createTriangles,
  type Corner,
  type LeafRow,
} from './plant-triangles';
import { FROND_STATES_IN_THE_PICTURE, TORN_FROND } from './palm-pictures';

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
    // (of the picture's fronds, one above another, it wears the torn one)
    const across = (share: number) => (TORN_FROND + share) / FROND_STATES_IN_THE_PICTURE;
    const row: LeafRow = [
      [x, 0.03, midribZ - w, t, across(0), 0, 1, 0.2],
      [x, midribY, midribZ, t, across(0.5), 0, 1, 0],
      [x, 0.03, midribZ + w, t, across(1), 0, 1, -0.2],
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
// The bark's picture is laid along a palm's trunk so many times a metre, and round a stump so
// many times, as shares of how often the palms' material repeats it (palms-config.ts).
// (the break at its top is one plain spot of the bark, coloured as pale wood)
const NUTS_BARK = [
  palmsConfig.bark.nutsReadAt[0] / palmsConfig.bark.timesAlong,
  palmsConfig.bark.nutsReadAt[1] / palmsConfig.bark.timesRound,
] as const;
const STUMP_BARK = {
  alongAMetre: 1 / palmsConfig.bark.metresAlong / palmsConfig.bark.timesAlong,
  round: 12 / palmsConfig.bark.timesRound,
};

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
      // Dark at the foot; above, the bark's own picture, a little lighter one side than the other.
      const shade = j < 2 ? 0.62 : 0.92 + 0.08 * Math.sin(th * 3 + j * 2);
      ring.push([
        Math.cos(th) * radius * lump,
        height + jagged,
        Math.sin(th) * radius * lump,
        // (the palm's bark, whose length runs across its picture: palms-config.ts, `bark`)
        height * STUMP_BARK.alongAMetre,
        (a / SIDES) * STUMP_BARK.round,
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
      [0, 0.5, 0, NUTS_BARK[0], NUTS_BARK[1], 0, 1, 0, [0.8, 0.85, 0.9]],
      [x1, y1, z1, NUTS_BARK[0], NUTS_BARK[1], 0, 1, 0, PALE_WOOD],
      [x0, y0, z0, NUTS_BARK[0], NUTS_BARK[1], 0, 1, 0, PALE_WOOD],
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

// A fallen coconut in its husk, lying on its side: half as long again as it is thick, bluntly
// three-sided, fatter at the end it hung by; smooth, with the husk's fibres as faint streaks
// along it. (As a knobbly ball of seven sides it was a brown stone.)
const NUT = {
  round: 10,
  along: 8,
  halfLength: 0.95,
  thickness: 0.72,
  ridges: 0.07,
  fatterEnd: 0.14,
};

export function coconut(): BufferGeometry {
  const triangles = createTriangles();
  const corners: Corner[] = [];
  for (let ring = 0; ring <= NUT.along; ring++) {
    for (let segment = 0; segment <= NUT.round; segment++) {
      const th = (segment / NUT.round) * FULL_TURN;
      const ph = (ring / NUT.along) * Math.PI;
      const alongIt = -Math.cos(ph);
      const across =
        Math.sin(ph) ** 0.75 *
        NUT.thickness *
        (1 + NUT.ridges * Math.cos(th * 3)) *
        (1 - NUT.fatterEnd * alongIt);
      const up = Math.sin(th);
      // Darker underneath, where it lies on the ground; streaked along its length.
      const shade = (0.7 + 0.3 * (up * 0.5 + 0.5)) * (1 + 0.07 * Math.sin(th * 9 + ph * 2));
      corners.push([
        alongIt * NUT.halfLength,
        across * up + NUT.thickness * 0.85,
        across * Math.cos(th),
        0,
        0,
        alongIt * 0.5,
        up * Math.sin(ph) * 0.8 + 0.2,
        Math.cos(th) * Math.sin(ph),
        shade,
      ]);
    }
  }
  addBallTriangles(corners, NUT.round, NUT.along, (a, b, c) => {
    triangles.add(a, b, c);
  });
  return triangles.geometry();
}
