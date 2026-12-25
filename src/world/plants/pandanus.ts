import type { MeshLambertMaterial } from 'three';
import { FULL_TURN, lengthOfSides, type Triple } from '../../core/maths';
import type { Random } from '../../core/random';
import { whatLiesRound } from './photographs';
import type { PlantModel } from './plant-shape';
import { createTriangles, type Corner, type Triangles } from './plant-triangles';
import { boughsOf, createWoodRuns, frameWood, type TreeFrame } from './tree-frames';

// Screw pine (pandanus): a thin trunk carried on a cone of prop roots, forking into a few
// thick, ringed branches that fork again, each ending in a head of long sword leaves set in a
// spiral, the young ones standing and the old arching over and hanging, with a skirt of dead
// leaves under the head and, on some trees, a fruit the size of a man's head hanging in one. It
// is three models, each drawn with a picture of its own cut from photographs (plants.ts): its
// trunk and branches in ringed bark, its roots in theirs, and its leaves, dead leaves and fruit.

/** A shape of pandanus: where each branch ends in a head of leaves, where its trunk forks, which heads each limb from the fork carries, which head bears the fruit, and how far round its roots are turned. */
interface PandanusShape {
  heads: readonly Triple[];
  forks: Triple;
  carries: readonly (readonly number[])[];
  fruitInHead: number;
  rootsTurned: number;
}

// There are two shapes, so that a grove is not one tree over and over: the smaller trees have
// five heads on a trunk that forks at a man's shoulder, and the larger are older, taller in
// the trunk, with six heads that reach wider.
const YOUNG: PandanusShape = {
  heads: [
    [1.0, 2.7, 0.2],
    [-0.8, 3.0, 0.5],
    [0.1, 3.5, -0.9],
    [-0.3, 2.3, -0.5],
    [0.5, 3.1, 0.9],
  ],
  forks: [0.08, 1.6, 0],
  // (it forks in twos and threes, and its branches fork again: five from one point were the
  // fingers of a hand)
  carries: [[0, 4], [1, 3], [2]],
  fruitInHead: 3,
  rootsTurned: 0,
};
const OLD: PandanusShape = {
  heads: [
    [-1.25, 3.1, 0.3],
    [0.9, 3.5, -0.7],
    [0.2, 4.1, 1.0],
    [-0.5, 3.8, -1.2],
    [1.35, 2.9, 0.7],
    [-0.9, 2.6, 1.25],
  ],
  forks: [-0.14, 1.95, 0],
  carries: [
    [0, 5],
    [1, 3],
    [2, 4],
  ],
  fruitInHead: 5,
  rootsTurned: 1.3,
};

/** The trunk: thin at the ground, where the roots carry it, thickest where the last of them leave. */
const TRUNK = {
  ground: 0.05,
  radiusAtGround: 0.11,
  rootsEnd: 0.55,
  radiusWhereRootsEnd: 0.145,
  radiusAtFork: 0.12,
};

/** A shape's trunk and branches. */
function frameOf(shape: PandanusShape): TreeFrame {
  return {
    trunk: {
      points: [
        [0, -0.9, 0],
        [0, TRUNK.ground, 0],
        [0, TRUNK.rootsEnd, 0],
      ],
      radii: [0.1, TRUNK.radiusAtGround, TRUNK.radiusWhereRootsEnd, TRUNK.radiusAtFork],
      sides: 9,
    },
    fork: shape.forks,
    carries: shape.carries,
    forksOut: 0.5,
    forksUp: 0.38,
    // (its branches are nearly as thick at a head as where they leave the trunk)
    radii: { first: [0.1, 0.09, 0.08], second: [0.075, 0.07, 0.062] },
    // (crooked: evenly bent, they were hose)
    wanders: 0.26,
    forks: { runsOn: 0.5, closesTo: 0.3, beginsInside: 1.7 },
    // (its rings a finger apart)
    bark: { round: 2, metresAlong: 0.3, limbSides: 7 },
  };
}

/** How thick the trunk is at a height, and how far its middle has leaned along x by then. */
function trunkAt(shape: PandanusShape, height: number): { radius: number; leans: number } {
  const { ground, radiusAtGround, rootsEnd, radiusWhereRootsEnd, radiusAtFork } = TRUNK;
  if (height <= rootsEnd) {
    const up = Math.max(0, (height - ground) / (rootsEnd - ground));
    return { radius: radiusAtGround + (radiusWhereRootsEnd - radiusAtGround) * up, leans: 0 };
  }
  const up = (height - rootsEnd) / (shape.forks[1] - rootsEnd);
  return {
    radius: radiusWhereRootsEnd + (radiusAtFork - radiusWhereRootsEnd) * up,
    leans: shape.forks[0] * up,
  };
}

/** The pandanus's trunk and branches, to be drawn with its ringed bark. */
export function pandanusWood(): PlantModel {
  return frameWood(frameOf(YOUNG), YOUNG.heads);
}

/** The larger, older pandanus's trunk and branches. */
export function pandanusOldWood(): PlantModel {
  return frameWood(frameOf(OLD), OLD.heads);
}

// The prop roots. A real one leaves the trunk's side, bows out and comes down to the ground like
// a tent's rope; the higher it leaves, the further out it lands; and no two cross. Ours are made
// so: each has a side of the trunk to itself (its own direction out from the trunk's middle, in
// which it stays from top to foot) and begins inside the trunk, so that none can pass through
// another or through the trunk; and neighbours leave at heights well apart, so that they do not
// crowd where they meet it. (Twenty straight sticks aimed at the trunk's middle ran into one
// another and into it: Ryan, 6 December 2026.)
const PROP_ROOTS = {
  // (few enough, and spread enough, that the ground shows between them: thirty-four close
  // together were one pale fluted bell from afar)
  count: 21,
  /** The heights at which they leave the trunk, the lowest and the highest. */
  leaves: [0.4, 1.3],
  /** How far from the trunk's foot they reach the ground, by how high they left it: a cone. */
  lands: [0.24, 0.95],
  /** From a thumb thick to a wrist. */
  thickness: [0.017, 0.04],
  /** How far out of the straight line a root bows, as a share of its length. */
  bows: 0.13,
  /** A root's top is this share of the trunk's thickness from its middle, well inside its bark; its foot this far under the ground. */
  topInside: 0.2,
  footUnder: 0.9,
  /** Its bark's picture goes along it once in so many metres. */
  metresAlong: 0.25,
  /** A root springs this far out of the trunk before it turns down. */
  springsOut: 0.07,
  /** A few more leave from just under the fork and land far out: how far under it each leaves, and how far out it lands. */
  fromHighUp: [
    [0.18, 1.05],
    [0.1, 1.2],
  ],
} as const;

/** The pandanus's prop roots, to be drawn with their own bark. */
export function pandanusRoots(): PlantModel {
  return rootsOf(YOUNG);
}

/** The larger, older pandanus's prop roots. */
export function pandanusOldRoots(): PlantModel {
  return rootsOf(OLD);
}

/** A shape's prop roots. */
function rootsOf(shape: PandanusShape): PlantModel {
  const roots = PROP_ROOTS;
  const { wood, model, run } = createWoodRuns(roots.metresAlong);
  // A root begins at `within`, inside the trunk, thick as a collar, springs out and down to its
  // `shoulder`, and turns down from there to its foot: begun at its own height and angle it was
  // a cut end "leaning on the trunk like a stake", and leaving it nearly along it, "a plank".
  const root = (
    within: Triple,
    shoulder: Triple,
    bend: Triple,
    foot: Triple,
    thickness: number,
    isFromAfar: boolean,
  ) => {
    run(
      [within, shoulder, bend, foot],
      [thickness * 1.5, thickness * 1.1, thickness, thickness * 1.08],
      // (round: five-sided, it was a plank)
      7,
      1,
      undefined,
      { lengthsAtMost: 2 },
    );
    if (!isFromAfar) return;
    // (from afar straight and three-sided)
    wood.addStem({
      from: foot,
      to: within,
      fromRadius: thickness * 1.3,
      toRadius: thickness * 1.3,
      barkStart: 0,
      barkSpan: 4,
      barkRound: 1,
      sides: 3,
      drawnIn: 'the simpler shape',
    });
  };
  for (let k = 0; k < roots.count + roots.fromHighUp.length; k++) {
    // Its own side of the trunk, a little off the even spacing; and how high it leaves, which
    // steps round the trunk so that a root's neighbours leave well above or below it.
    const way =
      ((k + 0.3 * Math.sin(k * 5.1)) / roots.count) * FULL_TURN +
      (k >= roots.count ? 0.4 : 0) +
      shape.rootsTurned;
    const high = ((k * 7) % roots.count) / (roots.count - 1);
    // (the last few leave from under the fork and land far out, as a pandanus's highest do)
    const fromHighUp = k >= roots.count ? roots.fromHighUp[k - roots.count] : null;
    const leavesAt =
      fromHighUp === null
        ? roots.leaves[0] + (roots.leaves[1] - roots.leaves[0]) * high
        : shape.forks[1] - fromHighUp[0];
    const landsAt = fromHighUp?.[1] ?? roots.lands[0] + (roots.lands[1] - roots.lands[0]) * high;
    const thick = (0.5 + 0.5 * Math.sin(k * 2.7)) ** 2;
    const thickness = roots.thickness[0] + (roots.thickness[1] - roots.thickness[0]) * thick;
    const outX = Math.cos(way);
    const outZ = Math.sin(way);
    const { radius, leans } = trunkAt(shape, leavesAt);
    const within: Triple = [
      leans + outX * radius * roots.topInside,
      leavesAt + 0.03,
      outZ * radius * roots.topInside,
    ];
    const outAtShoulder = radius + roots.springsOut * (0.6 + 0.8 * high);
    const shoulder: Triple = [
      leans + outX * outAtShoulder,
      leavesAt - roots.springsOut * 1.2,
      outZ * outAtShoulder,
    ];
    const foot: Triple = [outX * landsAt, -roots.footUnder, outZ * landsAt];
    const length = lengthOfSides(
      foot[0] - shoulder[0],
      foot[1] - shoulder[1],
      foot[2] - shoulder[2],
    );
    // (no two bow alike: some hang nearly straight, and each sways a finger's width to one side)
    const bow = roots.bows * length * (0.25 + 0.75 * (0.5 + 0.5 * Math.sin(k * 3.3 + 1)));
    const sways = 0.014 * Math.sin(k * 4.7);
    const bend: Triple = [
      (shoulder[0] + foot[0]) / 2 + outX * bow - outZ * sways,
      (shoulder[1] + foot[1]) / 2 + bow * 0.45,
      (shoulder[2] + foot[2]) / 2 + outZ * bow + outX * sways,
    ];
    root(within, shoulder, bend, foot, thickness, k % 2 === 0);
  }
  return model();
}

// The leaf's picture (pictures/pandanus-leaf.webp, 512 by 256): its top rows half a living leaf
// from beside its midrib (the picture's top) to its edge, the next rows the same greyed, for a
// dead one, and the rows under those plain white. A leaf reads its half for both of its halves.
const PICTURE = {
  living: { midrib: 1 - 3 / 256, edge: 1 - 109 / 256 },
  dead: { midrib: 1 - 115 / 256, edge: 1 - 221 / 256 },
  plain: [0.5, 16 / 256] as const,
  /** The picture goes along a leaf once in so many metres. */
  metresAlong: 0.3,
  /** Where each half begins in it, and how many rows it has. */
  halves: [0, 112],
  rows: 112,
};

/**
 * How light a leaf is from its midrib to its edge, beside its mean: a channel along its midrib, a
 * pale ridge down the middle of each half, and a pale, toothed margin.
 */
const ACROSS_A_LEAF: readonly (readonly [across: number, light: number])[] = [
  [0, 0.62],
  [0.05, 0.7],
  [0.16, 0.95],
  [0.45, 1.13],
  [0.62, 1.04],
  [0.9, 0.9],
  [0.935, 0.92],
  [0.95, 1.5],
  [1, 1.55],
];
/** Its ribs and its grain stand out from the mean by this many levels at most (of 255): what is more is a spine, a fleck or a scar. */
const GRAIN_AT_MOST = 13;

/**
 * The leaf's picture as it is drawn. The photograph's own lights are taken out of it, and its
 * scars, for it is laid along a leaf every hand's length: with them each leaf had a row of dark
 * smudges down its middle, which were the spines of the edge beside it. Its ribs and grain are
 * kept, on the lights a leaf has across it. The rows under the leaves are painted white, for the
 * fruit, which is coloured by its corners alone.
 */
export function asPandanusLeaves(picture: HTMLCanvasElement): HTMLCanvasElement {
  const context = picture.getContext('2d');
  if (context === null) throw new Error("the pandanus's picture cannot be drawn on");
  const { width } = picture;
  const { halves, rows } = PICTURE;
  const { data: lies } = whatLiesRound(picture);
  for (const top of halves) {
    const half = context.getImageData(0, top, width, rows);
    const { data } = half;
    for (let channel = 0; channel < 3; channel++) {
      let sum = 0;
      for (let at = channel; at < data.length; at += 4) sum += data[at];
      const mean = sum / (width * rows);
      for (let at = channel; at < data.length; at += 4) {
        const across = Math.floor(at / 4 / width) / (rows - 1);
        const grain = 1.6 * (data[at] - lies[top * width * 4 + at]);
        data[at] =
          mean * lightAcrossALeaf(across) +
          Math.max(-GRAIN_AT_MOST, Math.min(GRAIN_AT_MOST, grain));
      }
    }
    context.putImageData(half, 0, top);
  }
  context.fillStyle = '#fff';
  context.fillRect(0, 2 * rows, width, picture.height - 2 * rows);
  return picture;
}

/** `ACROSS_A_LEAF` at a share of the way from midrib to edge. */
function lightAcrossALeaf(across: number): number {
  const next = Math.max(
    1,
    ACROSS_A_LEAF.findIndex(([at]) => at >= across),
  );
  const [from, lightFrom] = ACROSS_A_LEAF[next - 1];
  const [to, lightTo] = ACROSS_A_LEAF[next];
  return lightFrom + ((lightTo - lightFrom) * (across - from)) / (to - from);
}

const LEAVES = {
  /** A head's living leaves, the youngest first, in a spiral. */
  // (a third more of them, each a little broader and in a length fewer, for the same triangles:
  // with 34 a head was "a few stiff straps" where the tree's is a mop)
  toAHead: 45,
  length: 1.45,
  /** Half its width at its foot. */
  halfWidth: 0.052,
  /** How far its halves stand up from its midrib, as a share of its half width: it is a trough. */
  fold: 0.45,
  /** How far off the head's own way a leaf sets out, the youngest and the oldest (radians). */
  setsOff: [0.2, 1.7],
  /** The oldest leaf leaves the branch this far below the youngest. */
  sheathes: 0.3,
  /** How far it droops over its length, the youngest and the oldest. */
  droops: [0.3, 1.25],
  /** This share of the older leaves are broken over part way along, and hang from there. */
  broken: 0.75,
  lengths: 4,
  /** Its colour beside its picture's, at its foot and at its tip; the youngest are yellower. */
  atFoot: [0.62, 0.66, 0.6] as Triple,
  atTip: [1, 1, 1] as Triple,
  young: [1.12, 1.1, 0.78] as Triple,
  /** From afar every second leaf is drawn, in so many lengths, so many times as wide. */
  fromAfar: { lengths: 2, widened: 1.7 },
};

// The dead leaves that hang under a head: so many to each head (no two heads alike), straw
// where the greyed picture is tinted so, hanging close about the branch.
const SKIRT = {
  toAHead: [22, 15, 26, 14, 19],
  // (ragged: no two leaves of a skirt alike in length, and no two skirts)
  length: [0.45, 1.3],
  halfWidth: 0.03,
  /** How far from straight down they hang (radians). */
  hangsOut: [0.04, 0.3],
  // (brown: paler, a skirt glowed silver in its crown's shade)
  tint: [1.2, 0.93, 0.58] as Triple,
  lengths: 3,
  /** Each skirt is this much of the full length, by its head. */
  ofAHead: [1, 0.7, 1.15, 0.6, 0.85],
};

// The fruit: a head of wedge-shaped keys, each standing out of it, orange where ripe. It hangs in a low
// head (a shape says which). (The leaves' material draws it on some trees only: plants.ts.)
const FRUIT = {
  /** Half its width and half its length. */
  radii: [0.105, 0.13],
  hangs: 0.2,
  /** So many keys round it and so many rings of them; each stands so far out of the ball and fills so much of its cell. */
  around: 12,
  rings: 7,
  standsOut: 0.24,
  // (its keys are packed tight, with a dark line between them: further apart and darker
  // between, it was "an orange checkerboard")
  keyFills: 0.93,
  key: [0.94, 0.6, 0.18] as Triple,
  between: [0.5, 0.33, 0.1] as Triple,
  atStalk: [0.5, 0.56, 0.2] as Triple,
};

const UP: Triple = [0, 1, 0];

const unit = ([x, y, z]: Triple): Triple => {
  const length = lengthOfSides(x, y, z) || 1;
  return [x / length, y / length, z / length];
};
const cross = (a: Triple, b: Triple): Triple => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const mixed = (a: Triple, b: Triple, share: number): Triple => [
  a[0] + (b[0] - a[0]) * share,
  a[1] + (b[1] - a[1]) * share,
  a[2] + (b[2] - a[2]) * share,
];

/** One leaf, before it is cut into triangles. */
interface Leaf {
  from: Triple;
  /** The way it sets out, and the way its upper side faces at its foot (towards the head's middle). */
  sets: Triple;
  faces: Triple;
  length: number;
  halfWidth: number;
  fold: number;
  droops: number;
  /** A dead leaf is a flat strip, of half the triangles. */
  isFlat: boolean;
  /** Where along it it is broken over; nowhere if null. */
  brokenAt: number | null;
  reads: { midrib: number; edge: number };
  atFoot: Triple;
  atTip: Triple;
}

/**
 * How far along a leaf the ends of its lengths are, and how far it is broken over by each (0 to 1).
 * A leaf that breaks has two of them close about the break: with its lengths all alike it could
 * break at two places only, and every leaf of a head hung from the same two.
 */
function endsOfItsLengths(
  brokenAt: number | null,
  lengths: number,
): readonly (readonly [along: number, brokenOver: number])[] {
  if (brokenAt === null) {
    return Array.from({ length: lengths + 1 }, (_, k) => [k / lengths, 0] as const);
  }
  if (lengths === 2) {
    return [
      [0, 0],
      [brokenAt, 0],
      [1, 1],
    ];
  }
  const beyond = lengths - 2;
  return [
    [0, 0],
    [brokenAt - 0.05, 0],
    ...Array.from({ length: beyond }, (_, k) => {
      const share = k / beyond;
      return [brokenAt + 0.06 + (0.94 - brokenAt) * share, k === 0 ? 0.45 : 1] as const;
    }),
    [1, 1],
  ];
}

/** A leaf as a strip in so many lengths, each a trough of two halves. */
function addLeaf(into: Triangles, leaf: Leaf, lengths: number, widened: number): void {
  let at = leaf.from;
  let previous: readonly [Corner, Corner, Corner] | null = null;
  let last = 0;
  for (const [t, brokenOver] of endsOfItsLengths(leaf.brokenAt, lengths)) {
    const heads = unit([
      leaf.sets[0],
      leaf.sets[1] - 2 * leaf.droops * t - 3 * brokenOver,
      leaf.sets[2],
    ]);
    if (t > 0) {
      const step = leaf.length * (t - last);
      last = t;
      at = [at[0] + heads[0] * step, at[1] + heads[1] * step, at[2] + heads[2] * step];
    }
    // Across it, and the way its upper side faces: towards the head's middle, square to its run.
    const acrossIt = cross(heads, leaf.faces);
    const across = unit(
      lengthOfSides(...acrossIt) < 0.05
        ? cross(heads, [leaf.faces[2], 0, -leaf.faces[0]])
        : acrossIt,
    );
    const face = unit(cross(across, heads));
    // (wide from its foot for most of its length, then drawn out to a long point)
    const taper = t < 0.55 ? 1 : Math.max(0, 1 - ((t - 0.55) / 0.45) ** 1.4);
    const width = leaf.halfWidth * widened * taper * (0.75 + 0.25 * Math.min(1, t / 0.12));
    const lift = width * leaf.fold;
    const u = (t * leaf.length) / PICTURE.metresAlong;
    const colour = mixed(leaf.atFoot, leaf.atTip, Math.min(1, t * 1.6));
    const edge = (side: number): Corner => [
      at[0] + across[0] * width * side + face[0] * lift,
      at[1] + across[1] * width * side + face[1] * lift,
      at[2] + across[2] * width * side + face[2] * lift,
      u,
      leaf.reads.edge,
      face[0] + across[0] * 0.4 * side,
      face[1] + across[1] * 0.4 * side,
      face[2] + across[2] * 0.4 * side,
      colour,
    ];
    const row: readonly [Corner, Corner, Corner] = [
      edge(-1),
      [at[0], at[1], at[2], u, leaf.reads.midrib, face[0], face[1], face[2], colour],
      edge(1),
    ];
    if (previous !== null && leaf.isFlat) {
      into.add(previous[0], previous[2], row[2]);
      into.add(previous[0], row[2], row[0]);
    } else if (previous !== null) {
      into.add(previous[0], previous[1], row[1]);
      into.add(previous[0], row[1], row[0]);
      into.add(previous[1], previous[2], row[2]);
      into.add(previous[1], row[2], row[1]);
    }
    previous = row;
  }
}

/**
 * A head of keys hanging from `from` the way `hangs` runs: a dark ball with a key standing out of
 * it over each of its cells, each key a facet of its own shade, lit as it faces; or from afar a
 * plain ball of the keys' colour. (Knobbed by pushing every second corner of one ball out, it
 * was smooth wedges, "a tangerine", "peeled segments".)
 */
function addFruit(into: Triangles, from: Triple, hangs: Triple, hasKeys: boolean): void {
  const { radii, around, rings, standsOut, key, between, atStalk } = FRUIT;
  const middle: Triple = [
    from[0] + hangs[0] * radii[1],
    from[1] + hangs[1] * radii[1],
    from[2] + hangs[2] * radii[1],
  ];
  const axis: Triple = [-hangs[0], -hangs[1], -hangs[2]];
  const first = unit(cross(axis, Math.abs(axis[1]) < 0.9 ? UP : [1, 0, 0]));
  const second = cross(axis, first);
  /** The way out of the ball's middle at so far down it and so far round. */
  const outAt = (down: number, round: number): Triple => [
    Math.sin(down) * (Math.cos(round) * first[0] + Math.sin(round) * second[0]) +
      Math.cos(down) * axis[0],
    Math.sin(down) * (Math.cos(round) * first[1] + Math.sin(round) * second[1]) +
      Math.cos(down) * axis[1],
    Math.sin(down) * (Math.cos(round) * first[2] + Math.sin(round) * second[2]) +
      Math.cos(down) * axis[2],
  ];
  /** A corner on the ball made so many times as large, facing `faces`. */
  const corner = (
    down: number,
    round: number,
    large: number,
    faces: Triple,
    colour: Triple,
  ): Corner => {
    const out = Math.sin(down) * radii[0] * large;
    const along = Math.cos(down) * radii[1] * large;
    return [
      middle[0] +
        out * (Math.cos(round) * first[0] + Math.sin(round) * second[0]) +
        along * axis[0],
      middle[1] +
        out * (Math.cos(round) * first[1] + Math.sin(round) * second[1]) +
        along * axis[1],
      middle[2] +
        out * (Math.cos(round) * first[2] + Math.sin(round) * second[2]) +
        along * axis[2],
      PICTURE.plain[0],
      PICTURE.plain[1],
      faces[0],
      faces[1],
      faces[2],
      colour,
    ];
  };
  const quad = (
    downs: readonly [number, number],
    rounds: readonly [number, number],
    large: number,
    faces: Triple | null,
    colour: Triple,
  ) => {
    const at = (down: number, round: number) =>
      corner(down, round, large, faces ?? outAt(down, round), colour);
    const a = at(downs[0], rounds[0]);
    const b = at(downs[1], rounds[0]);
    const c = at(downs[1], rounds[1]);
    const d = at(downs[0], rounds[1]);
    into.add(a, b, d);
    into.add(b, c, d);
  };
  for (let ring = 0; ring < rings; ring++) {
    for (let segment = 0; segment < around; segment++) {
      const downs: [number, number] = [(ring / rings) * Math.PI, ((ring + 1) / rings) * Math.PI];
      // (each ring of keys is set half a key round from the last, as bricks are)
      const set = ring % 2 === 0 ? 0 : 0.5;
      const rounds: [number, number] = [
        ((segment + set) / around) * FULL_TURN,
        ((segment + set + 1) / around) * FULL_TURN,
      ];
      // (green towards its stalk, and no two keys one shade)
      const ripe = Math.min(1, ring / (rings * 0.45));
      const shade = 0.82 + 0.36 * (0.5 + 0.5 * Math.sin(ring * 7.3 + segment * 4.1));
      const colour = mixed(atStalk, key, ripe).map((c) => c * shade) as [number, number, number];
      if (!hasKeys) {
        quad(downs, rounds, 1, null, colour);
        continue;
      }
      quad(downs, rounds, 1, null, between);
      // The key: the cell drawn in towards its own middle and stood out of the ball, rising to
      // a point at its middle, lighter there and darker at its rim. (Flat, the keys were "a
      // grid painted on a ball".)
      const downMid = (downs[0] + downs[1]) / 2;
      const roundMid = (rounds[0] + rounds[1]) / 2;
      const drawnIn = (value: number, mid: number) => mid + (value - mid) * FRUIT.keyFills;
      const rim = colour.map((c) => c * 0.72) as [number, number, number];
      const lit = colour.map((c) => c * 1.12) as [number, number, number];
      const rimAt = (down: number, round: number) =>
        corner(
          drawnIn(down, downMid),
          drawnIn(round, roundMid),
          1 + standsOut * 0.4,
          outAt(down, round),
          rim,
        );
      const peak = corner(downMid, roundMid, 1 + standsOut, outAt(downMid, roundMid), lit);
      const round4 = [
        rimAt(downs[0], rounds[0]),
        rimAt(downs[1], rounds[0]),
        rimAt(downs[1], rounds[1]),
        rimAt(downs[0], rounds[1]),
      ];
      for (let side = 0; side < 4; side++) into.add(round4[side], round4[(side + 1) % 4], peak);
    }
  }
}

/** The pandanus's leaves, the dead ones under each head, and its fruit, to be drawn with the leaf's picture. `random` sets each leaf. */
export function pandanusLeaves(random: Random): PlantModel {
  return leavesOf(random, YOUNG);
}

/** The larger, older pandanus's leaves, dead leaves and fruit. */
export function pandanusOldLeaves(random: Random): PlantModel {
  return leavesOf(random, OLD);
}

/** A shape's leaves, the dead ones under each head, and its fruit. */
function leavesOf(random: Random, shape: PandanusShape): PlantModel {
  const full = createTriangles();
  const simpler = createTriangles();
  const boughs = boughsOf(frameOf(shape), shape.heads);
  shape.heads.forEach((head, which) => {
    for (const triangles of [full, simpler]) {
      triangles.turnWith(boughs[which]);
      triangles.hangOn(head);
    }
    // The way the head points: on from its branch, and up.
    const fromFork = unit([
      head[0] - shape.forks[0],
      head[1] - shape.forks[1],
      head[2] - shape.forks[2],
    ]);
    const points = unit([fromFork[0] * 0.55, fromFork[1] * 0.55 + 0.8, fromFork[2] * 0.55]);
    const first = unit(cross(points, [0.31, 0.2, 0.93]));
    const second = cross(points, first);
    const outwards = (round: number): Triple => [
      Math.cos(round) * first[0] + Math.sin(round) * second[0],
      Math.cos(round) * first[1] + Math.sin(round) * second[1],
      Math.cos(round) * first[2] + Math.sin(round) * second[2],
    ];
    for (let k = 0; k < LEAVES.toAHead; k++) {
      const age = (k + 0.5) / LEAVES.toAHead;
      const round = k * 2.39996 + which * 1.3;
      const off =
        LEAVES.setsOff[0] +
        (LEAVES.setsOff[1] - LEAVES.setsOff[0]) * age ** 0.85 +
        (random() - 0.5) * 0.3;
      const out = outwards(round);
      const tint = 0.85 + 0.3 * random();
      const youth = Math.max(0, 1 - age / 0.25);
      const leaf: Leaf = {
        // (each sheathes the branch's end a little below the last: all from one point, a
        // head was a starburst on a bare tube)
        from: [
          head[0] + points[0] * (0.1 - LEAVES.sheathes * age) + out[0] * 0.03,
          head[1] + points[1] * (0.1 - LEAVES.sheathes * age) + out[1] * 0.03,
          head[2] + points[2] * (0.1 - LEAVES.sheathes * age) + out[2] * 0.03,
        ],
        sets: unit([
          Math.cos(off) * points[0] + Math.sin(off) * out[0],
          Math.cos(off) * points[1] + Math.sin(off) * out[1],
          Math.cos(off) * points[2] + Math.sin(off) * out[2],
        ]),
        faces: points,
        length:
          LEAVES.length *
          (0.55 + 0.45 * Math.sin(Math.PI * (0.2 + 0.65 * age))) *
          (0.85 + 0.3 * random()),
        halfWidth: LEAVES.halfWidth,
        fold: LEAVES.fold,
        isFlat: false,
        droops:
          (LEAVES.droops[0] + (LEAVES.droops[1] - LEAVES.droops[0]) * age) * (0.8 + 0.4 * random()),
        brokenAt: age > 0.4 && random() < LEAVES.broken ? 0.45 + 0.3 * random() : null,
        reads: PICTURE.living,
        atFoot: mixed(LEAVES.atFoot, LEAVES.young, youth).map((c) => c * tint) as [
          number,
          number,
          number,
        ],
        atTip: mixed(LEAVES.atTip, LEAVES.young, youth).map((c) => c * tint) as [
          number,
          number,
          number,
        ],
      };
      // (an old leaf that hangs is drawn in a length fewer)
      addLeaf(full, leaf, age > 0.6 ? LEAVES.lengths - 1 : LEAVES.lengths, 1);
      if (k % 2 === 0) addLeaf(simpler, leaf, LEAVES.fromAfar.lengths, LEAVES.fromAfar.widened);
    }
    // (a skirt's fullness and length go by its head's number)
    const skirt = which % SKIRT.toAHead.length;
    for (let k = 0; k < SKIRT.toAHead[skirt]; k++) {
      const round = k * 2.39996 + which * 0.7;
      const out = outwards(round);
      const hangsOut = SKIRT.hangsOut[0] + (SKIRT.hangsOut[1] - SKIRT.hangsOut[0]) * random();
      const shade = 0.6 + 0.4 * random();
      const straw = SKIRT.tint.map((c) => c * shade) as [number, number, number];
      const leaf: Leaf = {
        from: [
          head[0] - points[0] * 0.06 + out[0] * 0.05,
          head[1] - points[1] * 0.06 + out[1] * 0.05,
          head[2] - points[2] * 0.06 + out[2] * 0.05,
        ],
        sets: unit([
          Math.sin(hangsOut) * out[0],
          -Math.cos(hangsOut) + Math.sin(hangsOut) * out[1],
          Math.sin(hangsOut) * out[2],
        ]),
        faces: out,
        length:
          (SKIRT.length[0] + (SKIRT.length[1] - SKIRT.length[0]) * random()) * SKIRT.ofAHead[skirt],
        halfWidth: SKIRT.halfWidth * (0.7 + 0.6 * random()),
        fold: 0,
        isFlat: true,
        // (limp: it curls in or out, and many are folded over part way down)
        droops: -0.25 + 0.6 * random(),
        brokenAt: random() < 0.5 ? 0.3 + 0.4 * random() : null,
        reads: PICTURE.dead,
        atFoot: straw,
        atTip: straw.map((c) => c * 0.8) as [number, number, number],
      };
      addLeaf(full, leaf, SKIRT.lengths, 1);
      if (k % 2 === 0) addLeaf(simpler, leaf, 1, 2);
    }
    if (which === shape.fruitInHead) {
      const side = outwards(2.2);
      const from: Triple = [
        head[0] + side[0] * 0.09 - points[0] * 0.04,
        head[1] + side[1] * 0.09 - points[1] * 0.04,
        head[2] + side[2] * 0.09 - points[2] * 0.04,
      ];
      const hangs = unit([side[0] * FRUIT.hangs, -1, side[2] * FRUIT.hangs]);
      addFruit(full, from, hangs, true);
      addFruit(simpler, from, hangs, false);
    }
  });
  return { full: full.geometry(), simpler: simpler.geometry() };
}

/**
 * Has the leaves' material draw the fruit on this share of the trees only, each tree by where it
 * stands: what reads the picture's plain rows is the fruit, and on a tree without, it is drawn
 * to a point at the tree's foot, inside its trunk.
 */
export function bearingFruitOnSome(
  material: MeshLambertMaterial,
  share: number,
): MeshLambertMaterial {
  const patchBefore = material.onBeforeCompile.bind(material);
  material.onBeforeCompile = (shader, renderer) => {
    patchBefore(shader, renderer);
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      [
        '#include <begin_vertex>',
        '#ifdef USE_INSTANCING',
        ' float treeOfItsOwn = fract( sin( dot( instanceMatrix[3].xz, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 );',
        ` transformed *= 1.0 - step( uv.y, ${(30 / 256).toFixed(3)} ) * step( ${share.toFixed(2)}, treeOfItsOwn );`,
        '#endif',
      ].join('\n'),
    );
  };
  return material;
}
