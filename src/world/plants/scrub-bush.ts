import type { Triple } from '../../core/maths';
import type { Random } from '../../core/random';
import { boughFrom } from './boughs';
import type { SprigPlace } from './leaf-masses';
import { NAUPAKA, NAUPAKA_ROSETTE, NAUPAKA_WOOD } from './naupaka-bush';
import { createPlantShape, type PlantModel } from './plant-shape';
import { growShrubsWood, type ShrubsWood } from './shrubs-wood';
import type { Limb } from './wood-forks';
import type { SprigOutline } from './sprig-outlines';

// Scrub (docs/ISLET.md): naupaka grown tall and loose in the shelter behind the hedge, as most of
// an islet's scrub is. A few stout stems lean out from one foot, each carrying a head of rosettes,
// and the bare wood shows under them. It is built as the hedge's shrub is: every rosette ends a
// twig, and the nearest are drawn as their own leaves. (It was leaf cards hung round dark lumps,
// which showed as black stones at arm's length.)

const SCRUB_STEMS: readonly Limb[] = [
  [0.0, 1.25, 0.0, 0.85],
  [0.75, 0.85, 0.35, 0.62],
  [-0.7, 0.95, -0.3, 0.66],
  [0.15, 0.7, -0.8, 0.55],
  [-0.25, 0.6, 0.8, 0.55],
];

const SCRUB_WOOD: ShrubsWood = {
  twigGroups: { round: 6, up: 2 },
  branchGroups: 2,
  forksAt: { branch: 0.5, twig: 0.76 },
  thick: { stem: 0.06, branch: 0.028, twig: 0.0115, tip: 0.0092 },
  shade: NAUPAKA_WOOD.shade,
  youngShade: NAUPAKA_WOOD.youngShade,
  underItsLeaves: NAUPAKA_WOOD.underItsLeaves,
  rootedBelow: 0.4,
  footInwards: 0.5,
  bows: 0.2,
  stemsShowFromAfar: true,
};
/** A head of the size the largest is has this many rosettes; a smaller one fewer, as its surface is less. */
const SCRUB_ROSETTES = { toAHead: 46, ofSize: 0.85 };
/** Each stem leaves the ground this share of the way out from the bush's middle to under its head. */
const SCRUB_FOOT_OUT = 0.22;

export function scrubBush(random: Random, outlines: readonly SprigOutline[]): PlantModel {
  const scrub = createPlantShape(random, { inLeafAtlas: true, hasCloseUp: true, hasFarther: true });
  const everyRosette: SprigPlace[] = [];
  for (const [x, y, z, size] of SCRUB_STEMS) {
    const foot: Triple = [x * SCRUB_FOOT_OUT, 0, z * SCRUB_FOOT_OUT];
    scrub.turnWith(boughFrom(foot, [x, y, z]));
    const rosettes = scrub.addLeafMass({
      centre: [x, y, z],
      radii: [size, size * 0.74, size],
      sprigs: Math.round(SCRUB_ROSETTES.toAHead * (size / SCRUB_ROSETTES.ofSize) ** 2),
      sprigSize: NAUPAKA_ROSETTE,
      reachBelowMiddle: 0.5,
      outlines,
      ...NAUPAKA,
    });
    growShrubsWood(scrub, rosettes, foot, 1, SCRUB_WOOD);
    everyRosette.push(...rosettes);
  }
  return { ...scrub.model(), sprigs: everyRosette };
}
