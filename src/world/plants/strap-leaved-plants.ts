import { FULL_TURN, type Triple } from '../../core/maths';
import type { Random } from '../../core/random';
import { createPlantShape, type PlantModel } from './plant-shape';
import type { Corner, Triangles } from './plant-triangles';

// The plants whose leaves are long blades, drawn in their colours alone.

// The spider lily (Crinum asiaticum; docs/ISLET.md): a fountain of broad, arching, light green
// straps as long as an arm from a neck as thick as a wrist, and, on a grown one, a head of white
// flowers on a stalk among them, each flower six narrow petals. Islanders planted it in rows.
const LILY_GREEN: Triple = [1.35, 1.5, 1.05];
const LILY_NECK: Triple = [0.5, 0.62, 0.34];
/** Petals are white: so many times the plant's own colour. */
const LILY_WHITE: Triple = [2.7, 2.7, 2.5];
const LILY_FLOWERS = 7;
const LILY_PETALS = 6;
const LILY_PETAL = { length: 0.1, width: 0.011, droop: 0.045 };
const LILY_HEAD: Triple = [0.1, 0.96, 0.05];

/** The head of flowers: each a star of drooping petals, facing out from the stalk's top. */
function addLilyFlowers(triangles: Triangles, random: Random): void {
  const [headX, headY, headZ] = LILY_HEAD;
  for (let flower = 0; flower < LILY_FLOWERS; flower++) {
    // Out from the stalk's top, round it and a little up.
    const way = (flower / LILY_FLOWERS) * FULL_TURN + random() * 0.5;
    const up = 0.2 + random() * 0.7;
    const level = Math.sqrt(1 - up * up);
    const outX = Math.cos(way) * level;
    const outZ = Math.sin(way) * level;
    const x = headX + outX * 0.06;
    const y = headY + up * 0.06;
    const z = headZ + outZ * 0.06;
    const firstPetal = random() * FULL_TURN;
    for (let petal = 0; petal < LILY_PETALS; petal++) {
      // Round the way the flower faces: two directions square to it.
      const round = firstPetal + (petal / LILY_PETALS) * FULL_TURN;
      const sideX = -Math.sin(way);
      const sideZ = Math.cos(way);
      const overX = -outX * up;
      const overY = level;
      const overZ = -outZ * up;
      const c = Math.cos(round);
      const s = Math.sin(round);
      const alongX = sideX * c + overX * s + outX * 0.45;
      const alongY = overY * s + up * 0.45;
      const alongZ = sideZ * c + overZ * s + outZ * 0.45;
      const acrossX = (sideX * -s + overX * c) * LILY_PETAL.width;
      const acrossY = overY * c * LILY_PETAL.width;
      const acrossZ = (sideZ * -s + overZ * c) * LILY_PETAL.width;
      const tip: Corner = [
        x + alongX * LILY_PETAL.length,
        y + alongY * LILY_PETAL.length - LILY_PETAL.droop,
        z + alongZ * LILY_PETAL.length,
        0,
        0,
        0,
        1,
        0,
        LILY_WHITE,
      ];
      triangles.add(
        [x - acrossX, y - acrossY, z - acrossZ, 0, 0, 0, 1, 0, LILY_WHITE],
        [x + acrossX, y + acrossY, z + acrossZ, 0, 0, 0, 1, 0, LILY_WHITE],
        tip,
      );
    }
  }
}

export function spiderLily(random: Random, isInFlower: boolean): PlantModel {
  const lily = createPlantShape(random, { inLeafAtlas: false });
  lily.addStem({
    from: [0, 0.02, 0],
    to: [0, 0.3, 0],
    fromRadius: 0.085,
    toRadius: 0.065,
    barkStart: 0,
    shade: LILY_NECK,
    sides: 7,
  });
  lily.addBladeCrown({
    centre: [0, 0.28, 0],
    blades: 26,
    length: 1.2,
    width: 0.095,
    uprightness: 1,
    deadBlades: 3,
    green: LILY_GREEN,
  });
  if (isInFlower) {
    lily.addStem({
      from: [0.03, 0.3, 0],
      to: LILY_HEAD,
      fromRadius: 0.016,
      toRadius: 0.011,
      barkStart: 0,
      shade: LILY_NECK,
      sides: 4,
    });
    lily.addToEveryShape((triangles) => {
      addLilyFlowers(triangles, random);
    });
  }
  return lily.model();
}

// Screw pine (pandanus): a stem propped on stilt roots, forking into a few branches, each ending
// in a crown of leaves with some dead ones hanging under it.

const SCREW_PINE_BRANCH_ENDS: readonly Triple[] = [
  [1.0, 2.7, 0.2],
  [-0.8, 3.0, 0.5],
  [0.1, 3.5, -0.9],
  [-0.3, 2.3, -0.5],
  [0.5, 3.1, 0.9],
];

// The prop roots. A real one leaves the trunk's side, bows out and comes down to the ground like
// a tent's rope; the higher it leaves, the further out it lands; and no two cross. Ours are made
// so: each has a side of the trunk to itself (its own direction out from the trunk's middle, in
// which it stays from top to foot) and begins on the trunk's surface, so that none can pass
// through another or through the trunk; and neighbours leave at heights well apart, so that
// they do not crowd where they meet it. (Twenty straight sticks aimed at the trunk's middle ran
// into one another and into it: Ryan, 6 December 2026.)
const PROP_ROOTS = {
  count: 34,
  /** The heights at which they leave the trunk, the lowest and the highest. */
  leaves: [0.45, 1.3],
  /** How far from the trunk's foot they reach the ground, by how high they left it: a steep cone. */
  lands: [0.2, 0.72],
  thickness: [0.015, 0.024],
  /** How far out of the straight line a root bows, as a share of its length. */
  bows: 0.07,
  /** Each is drawn in so many straight lengths near to (and one from afar). */
  lengths: 4,
  /** Paler than the trunk: the grey-buff of a root that has never borne leaves. */
  // (as it is lit now that a stem's sides face outwards: tuned while they faced in, it was cream)
  shade: [0.84, 0.9, 0.98],
  /** A root's top is this share of the trunk's thickness from its middle, well inside its bark; its foot this far under the ground. */
  topInside: 0.35,
  footUnder: 0.6,
} as const;
/** The trunk: thin at the ground, where the roots carry it, thickest where the last of them leave. */
const PANDANUS_TRUNK = {
  ground: -0.2,
  radiusAtGround: 0.11,
  rootsEnd: 0.55,
  radiusWhereRootsEnd: 0.145,
  forks: [0.08, 1.7, 0] as Triple,
  radiusAtFork: 0.12,
};
/** How thick the trunk is at a height, and how far its middle has leaned along x by then. */
function pandanusTrunkAt(height: number): { radius: number; leans: number } {
  const { ground, radiusAtGround, rootsEnd, radiusWhereRootsEnd, forks, radiusAtFork } =
    PANDANUS_TRUNK;
  if (height <= rootsEnd) {
    const up = (height - ground) / (rootsEnd - ground);
    return { radius: radiusAtGround + (radiusWhereRootsEnd - radiusAtGround) * up, leans: 0 };
  }
  const up = (height - rootsEnd) / (forks[1] - rootsEnd);
  return {
    radius: radiusWhereRootsEnd + (radiusAtFork - radiusWhereRootsEnd) * up,
    leans: forks[0] * up,
  };
}
/** The trunk and branches are grey, which the bark's own picture, a tan, is this many times. */
const PANDANUS_BARK: Triple = [0.74, 0.82, 0.92];
// Pandanus leaves are a grey-green, bluer and paler than the dark green a strap leaf is by default.
const PANDANUS_GREEN: Triple = [1.2, 1.3, 1.45];

export function screwPineStems(random: Random): PlantModel {
  const stems = createPlantShape(random, { inLeafAtlas: false });
  const trunk = PANDANUS_TRUNK;
  stems.addStem({
    from: [0, trunk.ground, 0],
    to: [0, trunk.rootsEnd, 0],
    fromRadius: trunk.radiusAtGround,
    toRadius: trunk.radiusWhereRootsEnd,
    barkStart: 0,
    shade: PANDANUS_BARK,
    sides: 8,
  });
  stems.addStem({
    from: [0, trunk.rootsEnd, 0],
    to: trunk.forks,
    fromRadius: trunk.radiusWhereRootsEnd,
    toRadius: trunk.radiusAtFork,
    barkStart: 0.2,
    shade: PANDANUS_BARK,
    sides: 8,
  });
  const roots = PROP_ROOTS;
  for (let k = 0; k < roots.count; k++) {
    // Its own side of the trunk, a little off the even spacing; and how high it leaves, which
    // steps round the trunk so that a root's neighbours leave well above or below it.
    const way = ((k + 0.3 * Math.sin(k * 5.1)) / roots.count) * FULL_TURN;
    const high = ((k * 7) % roots.count) / (roots.count - 1);
    const leavesAt = roots.leaves[0] + (roots.leaves[1] - roots.leaves[0]) * high;
    const landsAt = roots.lands[0] + (roots.lands[1] - roots.lands[0]) * high;
    const thickness =
      roots.thickness[0] +
      (roots.thickness[1] - roots.thickness[0]) * (0.5 + 0.5 * Math.sin(k * 2.7));
    const outX = Math.cos(way);
    const outZ = Math.sin(way);
    const { radius, leans } = pandanusTrunkAt(leavesAt);
    // (it begins just inside the trunk's surface, so that no gap shows where it leaves)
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
    // It bows out and a little up, and is drawn as a curve through that bow.
    const bend: Triple = [
      (top[0] + foot[0]) / 2 + outX * bow * 2 - outZ * sways * 2,
      (top[1] + foot[1]) / 2 + bow * 0.9,
      (top[2] + foot[2]) / 2 + outZ * bow * 2 + outX * sways * 2,
    ];
    const along = (t: number): Triple => [
      (1 - t) * (1 - t) * top[0] + 2 * t * (1 - t) * bend[0] + t * t * foot[0],
      (1 - t) * (1 - t) * top[1] + 2 * t * (1 - t) * bend[1] + t * t * foot[1],
      (1 - t) * (1 - t) * top[2] + 2 * t * (1 - t) * bend[2] + t * t * foot[2],
    ];
    for (let piece = 0; piece < roots.lengths; piece++) {
      const from = (piece + 1) / roots.lengths;
      const to = piece / roots.lengths;
      stems.addStem({
        from: along(from),
        to: along(to),
        fromRadius: thickness * (1 - 0.2 * from),
        toRadius: thickness * (1 - 0.2 * to),
        barkStart: 0,
        barkSpan: 0.05,
        shade: roots.shade,
        sides: 6,
        drawnIn: 'the nearer shapes',
      });
    }
    // (from afar, every second one, straight and three-sided)
    if (k % 2 === 0) {
      stems.addStem({
        from: foot,
        to: top,
        fromRadius: thickness * 1.2,
        toRadius: thickness * 1.4,
        barkStart: 0,
        barkSpan: 0.05,
        shade: roots.shade,
        sides: 3,
        drawnIn: 'the simpler shape',
      });
    }
  }
  for (const [x, y, z] of SCREW_PINE_BRANCH_ENDS) {
    const elbow: Triple = [0.08 + (x - 0.08) * 0.5, 1.6 + (y - 1.6) * 0.35, z * 0.5];
    stems.addStem({
      from: [0.08, 1.6, 0],
      to: elbow,
      fromRadius: 0.11,
      toRadius: 0.09,
      barkStart: 0.2,
      shade: PANDANUS_BARK,
    });
    stems.addStem({
      from: elbow,
      to: [x, y, z],
      fromRadius: 0.09,
      toRadius: 0.07,
      barkStart: 0.4,
      shade: PANDANUS_BARK,
    });
  }
  return stems.model();
}

export function screwPineLeaves(random: Random): PlantModel {
  const leaves = createPlantShape(random, { inLeafAtlas: false });
  for (const branchEnd of SCREW_PINE_BRANCH_ENDS) {
    leaves.addBladeCrown({
      centre: branchEnd,
      // (how many it has is as it was: the shared stream of random numbers counts them)
      blades: 22,
      length: 1.6,
      width: 0.045,
      uprightness: 1.05,
      deadBlades: 4,
      green: PANDANUS_GREEN,
    });
  }
  return leaves.model();
}
