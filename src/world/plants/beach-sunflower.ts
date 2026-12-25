import type { Triple } from '../../core/maths';
import type { Random } from '../../core/random';
import { boughFrom } from './boughs';
import { createPlantShape, type PlantModel } from './plant-shape';
import { growShrubsWood, type ShrubsWood } from './rosette-wood';

// Beach sunflower (Wollastonia biflora; docs/ISLET.md): a scrambling thicket waist to chest
// high at the top of a beach and the wood's edge, of rough, toothed leaves the size of a hand,
// sprinkled with yellow daisies no bigger than a coin. Its picture holds three clumps of its
// leaves and one flower head.
const SUNFLOWER_LEAVES = [0, 1, 2] as const;
const SUNFLOWER_FLOWER = [3] as const;
// (a leaf the size of a hand: smaller, the thicket was more stem than leaf)
const SUNFLOWER_CLUMP = 0.115;
// (the leaves' tone would dim the yellow)
const SUNFLOWER_YELLOW: Triple = [1.7, 1.6, 1.3];
// A sprawl of mounds: each one's middle, its reach and its share of the leaves.
const SUNFLOWER_MOUNDS: readonly { centre: Triple; radii: Triple; share: number }[] = [
  { centre: [0, 0.46, 0], radii: [1.15, 0.72, 1.3], share: 0.46 },
  { centre: [0.95, 0.32, 0.5], radii: [0.8, 0.46, 0.8], share: 0.2 },
  { centre: [-0.85, 0.3, -0.7], radii: [0.85, 0.42, 0.85], share: 0.2 },
  { centre: [0.2, 0.25, -1.05], radii: [0.7, 0.36, 0.7], share: 0.14 },
];
const SUNFLOWER_CLUMPS = 440;
const SUNFLOWER_FLOWERS = 36;

// Its stems are thin and green, scrambling up from the foot of each mound to every clump of
// leaves and every flower head. (Its clumps were flat discs hung round dark lumps, which showed
// between them as dark slabs: now each is folded up a little, as its leaves stand round a stem's
// end, and stands on a stem.)
const SUNFLOWER_WOOD: ShrubsWood = {
  // (many forks of few stems each: with sixteen forks to a mound, a dozen stems left each one
  // "like umbrella spokes")
  twigGroups: { round: 12, up: 3 },
  branchGroups: 3,
  // (forking close under its leaves: forking three quarters of the way out, each leaf stood on
  // "a long straight wire stalk")
  forksAt: { branch: 0.4, twig: 0.9 },
  thick: { stem: 0.016, branch: 0.011, twig: 0.007, tip: 0.006 },
  shade: [0.7, 0.98, 0.62],
  rootedBelow: 0.1,
  footInwards: 0.4,
  // (its stems sprawl and arch)
  bows: 0.24,
};
/** How steeply a clump's leaves stand round their stem's end. */
const SUNFLOWER_CUPPED = 0.5;
// (some stems stand well out of the rest: its leaves all within a hand of one surface, the thicket was a dome)
const SUNFLOWER_SHELL: readonly [number, number] = [0.72, 1.2];

export function beachSunflower(random: Random): PlantModel {
  const thicket = createPlantShape(random, { inLeafAtlas: true, hasCloseUp: true });
  for (const { centre, radii, share } of SUNFLOWER_MOUNDS) {
    const foot: Triple = [centre[0], 0, centre[2]];
    thicket.turnWith(boughFrom(foot, centre));
    const clumps = thicket.addLeafMass({
      centre,
      radii,
      sprigs: Math.round(SUNFLOWER_CLUMPS * (radii[0] / 1.3) ** 2 * 0.46),
      sprigSize: SUNFLOWER_CLUMP,
      // (down to the ground: a thicket is leaves to its foot)
      reachBelowMiddle: 0.68,
      facesSky: 0.35,
      sprigCells: SUNFLOWER_LEAVES,
      cupped: SUNFLOWER_CUPPED,
      shell: SUNFLOWER_SHELL,
    });
    growShrubsWood(thicket, clumps, foot, 1, SUNFLOWER_WOOD);
    const flowers = thicket.addLeafMass({
      centre,
      radii: [radii[0] * 1.04, radii[1] * 1.06, radii[2] * 1.04],
      sprigs: Math.round(SUNFLOWER_FLOWERS * share),
      sprigSize: 0.034,
      reachBelowMiddle: 0.15,
      facesSky: 0.5,
      sprigCells: SUNFLOWER_FLOWER,
      tint: SUNFLOWER_YELLOW,
      hasNoSecondLayer: true,
    });
    growShrubsWood(thicket, flowers, foot, 1, SUNFLOWER_WOOD);
  }
  return thicket.model();
}
