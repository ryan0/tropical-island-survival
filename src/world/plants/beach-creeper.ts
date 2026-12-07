import { FULL_TURN, type Triple } from '../../core/maths';
import type { Random } from '../../core/random';
import type { PlantModel } from './plant-shape';
import { createTriangles, type Corner, type Triangles } from './plant-triangles';

// A mat of beach morning glory (docs/ISLET.md): red-brown runners lying straight out over the
// sand from where it roots, and along them its leaves, each the size of a palm, folded along the
// midrib and held a finger or two off the ground; thick with leaves at its middle, a few purple
// trumpets among them. Leaves and flower are cut from photographs (photographs.ts): the first
// three cells of the creeper's leaf atlas are leaves seen from above, the fourth a flower face on.

const RUNNERS = 9;
const RUNNER_STEP = 0.2;
const RUNNER_STEPS: readonly [fewest: number, most: number] = [6, 12];
const RUNNER_WIDTH = 0.006;
/** A runner's red-brown, as a multiple of the atlas's bark. */
const RUNNER_SHADE: Triple = [0.66, 0.42, 0.36];
const LEAVES_AT_A_STEP = 3;
/** More leaves crowd the middle of the mat, within this far of it. */
const LEAVES_AT_THE_MIDDLE = 90;
const MIDDLE_REACH = 0.55;
/** Half a leaf's width, in metres at the mat's own size. */
const LEAF_SIZE: readonly [smallest: number, largest: number] = [0.05, 0.075];
const LEAF_HEIGHT: readonly [lowest: number, highest: number] = [0.012, 0.06];
/**
 * The ground's level in the model: every kind of plant is planted with its origin so far under
 * the ground (plants.ts), so that a trunk has no gap under it on a slope.
 */
const GROUND = 0.09;
/** A flower is as bright as its photograph, which the leaves' tone would dim. */
const FLOWER_SHADE = 1.5;
/** How far a leaf may lean from lying level, as a slope. */
const LEAF_LEANS = 0.55;
const LEAF_CELLS = 3;
const FLOWER_CELL = 3;
const FLOWERS = 5;
const FLOWER_SIZE = 0.036;
const FLOWER_HEIGHT = 0.09;
/** A flower is a trumpet: its rim stands this far out of its throat, as a share of its width. */
const TRUMPET_DEPTH = 0.55;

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
function addFlower(triangles: Triangles, [x, y, z]: Triple, facing: Triple, turn: number): void {
  const { across, along } = planeOf(facing, turn);
  const [u0, v0] = cellCorner(FLOWER_CELL);
  const out = TRUMPET_DEPTH * FLOWER_SIZE;
  const rim = (a: -1 | 1, e: -1 | 1): Corner => [
    x + (across[0] * a + along[0] * e) * FLOWER_SIZE + facing[0] * out,
    y + (across[1] * a + along[1] * e) * FLOWER_SIZE + facing[1] * out,
    z + (across[2] * a + along[2] * e) * FLOWER_SIZE + facing[2] * out,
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

export function beachCreeper(random: Random): PlantModel {
  const full = createTriangles();
  const simpler = createTriangles();
  let leavesSoFar = 0;

  function leafAt(x: number, z: number): void {
    const size = LEAF_SIZE[0] + random() * (LEAF_SIZE[1] - LEAF_SIZE[0]);
    const height = LEAF_HEIGHT[0] + random() * (LEAF_HEIGHT[1] - LEAF_HEIGHT[0]);
    const facing = leaning(random, LEAF_LEANS);
    const turn = random() * FULL_TURN;
    const cell = Math.floor(random() * LEAF_CELLS);
    // (the lower leaves are in the shade of the higher)
    const shade = (0.72 + 0.4 * (height / LEAF_HEIGHT[1])) * (0.88 + random() * 0.24);
    addLeaf(full, [x, GROUND + height, z], size, facing, turn, cell, shade);
    // Further away: every second leaf, half as large again and level.
    if (leavesSoFar++ % 2 === 0) {
      addLeaf(simpler, [x, GROUND + height, z], size * 1.5, [0, 1, 0], turn, cell, shade);
    }
  }

  for (let runner = 0; runner < RUNNERS; runner++) {
    let x = 0;
    let z = 0;
    let way = (runner / RUNNERS) * FULL_TURN + random() * 0.5;
    const steps = Math.round(RUNNER_STEPS[0] + random() * (RUNNER_STEPS[1] - RUNNER_STEPS[0]));
    for (let step = 0; step < steps; step++) {
      // (a runner lies nearly straight: it is the beach's slope and the wind that turn it)
      way += (random() - 0.5) * 0.35;
      const nextX = x + Math.cos(way) * RUNNER_STEP;
      const nextZ = z + Math.sin(way) * RUNNER_STEP;
      const sideX = -Math.sin(way) * RUNNER_WIDTH;
      const sideZ = Math.cos(way) * RUNNER_WIDTH;
      const y = GROUND + 0.008;
      const along = step * 0.07;
      const a: Corner = [x - sideX, y, z - sideZ, 0.1, along, 0, 1, 0, RUNNER_SHADE];
      const b: Corner = [x + sideX, y, z + sideZ, 0.2, along, 0, 1, 0, RUNNER_SHADE];
      const c: Corner = [nextX + sideX, y, nextZ + sideZ, 0.2, along + 0.07, 0, 1, 0, RUNNER_SHADE];
      const d: Corner = [nextX - sideX, y, nextZ - sideZ, 0.1, along + 0.07, 0, 1, 0, RUNNER_SHADE];
      full.add(a, b, c, 'bark');
      full.add(a, c, d, 'bark');
      for (let leaf = 0; leaf < LEAVES_AT_A_STEP; leaf++) {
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
  for (let leaf = 0; leaf < LEAVES_AT_THE_MIDDLE; leaf++) {
    const way = random() * FULL_TURN;
    const away = Math.sqrt(random()) * MIDDLE_REACH;
    leafAt(Math.cos(way) * away, Math.sin(way) * away);
  }
  for (let flower = 0; flower < FLOWERS; flower++) {
    const way = random() * FULL_TURN;
    const away = 0.3 + random() * 1.1;
    const at: Triple = [Math.cos(way) * away, GROUND + FLOWER_HEIGHT, Math.sin(way) * away];
    const facing = leaning(random, 0.8);
    const turn = random() * FULL_TURN;
    addFlower(full, at, facing, turn);
    addFlower(simpler, at, facing, turn);
  }
  return { full: full.geometry(), simpler: simpler.geometry() };
}
