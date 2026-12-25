import { lengthOfSides, type Triple, GOLDEN_ANGLE } from '../../core/maths';
import type { Random } from '../../core/random';
import { cross, mixed, unit, wayFrom } from '../../core/triples';
import { addFruit, FRUIT } from './pandanus-fruit';
import { LEAF_PICTURE } from './pandanus-leaf-picture';
import { pandanusFrame, OLD_PANDANUS, type PandanusShape, YOUNG_PANDANUS } from './pandanus-shape';
import type { PlantModel } from './plant-shape';
import { type Corner, createTriangles, type Triangles } from './plant-triangles';
import { boughsOf } from './tree-frames';

// A screw pine's leaves (pandanus-shape.ts): the living ones of each head, the dead ones that hang
// under it, and the fruit in one.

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
    const u = (t * leaf.length) / LEAF_PICTURE.metresAlong;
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

/** The pandanus's leaves, the dead ones under each head, and its fruit, to be drawn with the leaf's picture. `random` sets each leaf. */
export function pandanusLeaves(random: Random): PlantModel {
  return leavesOf(random, YOUNG_PANDANUS);
}

/** The larger, older pandanus's leaves, dead leaves and fruit. */
export function pandanusOldLeaves(random: Random): PlantModel {
  return leavesOf(random, OLD_PANDANUS);
}

/** A shape's leaves, the dead ones under each head, and its fruit. */
function leavesOf(random: Random, shape: PandanusShape): PlantModel {
  const full = createTriangles();
  const simpler = createTriangles();
  const boughs = boughsOf(pandanusFrame(shape), shape.heads);
  shape.heads.forEach((head, which) => {
    for (const triangles of [full, simpler]) {
      triangles.turnWith(boughs[which]);
      triangles.hangOn(head);
    }
    // The way the head points: on from its branch, and up.
    const fromFork = unit(wayFrom(shape.forks, head));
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
      const round = k * GOLDEN_ANGLE + which * 1.3;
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
        reads: LEAF_PICTURE.living,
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
      const round = k * GOLDEN_ANGLE + which * 0.7;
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
        reads: LEAF_PICTURE.dead,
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
