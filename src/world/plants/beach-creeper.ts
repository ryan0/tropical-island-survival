import { FULL_TURN, lengthOfSides, type Triple } from '../../core/maths';
import type { Random } from '../../core/random';
import { GROUND_IN_A_MODEL } from './ground-in-a-model';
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
  /**
   * So many cards to a leaf: one, or a leaf of three leaflets at its stalk's end, one straight
   * on and one to each side, their tips outwards (the picture's leaflets have their tips at the
   * right of their cells).
   */
  leafletsToALeaf: number;
  /** What a leaf's picture is multiplied by, where its photograph is darker than the leaf in the sun. */
  leafShade: number;
  /** Half a leaf's (or leaflet's) width, in metres at the mat's own size; how high it is held; and how far it may lean from level, as a slope. */
  leafSize: readonly [smallest: number, largest: number];
  leafHeight: readonly [lowest: number, highest: number];
  leafLeans: number;
  /** How far each half of a leaf stands up from flat about its midrib (radians): none for a flat leaflet. */
  leafFolds: number;
  /** A leaf's stalk, from the runner up to the leaf: half its width (m) and its colour, as the runner's is given. */
  stalkWidth: number;
  stalkShade: Triple;
  /** Which cells of its picture hold a leaf. */
  leafCells: readonly number[];
  flowers: number;
  flowerSize: number;
  flowerHeight: number;
  /** A flower's rim stands this far out of its throat, as a share of its width: a trumpet's, or a flat flower's. */
  trumpetDepth: number;
}

// Beach morning glory: red-brown runners, leaves the size of a palm folded along the midrib, a
// few purple trumpets. (Its runners lay "ruler-straight, like spokes" and its leaves flat: a
// runner wanders now, and a leaf stands on its stalk. And its leaves were flat cards "heaped in
// a pile on red wires": each is folded now as the real leaf is, on a stalk of its own from a
// stouter, browner runner, and half as many crowd the mat's middle.)
const MORNING_GLORY: Creeper = {
  runners: 9,
  runnerStep: 0.2,
  runnerSteps: [6, 12],
  runnerWidth: 0.008,
  wanders: 0.7,
  curls: 0.6,
  runnerShade: [0.6, 0.46, 0.36],
  leavesAtAStep: 3,
  leavesAtTheMiddle: 44,
  middleReach: 0.75,
  leafletsToALeaf: 1,
  leafShade: 1,
  leafSize: [0.052, 0.08],
  // (low: a hand above the sand on its stalk, a leaf was "a lollipop on a pin", where the
  // plant's lie close over the sand)
  leafHeight: [0.012, 0.055],
  leafLeans: 1.0,
  leafFolds: 0.36,
  stalkWidth: 0.003,
  stalkShade: [0.62, 0.62, 0.36],
  // (its picture has two leaves, and the third cell is empty: read as a leaf too, it left a
  // third of the mat's stalks bare)
  leafCells: [0, 2],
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
  // (its photograph is under cloud: toned as high as a tone goes, its leaflets were "single
  // dark ovals". But the sun shines through them now, and at 1.35 they glowed.)
  leafShade: 1.12,
  leafSize: [0.055, 0.08],
  leafHeight: [0.05, 0.16],
  leafLeans: 0.7,
  leafFolds: 0,
  stalkWidth: 0.002,
  stalkShade: [0.62, 0.8, 0.45],
  leafCells: [0, 1, 2],
  flowers: 9,
  flowerSize: 0.03,
  flowerHeight: 0.17,
  trumpetDepth: 0.15,
};

/** A mat lies a finger's breadth over the ground (m, in its model). */
const MAT_LIES_AT = GROUND_IN_A_MODEL + 0.01;
/** A flower is as bright as its photograph, which the leaves' tone would dim. */
const FLOWER_SHADE = 1.5;
/** A leaf's leaflets are this far apart round its stalk's end (radians). */
const LEAFLETS_APART = 1.3;
const FLOWER_CELL = 3;
/** From afar half as many leaves are drawn, each so much larger. */
const LARGER_FROM_AFAR = 1.5;

// (a picture's cells are counted from its top left, and its texture coordinates from its bottom left)
const cellCorner = (cell: number): readonly [number, number] => [
  (cell & 1) * 0.5,
  (1 - (cell >> 1)) * 0.5,
];

/** Two level directions square to a way of facing that is mostly up, turned by `turn`. */
function planeOf([nx, ny, nz]: Triple, turn: number): { across: Triple; along: Triple } {
  // (x made square to the normal, then z as the normal crossed with it)
  const tl = lengthOfSides(ny, nx) || 1;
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

interface Leaf {
  at: Triple;
  size: number;
  /** The way its upper side faces, and how far it is turned about that (radians). */
  facing: Triple;
  turn: number;
  /** Which of its picture's cells it wears. */
  cell: number;
  shade: number;
}

/**
 * A leaf: a card of its picture, facing mostly up; or, with `folds`, two half cards that meet
 * along the picture's middle row, where its midrib is, each standing so far up from flat.
 */
function addLeaf(
  triangles: Triangles,
  { at: [x, y, z], size, facing, turn, cell, shade }: Leaf,
  folds = 0,
): void {
  const { across, along } = planeOf(facing, turn);
  const [u0, v0] = cellCorner(cell);
  // Lit as the ground it lies over is, leaning a little its own way: a mat of leaves each lit
  // as it faces is a glitter.
  const lit: Triple = [facing[0] * 0.5, 0.5 + facing[1] * 0.5, facing[2] * 0.5];
  const out = Math.cos(folds) * size;
  const up = Math.sin(folds) * size;
  const corner = (a: -1 | 1, e: -1 | 0 | 1): Corner => [
    x + across[0] * a * size + along[0] * e * out + facing[0] * Math.abs(e) * up,
    y + across[1] * a * size + along[1] * e * out + facing[1] * Math.abs(e) * up,
    z + across[2] * a * size + along[2] * e * out + facing[2] * Math.abs(e) * up,
    u0 + (a + 1) * 0.25,
    v0 + (e + 1) * 0.25,
    ...lit,
    shade,
  ];
  const a = corner(-1, -1);
  const b = corner(1, -1);
  const c = corner(1, 1);
  const d = corner(-1, 1);
  if (folds === 0) {
    triangles.add(a, b, c, 'leaf');
    triangles.add(a, c, d, 'leaf');
    return;
  }
  const midribFrom = corner(-1, 0);
  const midribTo = corner(1, 0);
  triangles.add(a, b, midribTo, 'leaf');
  triangles.add(a, midribTo, midribFrom, 'leaf');
  triangles.add(midribFrom, midribTo, c, 'leaf');
  triangles.add(midribFrom, c, d, 'leaf');
}

/** A leaf's stalk: a thin strip from the runner on the ground up to the leaf. */
function addStalk(
  triangles: Triangles,
  { stalkWidth, stalkShade }: Creeper,
  [fromX, fromY, fromZ]: Triple,
  [x, y, z]: Triple,
): void {
  // (its width lies across the way it leans, or any level way if it stands straight up)
  const leans = lengthOfSides(x - fromX, z - fromZ);
  const sideX = leans < 1e-4 ? stalkWidth : (-(z - fromZ) / leans) * stalkWidth;
  const sideZ = leans < 1e-4 ? 0 : ((x - fromX) / leans) * stalkWidth;
  const a: Corner = [fromX - sideX, fromY, fromZ - sideZ, 0.1, 0, 0, 1, 0, stalkShade];
  const b: Corner = [fromX + sideX, fromY, fromZ + sideZ, 0.2, 0, 0, 1, 0, stalkShade];
  const c: Corner = [x + sideX, y, z + sideZ, 0.2, 0.07, 0, 1, 0, stalkShade];
  const d: Corner = [x - sideX, y, z - sideZ, 0.1, 0.07, 0, 1, 0, stalkShade];
  triangles.add(a, b, c, 'bark');
  triangles.add(a, c, d, 'bark');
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
  const length = lengthOfSides(x, 1, z);
  return [x / length, 1 / length, z / length];
}

function creeperMat(random: Random, creeper: Creeper): PlantModel {
  const full = createTriangles();
  const simpler = createTriangles();
  let leavesSoFar = 0;
  const { leafSize, leafHeight, leafletsToALeaf } = creeper;
  /** What is added next turns in the wind about its stalk's foot, on the sand; or, with null, lies still. */
  const standOn = (stalksFoot: Triple | null) => {
    full.hangOn(stalksFoot);
    simpler.hangOn(stalksFoot);
  };

  /** A leaf over a spot, on a stalk from where its runner lies. */
  function leafAt(x: number, z: number, runnerX: number, runnerZ: number): void {
    const height = leafHeight[0] + random() * (leafHeight[1] - leafHeight[0]);
    const firstWay = random() * FULL_TURN;
    const stalksFoot: Triple = [runnerX, MAT_LIES_AT, runnerZ];
    standOn(stalksFoot);
    addStalk(full, creeper, stalksFoot, [x, MAT_LIES_AT + height, z]);
    for (let leaflet = 0; leaflet < leafletsToALeaf; leaflet++) {
      const size = leafSize[0] + random() * (leafSize[1] - leafSize[0]);
      const facing = leaning(random, creeper.leafLeans);
      const anyTurn = random() * FULL_TURN;
      const cell = creeper.leafCells[Math.floor(random() * creeper.leafCells.length)];
      // (a leaf's leaflets stand at its stalk's end: one straight on, one to each side, each
      // most of its own width out and its tip outwards)
      const way = firstWay + (leaflet - (leafletsToALeaf - 1) / 2) * LEAFLETS_APART;
      const out = leafletsToALeaf === 1 ? 0 : size * 0.85;
      const turn = leafletsToALeaf === 1 ? anyTurn : -way + (anyTurn - Math.PI) * 0.06;
      const at: Triple = [x + Math.cos(way) * out, MAT_LIES_AT + height, z + Math.sin(way) * out];
      // (the lower leaves are in the shade of the higher)
      const shade =
        (0.72 + 0.4 * (height / leafHeight[1])) * (0.88 + random() * 0.24) * creeper.leafShade;
      const leaf: Leaf = { at, size, facing, turn, cell, shade };
      addLeaf(full, leaf, creeper.leafFolds);
      // Further away: every second leaf, half as large again, leaning as it does near by and raised
      // by what its larger card would have under the sand. (Laid level, a mat was all but gone to an
      // eye that stands on the beach, and came up out of the sand as it walked to within fourteen metres.)
      if (leavesSoFar++ % 2 === 0) {
        const raised = (LARGER_FROM_AFAR - 1) * size * lengthOfSides(facing[0], facing[2]);
        const [atX, atY, atZ] = at;
        addLeaf(simpler, {
          ...leaf,
          at: [atX, atY + raised, atZ],
          size: size * LARGER_FROM_AFAR,
        });
      }
    }
    standOn(null);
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
      const y = MAT_LIES_AT + 0.008;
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
        const runnerX = x + (nextX - x) * partWay;
        const runnerZ = z + (nextZ - z) * partWay;
        leafAt(runnerX - Math.sin(way) * aside, runnerZ + Math.cos(way) * aside, runnerX, runnerZ);
      }
      x = nextX;
      z = nextZ;
    }
  }
  for (let leaf = 0; leaf < creeper.leavesAtTheMiddle; leaf++) {
    const way = random() * FULL_TURN;
    const away = Math.sqrt(random()) * creeper.middleReach;
    // (a leaf of the mat's middle stands over its own foot, on the runners heaped there)
    leafAt(Math.cos(way) * away, Math.sin(way) * away, Math.cos(way) * away, Math.sin(way) * away);
  }
  for (let flower = 0; flower < creeper.flowers; flower++) {
    const way = random() * FULL_TURN;
    const away = 0.3 + random() * 1.1;
    const at: Triple = [
      Math.cos(way) * away,
      MAT_LIES_AT + creeper.flowerHeight,
      Math.sin(way) * away,
    ];
    const facing = leaning(random, 0.8);
    const turn = random() * FULL_TURN;
    standOn([at[0], MAT_LIES_AT, at[2]]);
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
