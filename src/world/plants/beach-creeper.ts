import { FULL_TURN, type Triple } from '../../core/maths';
import type { Random } from '../../core/random';
import type { PlantModel } from './plant-shape';
import { createTriangles, type Corner, type Triangles } from './plant-triangles';

// The creepers of the beach's back (docs/ISLET.md), each a mat built one way: runners lying out
// over the sand from where it roots, and along them its leaves, held a finger or two off the
// ground; thick with leaves at its middle, a few flowers among them. Leaves and flower are cut
// from photographs (photographs.ts): the first three cells of a creeper's leaf atlas are leaves
// seen from above, the fourth a flower face on.

/** What one kind of creeper's mat is. */
interface Creeper {
  runners: number;
  /** A runner is so many steps of this length (m), and this wide. */
  runnerStep: number;
  runnerSteps: readonly [fewest: number, most: number];
  runnerWidth: number;
  /** How far a runner's heading may turn at a step, and how far its turning carries on (radians; 0 to 1). */
  wanders: number;
  curls: number;
  /** A runner's colour, as a multiple of the atlas's bark. */
  runnerShade: Triple;
  leavesAtAStep: number;
  /** More leaves crowd the middle of the mat, within this far of it. */
  leavesAtTheMiddle: number;
  middleReach: number;
  /** So many cards to a leaf: one, or a leaf of leaflets set round its stalk's end. */
  leafletsToALeaf: number;
  /** Half a leaf's (or leaflet's) width, in metres at the mat's own size; how high it is held; and how far it may lean from level, as a slope. */
  leafSize: readonly [smallest: number, largest: number];
  leafHeight: readonly [lowest: number, highest: number];
  leafLeans: number;
  flowers: number;
  flowerSize: number;
  flowerHeight: number;
  /** A flower's rim stands this far out of its throat, as a share of its width: a trumpet's, or a flat flower's. */
  trumpetDepth: number;
}

// Beach morning glory: red-brown runners, leaves the size of a palm folded along the midrib, a
// few purple trumpets. (Its runners lay "ruler-straight, like spokes" and its leaves flat: a
// runner wanders now, and a leaf stands on its stalk.)
const MORNING_GLORY: Creeper = {
  runners: 9,
  runnerStep: 0.2,
  runnerSteps: [6, 12],
  runnerWidth: 0.006,
  wanders: 0.7,
  curls: 0.6,
  runnerShade: [0.66, 0.42, 0.36],
  leavesAtAStep: 3,
  leavesAtTheMiddle: 90,
  middleReach: 0.55,
  leafletsToALeaf: 1,
  leafSize: [0.052, 0.08],
  leafHeight: [0.015, 0.1],
  leafLeans: 0.8,
  flowers: 5,
  flowerSize: 0.036,
  flowerHeight: 0.09,
  trumpetDepth: 0.55,
};

// Beach pea (Vigna marina): thin green runners, each leaf three broad leaflets on one stalk
// held a hand above the sand, and yellow pea flowers standing over them. A looser, taller mat
// than the morning glory's, behind the hedge and at the scrub's edge, where the island's yellow
// was once a painted star on a stick.
const BEACH_PEA: Creeper = {
  runners: 7,
  runnerStep: 0.22,
  runnerSteps: [5, 10],
  runnerWidth: 0.004,
  wanders: 0.9,
  curls: 0.5,
  runnerShade: [0.62, 0.8, 0.45],
  leavesAtAStep: 1,
  leavesAtTheMiddle: 26,
  middleReach: 0.6,
  leafletsToALeaf: 3,
  leafSize: [0.055, 0.08],
  leafHeight: [0.05, 0.16],
  leafLeans: 0.7,
  flowers: 9,
  flowerSize: 0.03,
  flowerHeight: 0.17,
  trumpetDepth: 0.15,
};

/**
 * The ground's level in the model: every kind of plant is planted with its origin so far under
 * the ground (plants.ts), so that a trunk has no gap under it on a slope.
 */
const GROUND = 0.09;
/** A flower is as bright as its photograph, which the leaves' tone would dim. */
const FLOWER_SHADE = 1.5;
const LEAF_CELLS = 3;
const FLOWER_CELL = 3;

// (a picture's cells are counted from its top left, and its texture coordinates from its bottom left)
const cellCorner = (cell: number): readonly [number, number] => [
  (cell & 1) * 0.5,
  (1 - (cell >> 1)) * 0.5,
];

/** Two level directions square to a way of facing that is mostly up, turned by `turn`. */
function planeOf([nx, ny, nz]: Triple, turn: number): { across: Triple; along: Triple } {
  // (x made square to the normal, then z as the normal crossed with it)
  const tl = Math.hypot(ny, nx) || 1;
  const tx = ny / tl;
  const ty = -nx / tl;
  const bx = -nz * ty;
  const by = nz * tx;
  const bz = nx * ty - ny * tx;
  const c = Math.cos(turn);
  const s = Math.sin(turn);
  return {
    across: [tx * c + bx * s, ty * c + by * s, bz * s],
    along: [bx * c - tx * s, by * c - ty * s, bz * c],
  };
}

/** A leaf: a card of its picture, facing mostly up. */
function addLeaf(
  triangles: Triangles,
  [x, y, z]: Triple,
  size: number,
  facing: Triple,
  turn: number,
  cell: number,
  shade: number,
): void {
  const { across, along } = planeOf(facing, turn);
  const [u0, v0] = cellCorner(cell);
  // Lit as the ground it lies over is, leaning a little its own way: a mat of leaves each lit
  // as it faces is a glitter.
  const lit: Triple = [facing[0] * 0.5, 0.5 + facing[1] * 0.5, facing[2] * 0.5];
  const corner = (a: -1 | 1, e: -1 | 1): Corner => [
    x + (across[0] * a + along[0] * e) * size,
    y + (across[1] * a + along[1] * e) * size,
    z + (across[2] * a + along[2] * e) * size,
    u0 + (a + 1) * 0.25,
    v0 + (e + 1) * 0.25,
    ...lit,
    shade,
  ];
  const a = corner(-1, -1);
  const b = corner(1, -1);
  const c = corner(1, 1);
  const d = corner(-1, 1);
  triangles.add(a, b, c, 'leaf');
  triangles.add(a, c, d, 'leaf');
}

/** A flower: a trumpet of its picture, its throat at the point and its rim towards where it faces. */
function addFlower(
  triangles: Triangles,
  { flowerSize, trumpetDepth }: Creeper,
  [x, y, z]: Triple,
  facing: Triple,
  turn: number,
): void {
  const { across, along } = planeOf(facing, turn);
  const [u0, v0] = cellCorner(FLOWER_CELL);
  const out = trumpetDepth * flowerSize;
  const rim = (a: -1 | 1, e: -1 | 1): Corner => [
    x + (across[0] * a + along[0] * e) * flowerSize + facing[0] * out,
    y + (across[1] * a + along[1] * e) * flowerSize + facing[1] * out,
    z + (across[2] * a + along[2] * e) * flowerSize + facing[2] * out,
    u0 + (a + 1) * 0.25,
    v0 + (e + 1) * 0.25,
    0,
    1,
    0,
    FLOWER_SHADE,
  ];
  const throat: Corner = [x, y, z, u0 + 0.25, v0 + 0.25, 0, 1, 0, FLOWER_SHADE];
  const corners = [rim(-1, -1), rim(1, -1), rim(1, 1), rim(-1, 1)];
  corners.forEach((corner, index) => {
    triangles.add(throat, corner, corners[(index + 1) % corners.length], 'leaf');
  });
}

/** A way of facing that is up, leaning by up to `leans` any way. */
function leaning(random: Random, leans: number): Triple {
  const way = random() * FULL_TURN;
  const slope = random() * leans;
  const x = Math.cos(way) * slope;
  const z = Math.sin(way) * slope;
  const length = Math.hypot(x, 1, z);
  return [x / length, 1 / length, z / length];
}

function creeperMat(random: Random, creeper: Creeper): PlantModel {
  const full = createTriangles();
  const simpler = createTriangles();
  let leavesSoFar = 0;
  const { leafSize, leafHeight, leafletsToALeaf } = creeper;

  function leafAt(x: number, z: number): void {
    const height = leafHeight[0] + random() * (leafHeight[1] - leafHeight[0]);
    const firstWay = random() * FULL_TURN;
    for (let leaflet = 0; leaflet < leafletsToALeaf; leaflet++) {
      const size = leafSize[0] + random() * (leafSize[1] - leafSize[0]);
      const facing = leaning(random, creeper.leafLeans);
      const turn = random() * FULL_TURN;
      const cell = Math.floor(random() * LEAF_CELLS);
      // (a leaf's leaflets stand round its stalk's end, each its own width out from it)
      const way = firstWay + (leaflet / leafletsToALeaf) * FULL_TURN;
      const out = leafletsToALeaf === 1 ? 0 : size * 0.95;
      const at: Triple = [x + Math.cos(way) * out, GROUND + height, z + Math.sin(way) * out];
      // (the lower leaves are in the shade of the higher)
      const shade = (0.72 + 0.4 * (height / leafHeight[1])) * (0.88 + random() * 0.24);
      addLeaf(full, at, size, facing, turn, cell, shade);
      // Further away: every second leaf, half as large again and level.
      if (leavesSoFar++ % 2 === 0) addLeaf(simpler, at, size * 1.5, [0, 1, 0], turn, cell, shade);
    }
  }

  for (let runner = 0; runner < creeper.runners; runner++) {
    let x = 0;
    let z = 0;
    let way = (runner / creeper.runners) * FULL_TURN + random() * 0.9;
    let turns = 0;
    const [fewest, most] = creeper.runnerSteps;
    const steps = Math.round(fewest + random() * (most - fewest));
    for (let step = 0; step < steps; step++) {
      // (it is the beach's slope and the wind that turn a runner, and it goes on turning the
      // way it has begun)
      turns = turns * creeper.curls + (random() - 0.5) * creeper.wanders;
      way += turns;
      const nextX = x + Math.cos(way) * creeper.runnerStep;
      const nextZ = z + Math.sin(way) * creeper.runnerStep;
      const sideX = -Math.sin(way) * creeper.runnerWidth;
      const sideZ = Math.cos(way) * creeper.runnerWidth;
      const y = GROUND + 0.008;
      const along = step * 0.07;
      const shade = creeper.runnerShade;
      const a: Corner = [x - sideX, y, z - sideZ, 0.1, along, 0, 1, 0, shade];
      const b: Corner = [x + sideX, y, z + sideZ, 0.2, along, 0, 1, 0, shade];
      const c: Corner = [nextX + sideX, y, nextZ + sideZ, 0.2, along + 0.07, 0, 1, 0, shade];
      const d: Corner = [nextX - sideX, y, nextZ - sideZ, 0.1, along + 0.07, 0, 1, 0, shade];
      full.add(a, b, c, 'bark');
      full.add(a, c, d, 'bark');
      for (let leaf = 0; leaf < creeper.leavesAtAStep; leaf++) {
        const partWay = random();
        const aside = (leaf % 2 === 0 ? 1 : -1) * (0.03 + random() * 0.07);
        leafAt(
          x + (nextX - x) * partWay - Math.sin(way) * aside,
          z + (nextZ - z) * partWay + Math.cos(way) * aside,
        );
      }
      x = nextX;
      z = nextZ;
    }
  }
  for (let leaf = 0; leaf < creeper.leavesAtTheMiddle; leaf++) {
    const way = random() * FULL_TURN;
    const away = Math.sqrt(random()) * creeper.middleReach;
    leafAt(Math.cos(way) * away, Math.sin(way) * away);
  }
  for (let flower = 0; flower < creeper.flowers; flower++) {
    const way = random() * FULL_TURN;
    const away = 0.3 + random() * 1.1;
    const at: Triple = [Math.cos(way) * away, GROUND + creeper.flowerHeight, Math.sin(way) * away];
    const facing = leaning(random, 0.8);
    const turn = random() * FULL_TURN;
    addFlower(full, creeper, at, facing, turn);
    addFlower(simpler, creeper, at, facing, turn);
  }
  return { full: full.geometry(), simpler: simpler.geometry() };
}

/** A mat of beach morning glory. */
export function beachCreeper(random: Random): PlantModel {
  return creeperMat(random, MORNING_GLORY);
}

/** A mat of beach pea. */
export function beachPea(random: Random): PlantModel {
  return creeperMat(random, BEACH_PEA);
}
