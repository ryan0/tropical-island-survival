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

const PROP_ROOTS = {
  count: 20,
  /** How far from the trunk's foot they reach the ground, the inner and the outer. */
  spread: [0.3, 0.85],
  /** How far up the trunk they leave it. */
  joinsAt: [0.6, 1.25],
  thickness: 0.028,
  /** Paler than the trunk: the grey-buff of a root that has never borne leaves. */
  shade: [1.5, 1.62, 1.8],
} as const;
/** The trunk and branches are grey, which the bark's own picture, a tan, is this many times. */
const PANDANUS_BARK: Triple = [1.12, 1.26, 1.45];
// Pandanus leaves are a grey-green, bluer and paler than the dark green a strap leaf is by default.
const PANDANUS_GREEN: Triple = [1.2, 1.3, 1.45];

export function screwPineStems(random: Random): PlantModel {
  const stems = createPlantShape(random, { inLeafAtlas: false });
  stems.addStem({
    from: [0, 0.55, 0],
    to: [0.08, 1.7, 0],
    fromRadius: 0.15,
    toRadius: 0.12,
    barkStart: 0,
    shade: PANDANUS_BARK,
    sides: 8,
  });
  // The prop roots: a cone of thin pale roots from the trunk to the ground, as many as a tree
  // that leans on them has; the inner ones steep, the outer splayed. (Seven as thick as a wrist
  // were a tripod.)
  for (let k = 0; k < PROP_ROOTS.count; k++) {
    const way = k * 2.39996;
    const outer = k % 3;
    const spread =
      PROP_ROOTS.spread[0] + (PROP_ROOTS.spread[1] - PROP_ROOTS.spread[0]) * (outer / 2);
    const joins =
      PROP_ROOTS.joinsAt[0] +
      (PROP_ROOTS.joinsAt[1] - PROP_ROOTS.joinsAt[0]) * ((k * 7) % 10) * 0.1;
    stems.addStem({
      from: [Math.cos(way) * spread, -0.25, Math.sin(way) * spread],
      to: [Math.cos(way) * 0.06, joins, Math.sin(way) * 0.06],
      fromRadius: PROP_ROOTS.thickness * 0.75,
      toRadius: PROP_ROOTS.thickness,
      barkStart: 0,
      barkSpan: 0.05,
      shade: PROP_ROOTS.shade,
    });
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
