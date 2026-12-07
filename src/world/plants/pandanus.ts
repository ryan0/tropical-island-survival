import type { MeshLambertMaterial } from 'three';
import { FULL_TURN, type Triple } from '../../core/maths';
import type { Random } from '../../core/random';
import type { PlantModel } from './plant-shape';
import { createTriangles, type Corner, type Triangles } from './plant-triangles';
import { createWoodRuns, frameWood, type TreeFrame } from './tree-frames';

// Screw pine (pandanus): a thin trunk carried on a cone of prop roots, forking into a few
// thick, ringed branches that fork again, each ending in a head of long sword leaves set in a
// spiral, the young ones standing and the old arching over and hanging, with a skirt of dead
// leaves under the head and, on some trees, a fruit the size of a man's head hanging in one. It
// is three models, each drawn with a picture of its own cut from photographs (plants.ts): its
// trunk and branches in ringed bark, its roots in theirs, and its leaves, dead leaves and fruit.

/** Where each branch ends, in a head of leaves. */
const HEADS: readonly Triple[] = [
  [1.0, 2.7, 0.2],
  [-0.8, 3.0, 0.5],
  [0.1, 3.5, -0.9],
  [-0.3, 2.3, -0.5],
  [0.5, 3.1, 0.9],
];

/** The trunk: thin at the ground, where the roots carry it, thickest where the last of them leave. */
const TRUNK = {
  ground: 0.05,
  radiusAtGround: 0.11,
  rootsEnd: 0.55,
  radiusWhereRootsEnd: 0.145,
  forks: [0.08, 1.6, 0] as Triple,
  radiusAtFork: 0.12,
};

const FRAME: TreeFrame = {
  trunk: {
    points: [
      [0, -0.9, 0],
      [0, TRUNK.ground, 0],
      [0, TRUNK.rootsEnd, 0],
    ],
    radii: [0.1, TRUNK.radiusAtGround, TRUNK.radiusWhereRootsEnd, TRUNK.radiusAtFork],
    sides: 9,
  },
  fork: TRUNK.forks,
  // (it forks in twos and threes, and its branches fork again: five from one point were the
  // fingers of a hand)
  carries: [[0, 4], [1, 3], [2]],
  forksOut: 0.5,
  forksUp: 0.38,
  // (its branches are nearly as thick at a head as where they leave the trunk)
  radii: { first: [0.1, 0.09, 0.08], second: [0.075, 0.07, 0.062] },
  // (crooked: evenly bent, they were hose)
  wanders: 0.26,
  forks: { runsOn: 0.9, closesTo: 0.3, beginsInside: 1.1 },
  // (its rings a finger apart)
  bark: { roundTrunk: 2, roundLimb: 1, metresAlong: 0.3, limbSides: 7 },
};

/** How thick the trunk is at a height, and how far its middle has leaned along x by then. */
function trunkAt(height: number): { radius: number; leans: number } {
  const { ground, radiusAtGround, rootsEnd, radiusWhereRootsEnd, forks, radiusAtFork } = TRUNK;
  if (height <= rootsEnd) {
    const up = Math.max(0, (height - ground) / (rootsEnd - ground));
    return { radius: radiusAtGround + (radiusWhereRootsEnd - radiusAtGround) * up, leans: 0 };
  }
  const up = (height - rootsEnd) / (forks[1] - rootsEnd);
  return {
    radius: radiusWhereRootsEnd + (radiusAtFork - radiusWhereRootsEnd) * up,
    leans: forks[0] * up,
  };
}

/** The pandanus's trunk and branches, to be drawn with its ringed bark. */
export function pandanusWood(): PlantModel {
  return frameWood(FRAME, HEADS);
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
  /** From a branch, a root or two drops straight to the ground: from so far along the branch, so thick. */
  fromBranches: { branches: [0, 1], along: 0.42, thickness: 0.018 },
} as const;

/** The pandanus's prop roots, to be drawn with their own bark. */
export function pandanusRoots(): PlantModel {
  const roots = PROP_ROOTS;
  const { wood, run } = createWoodRuns(roots.metresAlong);
  // A root begins at `within`, inside the wood it leaves, and comes out of it on its way down:
  // begun at its own height and angle, its top was a cut end leaning on the trunk "like a stake".
  const root = (
    within: Triple,
    top: Triple,
    bend: Triple,
    foot: Triple,
    thickness: number,
    isFromAfar: boolean,
  ) => {
    // (a thin one in few lengths and a thick one in more: they are many)
    run(
      [within, top, bend, foot],
      [thickness * 0.8, thickness * 0.9, thickness, thickness * 1.08],
      6,
      1,
      undefined,
      { lengthsAtMost: thickness > 0.024 ? 2 : 1 },
    );
    if (!isFromAfar) return;
    // (from afar straight and three-sided)
    wood.addStem({
      from: foot,
      to: top,
      fromRadius: thickness * 1.3,
      toRadius: thickness * 1.3,
      barkStart: 0,
      barkSpan: 4,
      barkRound: 1,
      sides: 3,
      drawnIn: 'the simpler shape',
    });
  };
  for (let k = 0; k < roots.count; k++) {
    // Its own side of the trunk, a little off the even spacing; and how high it leaves, which
    // steps round the trunk so that a root's neighbours leave well above or below it.
    const way = ((k + 0.3 * Math.sin(k * 5.1)) / roots.count) * FULL_TURN;
    const high = ((k * 7) % roots.count) / (roots.count - 1);
    const leavesAt = roots.leaves[0] + (roots.leaves[1] - roots.leaves[0]) * high;
    const landsAt = roots.lands[0] + (roots.lands[1] - roots.lands[0]) * high;
    const thick = (0.5 + 0.5 * Math.sin(k * 2.7)) ** 2;
    const thickness = roots.thickness[0] + (roots.thickness[1] - roots.thickness[0]) * thick;
    const outX = Math.cos(way);
    const outZ = Math.sin(way);
    const { radius, leans } = trunkAt(leavesAt);
    const top: Triple = [
      leans + outX * radius * roots.topInside,
      leavesAt,
      outZ * radius * roots.topInside,
    ];
    const foot: Triple = [outX * landsAt, -roots.footUnder, outZ * landsAt];
    const length = Math.hypot(foot[0] - top[0], foot[1] - top[1], foot[2] - top[2]);
    // (no two bow alike: some hang nearly straight, and each sways a finger's width to one side)
    const bow = roots.bows * length * (0.25 + 0.75 * (0.5 + 0.5 * Math.sin(k * 3.3 + 1)));
    const sways = 0.014 * Math.sin(k * 4.7);
    const bend: Triple = [
      (top[0] + foot[0]) / 2 + outX * bow - outZ * sways,
      (top[1] + foot[1]) / 2 + bow * 0.45,
      (top[2] + foot[2]) / 2 + outZ * bow + outX * sways,
    ];
    const within: Triple = [leans, leavesAt + thickness * 6, 0];
    root(within, top, bend, foot, thickness, k % 2 === 0);
  }
  const { branches, along, thickness } = roots.fromBranches;
  for (const branch of branches) {
    const [x, y, z] = HEADS[branch];
    const top: Triple = [
      TRUNK.forks[0] + (x - TRUNK.forks[0]) * along,
      TRUNK.forks[1] + (y - TRUNK.forks[1]) * along * 0.6,
      TRUNK.forks[2] + (z - TRUNK.forks[2]) * along,
    ];
    // (it comes down aslant, and bows)
    const foot: Triple = [top[0] * 1.9 + 0.2, -roots.footUnder, top[2] * 1.9 - 0.15];
    const bend: Triple = [top[0] * 1.55, top[1] * 0.55, top[2] * 1.3];
    const within: Triple = [
      top[0] - (x - TRUNK.forks[0]) * 0.08,
      top[1] + 0.02,
      top[2] - (z - TRUNK.forks[2]) * 0.08,
    ];
    root(within, top, bend, foot, thickness, true);
  }
  return wood.model();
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
};

const LEAVES = {
  /** A head's living leaves, the youngest first, in a spiral. */
  toAHead: 34,
  length: 1.45,
  /** Half its width at its foot. */
  halfWidth: 0.047,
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
  lengths: 5,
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
  tint: [1.9, 1.5, 1.3] as Triple,
  lengths: 3,
  /** Each skirt is this much of the full length, by its head. */
  ofAHead: [1, 0.7, 1.15, 0.6, 0.85],
};

// The fruit: a head of wedge-shaped keys, each a knob, orange where ripe. It hangs in the
// lowest head. (The leaves' material draws it on some trees only: plants.ts.)
const FRUIT = {
  inHead: 3,
  /** Half its width and half its length. */
  radii: [0.088, 0.112],
  hangs: 0.2,
  around: 14,
  rings: 8,
  knobs: 0.3,
  knob: [1, 0.62, 0.12] as Triple,
  between: [0.42, 0.26, 0.05] as Triple,
  atStalk: [0.45, 0.5, 0.16] as Triple,
};

const UP: Triple = [0, 1, 0];

const unit = ([x, y, z]: Triple): Triple => {
  const length = Math.hypot(x, y, z) || 1;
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

/** A leaf as a strip in so many lengths, each a trough of two halves. */
function addLeaf(into: Triangles, leaf: Leaf, lengths: number, widened: number): void {
  let at = leaf.from;
  let previous: readonly [Corner, Corner, Corner] | null = null;
  for (let k = 0; k <= lengths; k++) {
    const t = k / lengths;
    const isHanging = leaf.brokenAt !== null && t > leaf.brokenAt;
    const heads = unit([
      leaf.sets[0],
      leaf.sets[1] - 2 * leaf.droops * t - (isHanging ? 3 : 0),
      leaf.sets[2],
    ]);
    if (k > 0) {
      const step = leaf.length / lengths;
      at = [at[0] + heads[0] * step, at[1] + heads[1] * step, at[2] + heads[2] * step];
    }
    // Across it, and the way its upper side faces: towards the head's middle, square to its run.
    const acrossIt = cross(heads, leaf.faces);
    const across = unit(
      Math.hypot(...acrossIt) < 0.05 ? cross(heads, [leaf.faces[2], 0, -leaf.faces[0]]) : acrossIt,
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

/** A head of keys hanging from `from` the way `hangs` runs: a knobbed ball, or from afar a plain one. */
function addFruit(into: Triangles, from: Triple, hangs: Triple, isKnobbed: boolean): void {
  const { radii, around, rings, knobs, knob, between, atStalk } = FRUIT;
  const middle: Triple = [
    from[0] + hangs[0] * radii[1],
    from[1] + hangs[1] * radii[1],
    from[2] + hangs[2] * radii[1],
  ];
  const axis: Triple = [-hangs[0], -hangs[1], -hangs[2]];
  const first = unit(cross(axis, Math.abs(axis[1]) < 0.9 ? UP : [1, 0, 0]));
  const second = cross(axis, first);
  const corner = (ring: number, segment: number): Corner => {
    const down = (ring / rings) * Math.PI;
    const round = (segment / around) * FULL_TURN;
    const isKnob = isKnobbed && ring > 0 && ring < rings && (ring + segment) % 2 === 0;
    const out = Math.sin(down) * radii[0] * (isKnob ? 1 + knobs : 1);
    const along = Math.cos(down) * radii[1] * (isKnob ? 1 + knobs : 1);
    const normal: Triple = [
      Math.sin(down) * (Math.cos(round) * first[0] + Math.sin(round) * second[0]) +
        Math.cos(down) * axis[0],
      Math.sin(down) * (Math.cos(round) * first[1] + Math.sin(round) * second[1]) +
        Math.cos(down) * axis[1],
      Math.sin(down) * (Math.cos(round) * first[2] + Math.sin(round) * second[2]) +
        Math.cos(down) * axis[2],
    ];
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
      normal[0],
      normal[1],
      normal[2],
      ring <= 1 ? atStalk : isKnob || !isKnobbed ? knob : between,
    ];
  };
  for (let ring = 0; ring < rings; ring++) {
    for (let segment = 0; segment < around; segment++) {
      const a = corner(ring, segment);
      const b = corner(ring + 1, segment);
      const c = corner(ring + 1, segment + 1);
      const d = corner(ring, segment + 1);
      into.add(a, b, d);
      into.add(b, c, d);
    }
  }
}

/** The pandanus's leaves, the dead ones under each head, and its fruit, to be drawn with the leaf's picture. `random` sets each leaf. */
export function pandanusLeaves(random: Random): PlantModel {
  const full = createTriangles();
  const simpler = createTriangles();
  HEADS.forEach((head, which) => {
    // The way the head points: on from its branch, and up.
    const fromFork = unit([
      head[0] - TRUNK.forks[0],
      head[1] - TRUNK.forks[1],
      head[2] - TRUNK.forks[2],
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
    for (let k = 0; k < SKIRT.toAHead[which]; k++) {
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
          (SKIRT.length[0] + (SKIRT.length[1] - SKIRT.length[0]) * random()) * SKIRT.ofAHead[which],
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
    if (which === FRUIT.inHead) {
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
