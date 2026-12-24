import {
  eatenOut,
  fromRod,
  inBoth,
  inEither,
  inHollows,
  layered,
  noise,
  randomAt,
  smoothstep,
  type Point,
  type Solid,
} from './solid.ts';

// The stones of an atoll's shore, each as a solid. An atoll has no rock but what grew in the sea:
// blocks of old reef that storms broke off and threw up; the reef's own rock left standing, eaten
// under by the waves; beach sand set hard in beds, that breaks along straight joints; old reef on
// the land that the rain has eaten into bowls with crests between them; and broken coral.
// (docs/LOOK.md; reference-photos/ground-and-shore/.)

export interface StoneRecipe {
  name: string;
  solid: Solid;
  /** The box it is carved in: across to each side, and from its foot to its top. */
  reaches: { across: number; down: number; up: number };
  /** How fine the solid is worked out. */
  grain: number;
  /** How its kind is stretched on the whole (PROPORTIONS, rock-placer.ts): the solid is carved as stretched. */
  stretched: readonly [number, number, number];
  /** How high the sand lies round it: nothing below that is seen. */
  sandAt: number;
  /** How many triangles it is cut down to near the eye, and from afar (0: only the one shape). */
  near: number;
  afar: number;
  /** Whether blown sand lies in its hollows. */
  holdsSand: boolean;
}

const TURN = 2 * Math.PI;

interface Face {
  way: Point;
  out: number;
}

function faceOf(around: number, up: number, out: number): Face {
  const level = Math.cos(up);
  return {
    way: { x: level * Math.cos(around), y: Math.sin(up), z: level * Math.sin(around) },
    out,
  };
}

/** What is inside every one of the faces, their edges worn round. */
function within(p: Point, faces: readonly Face[], round: number): number {
  let distance = -Infinity;
  for (const { way, out } of faces) {
    const beyond = p.x * way.x + p.y * way.y + p.z * way.z - out;
    distance = distance === -Infinity ? beyond : inBoth(distance, beyond, round);
  }
  return distance;
}

/** So deep under its middle a stone goes; what is under the sand is plain. */
const FOOT = -0.62;

/** A point moved a little by noise, so that nothing carved at it is quite straight or round. */
function shaken(x: number, y: number, z: number, by: number, often: number, seed: number): Point {
  return {
    x: x + by * (layered(x * often, y * often, z * often, seed) - 0.5),
    y: y + by * (layered(x * often + 9, y * often, z * often, seed + 40) - 0.5),
    z: z + by * (layered(x * often, y * often + 9, z * often, seed + 80) - 0.5),
  };
}

/** A block of old reef, broken off along a few faces, scooped and pitted, and eaten in under one side. */
function block(seed: number): Solid {
  const at = (which: number, what: number) => randomAt(which, what, 3, seed);
  const turned = at(0, 0) * TURN;
  const faces: Face[] = [];
  for (let side = 0; side < 5; side++) {
    faces.push(
      faceOf(
        turned + ((side + 0.55 * (at(side, 1) - 0.5)) * TURN) / 5,
        -0.12 + 0.5 * at(side, 2),
        0.72 + 0.24 * at(side, 3),
      ),
    );
  }
  faces.push(faceOf(at(0, 4) * TURN, 1.2 + 0.25 * at(0, 5), 0.5 + 0.14 * at(0, 6)));
  for (let corner = 0; corner < 3; corner++) {
    faces.push(
      faceOf(at(corner, 7) * TURN, 0.45 + 0.5 * at(corner, 8), 0.68 + 0.16 * at(corner, 9)),
    );
  }
  const eatenFrom = at(0, 10) * TURN;
  return (x, y, z) => {
    // (under the sand it goes straight down, and out a little: DECISIONS.md, "perch")
    const p = shaken(x, Math.max(y, -0.08), z, 0.3, 1.5, seed);
    let distance = within(p, faces, 0.07) - 0.16 * Math.max(0, -0.08 - y);
    if (Math.abs(distance) > 0.4) return distance;
    const above = smoothstep(-0.12, 0.1, y);
    const level = Math.hypot(x, z) || 1;
    const towards = (x * Math.cos(eatenFrom) + z * Math.sin(eatenFrom)) / level;
    distance += 0.2 * above * smoothstep(-0.1, 0.7, towards) * Math.exp(-(((y - 0.1) / 0.13) ** 2));
    // (shallow and running into one another: deep and apart, they were the holes of a cheese)
    const scoops = inHollows(p, { apart: 0.46, size: [0.45, 0.85], share: 0.85, seed: seed + 5 });
    distance = eatenOut(distance, 0.6 * scoops - 0.03 - 0.2 * (1 - above), 0.1, 0.045);
    const pitted = smoothstep(0.42, 0.62, noise(x * 1.8, y * 1.8, z * 1.8, seed + 60));
    const pits = inHollows(p, {
      apart: 0.17,
      size: [0.3, 0.56],
      share: 0.5 * pitted,
      seed: seed + 9,
    });
    distance = eatenOut(distance, pits - 0.2 * (1 - above), 0.06, 0.01);
    return distance + 0.03 * above * (layered(x * 9, y * 9, z * 9, seed + 30) - 0.5);
  };
}

/** Reef left standing in the water: eaten in all round where the waves work, jagged above. */
function stack(seed: number): Solid {
  const at = (which: number, what: number) => randomAt(which, what, 4, seed);
  const turned = at(0, 0) * TURN;
  const faces: Face[] = [];
  for (let side = 0; side < 5; side++) {
    faces.push(
      faceOf(
        turned + ((side + 0.6 * (at(side, 1) - 0.5)) * TURN) / 5,
        -0.2 + 0.55 * at(side, 2),
        0.66 + 0.26 * at(side, 3),
      ),
    );
  }
  faces.push(faceOf(at(0, 4) * TURN, 1.05 + 0.3 * at(0, 5), 0.68 + 0.12 * at(0, 6)));
  faces.push(faceOf(at(1, 4) * TURN, 0.8, 0.72));
  return (x, y, z) => {
    const p = shaken(x, Math.max(y, -0.1), z, 0.42, 1.7, seed);
    let distance = within(p, faces, 0.05) - 0.2 * Math.max(0, -0.1 - y);
    if (Math.abs(distance) > 0.45) return distance;
    const above = smoothstep(-0.14, 0.1, y);
    distance += 0.17 * above * Math.exp(-(((y - 0.2) / 0.16) ** 2));
    const bowls = inHollows(p, { apart: 0.42, size: [0.36, 0.72], share: 0.72, seed: seed + 5 });
    distance = eatenOut(distance, bowls - 0.02 - 0.2 * (1 - above), 0.2, 0.012);
    const pits = inHollows(p, { apart: 0.18, size: [0.3, 0.58], share: 0.4, seed: seed + 9 });
    distance = eatenOut(distance, pits - 0.2 * (1 - above), 0.07, 0.01);
    return distance + 0.04 * above * (layered(x * 8, y * 8, z * 8, seed + 30) - 0.5);
  };
}

/**
 * Beachrock: beds of beach sand set hard, those on top broken back a little further than the ones
 * under them, and jointed: one long joint, and on each side of it another across it, each at its
 * own place and slant. (Two straight joints of one width, crossing, were a paving of four stones.)
 * It lies turned by so much from the way its ledge runs.
 */
function ledge(seed: number, turned: number): Solid {
  const at = (which: number, what: number) => randomAt(which, what, 5, seed);
  // (four show on the level, the rest where the beach falls away from under it)
  const BEDS = 8;
  const FIRST_ON_TOP = 4;
  const BED_THICK = 0.085;
  // A bed's outline: four long joints, nearly square to each other, and a corner or two gone.
  const beds = Array.from({ length: BEDS }, (_, which) => {
    const bed = Math.max(0, which - FIRST_ON_TOP);
    const faces: Face[] = [];
    for (let side = 0; side < 4; side++) {
      const long = (side % 2 === 0 ? 1.12 : 0.84) - 0.16 * at(side, 7);
      const brokenBack =
        bed * (0.02 + 0.2 * at(side, 1) * at(bed, 2 + side)) + 0.07 * at(which, 60 + side);
      faces.push(
        faceOf(
          turned + (side / 4) * TURN + 0.5 * (at(side, 3) - 0.5) + 0.12 * (at(bed, 9 + side) - 0.5),
          0,
          long - brokenBack,
        ),
      );
    }
    for (let corner = 0; corner < 2; corner++) {
      faces.push(
        faceOf(
          turned +
            ((Math.floor(at(corner, 20) * 4) + 0.5 + 0.3 * (at(corner, 21) - 0.5)) * TURN) / 4,
          0,
          0.95 - 0.2 * at(corner, 22) - bed * 0.07 * at(bed, 23 + corner),
        ),
      );
    }
    return { faces, top: -0.38 + BED_THICK * which + 0.03 * (at(which, 30) - 0.5) };
  });
  const joints = [
    { around: turned + TURN / 4 + 0.3 * (at(0, 40) - 0.5), out: 0.4 * (at(0, 41) - 0.5) },
    { around: turned + 0.8 * (at(1, 40) - 0.5), out: 0.25 + 0.35 * at(1, 41) },
    { around: turned + 0.8 * (at(2, 40) - 0.5), out: -0.15 - 0.4 * at(2, 41) },
  ];
  const lowerPiece = Math.floor(at(0, 53) * 4);
  /** How far across a joint a point is (it wanders), and how far it is from the rock beside it. */
  function acrossJoint(which: number, x: number, z: number): { across: number; gap: number } {
    const { around, out } = joints[which];
    const [cos, sin] = [Math.cos(around), Math.sin(around)];
    const along = z * cos - x * sin;
    const wanders = 0.16 * (noise(along * 1.6, which, 0.5, seed + 70) - 0.5);
    // (it gapes here and is all but shut there)
    const halfWide = 0.13 * (noise(along * 1.9, which, 7.5, seed + 71) - 0.36);
    const across = x * cos + z * sin - out - wanders;
    return { across, gap: halfWide - Math.abs(across) };
  }
  return (x, y, z) => {
    let p = shaken(x, y, z, 0.07, 3.2, seed);
    const long = acrossJoint(0, p.x, p.z);
    const side = long.across > 0 ? 1 : 2;
    const cross = acrossJoint(side, p.x, p.z);
    const gap = Math.max(long.gap, cross.gap);
    // Each piece between the joints has settled and tipped its own way, and one has lost its top beds.
    const piece = (side - 1) * 2 + (cross.across > 0 ? 1 : 0);
    const settled = 0.09 * (at(piece, 50) - 0.5) + (piece === lowerPiece ? 1.6 * BED_THICK : 0);
    const dips = 0.08 * (at(piece, 51) - 0.5) * p.x + 0.1 * (at(piece, 52) - 0.5) * p.z;
    p = { x: p.x, y: p.y + settled + dips, z: p.z };
    let distance = Infinity;
    beds.forEach(({ faces, top }) => {
      const walls = within(p, faces, 0.02) + 0.03 * (noise(p.x * 7, top * 9, p.z * 7, seed) - 0.5);
      distance = Math.min(distance, inBoth(walls, p.y - top, 0.025));
    });
    if (Math.abs(distance) > 0.3) return distance;
    distance = inBoth(distance, gap, 0.02);
    // The rain's and the sea's shallow pans, on top alone.
    const above = smoothstep(0.02, 0.12, p.y);
    const flat = { x: p.x, y: p.y * 2.2, z: p.z };
    const pans = inHollows(flat, { apart: 0.3, size: [0.25, 0.6], share: 0.34, seed: seed + 5 });
    distance = eatenOut(distance, pans * 0.5 - 0.1 * (1 - above), 0.05, 0.015);
    return distance + 0.022 * (layered(x * 9, y * 14, z * 9, seed + 30) - 0.5);
  };
}

/** Old reef on the land: a low mass that the rain has eaten into bowls, the rock between them left as crests and points. */
function ironshore(seed: number): Solid {
  return (x, y, z) => {
    const across = Math.hypot(x, z) || 1e-6;
    const [wayX, wayZ] = [x / across, z / across];
    const lobed = layered(wayX * 1.2 + 5, 0.3, wayZ * 1.2 + 5, seed);
    const outline = 1.17 + 1.05 * (lobed - 0.4);
    const out = across / outline;
    const heaped = 0.7 + 0.5 * (noise(x * 1.3 + 3, 0.5, z * 1.3, seed + 3) - 0.5);
    const top = heaped * (1 - out * out * out) - 0.12;
    // (below its widest line it goes down into the ground, as every stone here does)
    let distance = 0.62 * (y - top);
    if (y < -0.1) distance = Math.max(distance, 0) + (out - 1.01) * 0.8 * outline;
    if (Math.abs(distance) > 0.45) return distance;
    // (rain eats downwards: its bowls are open above, no deeper than so much under the top, and
    // leave a sill along the ground. As hollows any way up they had roofs, and the rock was a row
    // of open mouths; eaten to the ground, its edge was a row of shards)
    const above = smoothstep(-0.04, 0.16, y);
    const p = shaken(x, y * 0.3, z, 0.16, 2.1, seed);
    const underTop = y - top;
    const bowls = inHollows(p, { apart: 0.42, size: [0.5, 0.85], share: 1, seed: seed + 5 });
    const bowlsFloor = underTop + 0.13 + 0.2 * noise(x * 2.1, 7, z * 2.1, seed + 17);
    const bowlsHere = Math.min(0.9 * bowls - 0.04 - 0.2 * (1 - above), bowlsFloor);
    distance = inBoth(distance, bowlsHere, 0.02);
    const small = inHollows(
      { x: p.x, y: y * 0.3, z: p.z },
      { apart: 0.2, size: [0.4, 0.75], share: 0.7, seed: seed + 9 },
    );
    const smallHere = Math.min(small - 0.02 - 0.2 * (1 - above), underTop + 0.1);
    distance = inBoth(distance, smallHere, 0.008);
    return distance + 0.035 * above * (layered(x * 11, y * 11, z * 11, seed + 30) - 0.5);
  };
}

/** A lump of dead coral rolled by the sea, lobed as it grew, broken on one side and pitted. */
function rolledCoral(seed: number, lobes: number, broken: number): Solid {
  const at = (which: number, what: number) => randomAt(which, what, 6, seed);
  const middles = Array.from({ length: lobes }, (_, lobe) => ({
    around: (lobe / lobes + 0.12 * at(lobe, 0)) * TURN,
    out: 0.42 + 0.2 * at(lobe, 1),
    up: 0.05 + 0.3 * at(lobe, 2),
    wide: 0.42 + 0.2 * at(lobe, 3),
  }));
  const faces = Array.from({ length: broken }, (_, face) =>
    faceOf(at(face, 4) * TURN, 0.1 + 0.7 * at(face, 5), 0.5 + 0.2 * at(face, 6)),
  );
  return (x, y, z) => {
    const p = shaken(x, y, z, 0.35, 1.9, seed);
    let distance = Math.hypot(p.x, p.y * 1.3, p.z) - 0.6;
    for (const { around, out, up, wide } of middles) {
      const lobe =
        Math.hypot(p.x - out * Math.cos(around), p.y - up, p.z - out * Math.sin(around)) - wide;
      distance = inEither(distance, lobe, 0.08);
    }
    if (faces.length > 0) distance = inBoth(distance, within(p, faces, 0.03), 0.04);
    const pits = inHollows(p, { apart: 0.4, size: [0.25, 0.5], share: 0.45, seed: seed + 5 });
    distance = inBoth(distance, pits, 0.03);
    return Math.max(distance + 0.09 * (layered(x * 5, y * 5, z * 5, seed) - 0.5), -0.34 - y);
  };
}

/** What lies on a beach of coral: a knobbed lump, a stub of a branching coral beside it, and a chip. */
function rubble(seed: number): Solid {
  const at = (which: number, what: number) => randomAt(which, what, 7, seed);
  const lump = rolledCoral(seed, 4, 1);
  const stub: [Point, Point, number][] = [
    [{ x: 0.5, y: 0.02, z: 1.0 }, { x: -0.75, y: 0.06, z: 1.28 }, 0.2],
    [{ x: 0.1, y: 0.05, z: 1.1 }, { x: 0.55, y: 0.3, z: 1.5 }, 0.17],
    [{ x: -0.35, y: 0.05, z: 1.18 }, { x: -0.62, y: 0.42, z: 0.98 }, 0.15],
  ];
  return (x, y, z) => {
    let distance = 0.86 * lump(x / 0.86, y / 0.86, (z + 0.12) / 0.86);
    const p = shaken(x, y, z, 0.12, 4, seed + 3);
    let coral = Infinity;
    for (const [from, to, thick] of stub) {
      coral = inEither(coral, fromRod(p, from, to, thick), 0.06);
    }
    distance = Math.min(distance, coral);
    const chip = Math.max(
      Math.hypot(p.x - 1.02, (p.y - 0.02) * 1.8, p.z + 0.55) - 0.3,
      (p.x - 1.02) * Math.cos(at(0, 0) * TURN) + (p.z + 0.55) * Math.sin(at(0, 0) * TURN) - 0.1,
    );
    return Math.max(Math.min(distance, chip), -0.24 - y);
  };
}

const ROUND = [1.12, 0.95, 1.05] as const;

export const stoneRecipes: readonly StoneRecipe[] = [
  ...[11, 23, 37].map((seed) => ({
    name: `boulder-${seed}`,
    solid: block(seed),
    reaches: { across: 1.35, down: FOOT, up: 0.95 },
    grain: 0.02,
    stretched: ROUND,
    sandAt: 0,
    near: 1250,
    afar: 170,
    holdsSand: false,
  })),
  ...[5, 19].map((seed) => ({
    name: `crag-${seed}`,
    solid: stack(seed),
    reaches: { across: 1.35, down: FOOT, up: 1.1 },
    grain: 0.02,
    stretched: ROUND,
    sandAt: 0,
    near: 1250,
    afar: 220,
    holdsSand: false,
  })),
  // (turned two ways, or the slabs of a ledge lay in a row with all their joints alike)
  ...(
    [
      [3, 0.32],
      [29, -0.24],
    ] as const
  ).map(([seed, turned]) => ({
    name: `slab-${seed}`,
    solid: ledge(seed, turned),
    reaches: { across: 1.4, down: -0.46, up: 0.42 },
    grain: 0.014,
    stretched: [1.12, 1.15, 1.05] as const,
    sandAt: -0.04,
    near: 1000,
    afar: 150,
    holdsSand: true,
  })),
  ...[7, 31, 43].map((seed) => ({
    name: `karst-${seed}`,
    solid: ironshore(seed),
    reaches: { across: 2, down: -0.5, up: 1 },
    grain: 0.022,
    stretched: [1.5, 0.82, 1.4] as const,
    sandAt: 0,
    near: 1800,
    afar: 300,
    holdsSand: true,
  })),
  {
    name: 'cobble-2',
    solid: rolledCoral(2, 5, 1),
    reaches: { across: 1.3, down: -0.36, up: 0.95 },
    grain: 0.025,
    stretched: ROUND,
    sandAt: -0.15,
    near: 180,
    afar: 0,
    holdsSand: false,
  },
  {
    name: 'cobble-13',
    solid: rolledCoral(13, 2, 5),
    reaches: { across: 1.3, down: -0.36, up: 0.95 },
    grain: 0.025,
    stretched: ROUND,
    sandAt: -0.15,
    near: 180,
    afar: 0,
    holdsSand: false,
  },
  {
    name: 'coral-lump',
    solid: rubble(17),
    reaches: { across: 1.75, down: -0.26, up: 0.85 },
    grain: 0.025,
    stretched: [1, 1, 1],
    sandAt: 0,
    near: 176,
    afar: 48,
    holdsSand: false,
  },
];
