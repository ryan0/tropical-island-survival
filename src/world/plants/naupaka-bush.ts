import type { Triple } from '../../core/maths';
import type { Random } from '../../core/random';
import { boughFrom } from './boughs';
import type { SprigPlace } from './leaf-masses';
import { createPlantShape, type PlantModel } from './plant-shape';
import { growShrubsWood, type ShrubsWood } from './rosette-wood';
import type { SprigOutline } from './sprig-outlines';

// Naupaka, the beach shrub (docs/ISLET.md): rounded mounds of glossy paddle-leaved scrub, one big
// mass of sprigs and two on its shoulders, over a dark heart. Every branch ends in a cup of leaves
// held up to the sky, and at a bush's edge the thin brown stems under them show. A cup is a hand
// and a half across whatever the bush's size: a bush twice as tall has four times as many, not cups
// twice as large, so a tall one is a model of its own (`grown`) and not the low one drawn larger.

// (its rosettes are cups, as steep as their outer leaves stand: naupaka-leaves.ts)
const NAUPAKA_ROSETTES_STAND = {
  facesSky: 0.42,
  hasNoSecondLayer: true,
  cupped: 0.8,
  // (one closed roof of rosettes)
  shell: [0.9, 1.03],
  cupSinksUnder: { flatter: 0.7, smaller: 0.86 },
  cupsCutClosely: true,
} as const;
export const NAUPAKA = {
  ...NAUPAKA_ROSETTES_STAND,
  // (the brown of its twigs and its old leaves, in shade: a pure dark green, it was a black hole)
  darkInside: { share: 0.22, radii: 0.7, shade: [0.56, 0.52, 0.48], larger: 1.25 },
  fromAfar: 'pairs of sprigs furthest off',
} as const;

// Its wood: every rosette ends a twig, twigs gather into branches and branches into the stems
// that come out of the ground, so that nothing hangs in the air. A mound's rosettes are gathered
// by where they lie round its foot, so many groups round and so many up (for a bush of size 1),
// and those groups again; each fork is so far out from the mound's foot along the way to what it
// carries; and each length of wood is so thick, from the stem at the ground to the twig.
export const NAUPAKA_WOOD: ShrubsWood = {
  twigGroups: { round: 10, up: 3 },
  branchGroups: 4,
  forksAt: { branch: 0.36, twig: 0.7 },
  // (stout: half as thick, its stems were wire)
  thick: { stem: 0.042, branch: 0.023, twig: 0.011, tip: 0.0092 },
  // (a grey-brown, dark on its underside: one pale tan all round, it was "flat, pale yellow stakes",
  // and all of it darker, "chocolate rods")
  shade: [0.8, 0.78, 0.8],
  // (the last hand of a shoot is smooth and a yellow green, its rings further down)
  youngShade: [0.84, 1.1, 0.5],
  // (in the light of the hedge's outside, its twigs were "bent tubing" across its leaves)
  underItsLeaves: [0.53, 0.54, 0.4],
  // (deep, for a bush on the lagoon's slope: its stems' cut ends showed on the lower side)
  rootedBelow: 0.4,
  footInwards: 0.3,
  bows: 0.16,
};
// A rosette is two hands across, its leaves as long as a hand, and a mound's lie edge over edge:
// a quarter smaller and a third more of them, a bush at arm's length was rosettes apart on a
// cage of stems, where the plant's own leaves hide its wood.
export const NAUPAKA_ROSETTE = 0.29;
const NAUPAKA_ROSETTES = 172;
// A bush is a mound with three lower ones against it: each mass's middle and reach, how far its
// leaves go below its middle, and its share of the bush's rosettes.
const NAUPAKA_MASSES: readonly {
  centre: Triple;
  radii: Triple;
  reachBelowMiddle: number;
  share: number;
}[] = [
  // (each reaches down to the sand: ending a foot above it, a mound from the beach was "a dome
  // on posts over a dark gap, like a table")
  { centre: [0, 0.55, 0], radii: [1.0, 0.72, 1.0], reachBelowMiddle: 0.62, share: 0.4 },
  { centre: [0, 0.5, 0], radii: [0.78, 0.56, 0.78], reachBelowMiddle: 0.4, share: 0.1 },
  { centre: [0.66, 0.38, 0.32], radii: [0.62, 0.46, 0.62], reachBelowMiddle: 0.65, share: 0.2 },
  { centre: [-0.56, 0.36, -0.5], radii: [0.64, 0.45, 0.64], reachBelowMiddle: 0.65, share: 0.2 },
  { centre: [0.1, 0.3, 0.75], radii: [0.5, 0.36, 0.5], reachBelowMiddle: 0.6, share: 0.1 },
];
// A mound's dark heart: a ball inside its largest mass, so much of the mass's size, of the bush's
// own leaves in deep shade (leaf-atlas.ts), in the shape it has from afar alone. What is seen
// between a far hedge's rosettes is then the dark inside of the bush, as in every photograph of
// one, and not the lit leaves of its far side. It is lit as an inside is (plant-shape.ts,
// `isInShade`). (It was in the nearer shapes too, drawing in to nothing near the eye: three
// critics in two rounds saw it for a ball, "black holes", "lime streaks" when the sun lit it,
// "flat olive slabs" when it did not.) Its picture is near black, and multiplied by `shade`.
const NAUPAKA_HEART = { ofItsMass: 0.62, shade: 2.2 } as const;
const times = ([x, y, z]: Triple, factor: number): Triple => [x * factor, y * factor, z * factor];

/**
 * A naupaka bush `grown` times the size of the low one, which is 1: the same mound, that many
 * times as large each way, covered in rosettes of the one size.
 */
export function beachShrub(
  random: Random,
  outlines: readonly SprigOutline[],
  grown: number,
): PlantModel {
  return naupakaMound(random, outlines, grown, NAUPAKA, NAUPAKA_WOOD, true);
}

/** The bush's mound, `grown` times its size, its rosettes standing and lit as told, on that wood. */
function naupakaMound(
  random: Random,
  outlines: readonly SprigOutline[],
  grown: number,
  rosettesStand: typeof NAUPAKA | typeof YOUNG_NAUPAKA,
  wood: ShrubsWood,
  hasDarkHeart: boolean,
): PlantModel {
  const shrub = createPlantShape(random, {
    inLeafAtlas: true,
    hasCloseUp: true,
    hasFarther: hasDarkHeart,
  });
  const everyRosette: SprigPlace[] = [];
  NAUPAKA_MASSES.forEach(({ centre, radii, reachBelowMiddle, share }, which) => {
    if (which === 0 && hasDarkHeart) {
      shrub.addDarkCore({
        centre: times(centre, grown),
        radius: radii[0] * grown * NAUPAKA_HEART.ofItsMass,
        halfHeight: radii[1] * grown * NAUPAKA_HEART.ofItsMass,
        segments: 6,
        rings: 3,
        onlyFromAfar: true,
        shade: NAUPAKA_HEART.shade,
        isInShade: true,
      });
    }
    const foot: Triple = [centre[0] * grown, 0, centre[2] * grown];
    shrub.turnWith(boughFrom(foot, times(centre, grown)));
    const rosettes = shrub.addLeafMass({
      centre: times(centre, grown),
      radii: times(radii, grown),
      // (the leaves cover a surface, which grows as the square; a little less, for the far side
      // of a tall bush is seen by nobody)
      sprigs: Math.round(NAUPAKA_ROSETTES * share * grown ** 1.5),
      sprigSize: NAUPAKA_ROSETTE,
      reachBelowMiddle,
      outlines,
      ...rosettesStand,
    });
    growShrubsWood(shrub, rosettes, foot, grown, wood);

    everyRosette.push(...rosettes);
  });
  return { ...shrub.model(), sprigs: everyRosette };
}

// A young naupaka (the hedge's young: kinds/naupaka.ts) is the low bush's mound a fifth of its size
// each way: a dozen rosettes of the full size, low on the sand, on a foot of stems. (The low
// bush drawn small has a doll's leaves.) It is too few leaves to have a dark inside, and its
// low rosettes are hardly darkened; its wood is thinner than a bush's, and a tan to olive brown
// (the bush's own was "short, thick, cream-white pegs, like cut chalk").
//
// It was put to fresh judges four times on 8 December 2026, five blind pairs each. It was taken
// over a hedge without young in all five. Rebuilt on that judge's words as a few rosettes held
// up to the sky on thin forking stems, it lost four of five: "spindly shuttlecocks of straight
// sticks with small tufts", taken only seen from above. The first again with every cup lit
// from the sky, to mend its black leaves: none of five, "one flat mid-green... paper cut-outs
// beside the lit mound". So its shape and its light are as they first were.
//
// The black leaves, which every judge put first ("reads as a bug up close"): the cups on the
// side of a plant away from the sun are lit as that side of a ball, the sun at noon stands only
// two fifths of the way up the southern sky (sky-config.ts), and a leaf's back is seven tenths
// of its front: 20 36 5 beside leaves at 84 129 32. In a bush that side is hidden and in the
// bush's shade. (Found by drawing only the fronts of faces, when they went; by taking every
// shadow away, when they stayed; and by lighting every corner from straight above, when they
// came to two thirds.) What mended it is light in the shade and not flatter light: the young
// are drawn with the bush's own pictures lit as a plant in the open is (looks/rosette-look.ts,
// `lookInTheOpen`; leaf-light.ts, `lightLeavesInTheOpen`), taken in all five pairs of the
// fourth round.
const YOUNG_NAUPAKA_GROWN = 0.2;
const YOUNG_NAUPAKA = {
  ...NAUPAKA_ROSETTES_STAND,
  darkensBelow: 0.25,
  isOfFewCups: true,
} as const;
// (and gathered into fewer forks: forked as finely as a bush, nine tenths of a young plant's
// triangles were its wood, 612 of 676 near the eye)
const YOUNG_NAUPAKA_WOOD: ShrubsWood = {
  ...NAUPAKA_WOOD,
  twigGroups: { round: 5, up: 2 },
  branchGroups: 2,
  thick: { stem: 0.026, branch: 0.018, twig: 0.011, tip: 0.009 },
  shade: [0.74, 0.74, 0.62],
  rootedBelow: 0.12,
};

/** A young naupaka: a dozen rosettes low on the sand, on a foot of stems. */
export function youngBeachShrub(random: Random, outlines: readonly SprigOutline[]): PlantModel {
  return naupakaMound(
    random,
    outlines,
    YOUNG_NAUPAKA_GROWN,
    YOUNG_NAUPAKA,
    YOUNG_NAUPAKA_WOOD,
    false,
  );
}
