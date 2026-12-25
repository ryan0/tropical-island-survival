import { lengthOfSides, type Triple } from '../../core/maths';
import { wayFrom } from '../../core/triples';
import { type Bough, boughFrom } from './boughs';
import type { PlantModel } from './plant-shape';
import { ROOTS_RUN_OUT } from './rosette-tree';
import type { Limb } from './rosette-wood';
import { closedBetween, pastIt } from './tree-frames';
import { createWoodRuns, type WoodItLeaves } from './wood-runs';

// A Pisonia's stems and limbs, for the shapes of it in pisonia-tree.ts: each stem on a foot of roots,
// and each limb out of the stem that carries it.

/** One of a grove tree's stems: where it leaves the ground, the knee it bends at, the fork it ends in, how thick it is at breast height, which limbs it carries, and its foot's ridges (so many, the first so far round). */
interface GroveStem {
  foot: Triple;
  knee: Triple;
  fork: Triple;
  radius: number;
  limbs: readonly number[];
  ridges: readonly [count: number, turn: number];
}

/** A shape of grove tree: where its limbs' masses of leaves are, and its stems. */
export interface GroveShape {
  limbs: readonly Limb[];
  stems: readonly GroveStem[];
}

const GROVE_WOOD = {
  // A stem is so thick, as shares of its thickness at breast height: under the ground, at its
  // shin, its knee and its fork (its foot's rings between the first two are `atItsFoot`); its
  // shin is this share of the way from foot to knee; and it stands so far under the ground.
  // Its foot is not round: it stands out in ridges where its roots leave it. (Sheer and
  // round, a stem was a pipe stood on the litter; with roots of their own shapes pegged into
  // it, it stood on claws.)
  // (And it spreads in its last hand's height: its ankle, so far above the ground, is hardly
  // thicker than its shin. Spread evenly from the ground to its shin, half a metre up, a foot
  // was a post that widened: "the ground at base of tree... should more visually match the
  // fact there is a tree sprouting from it", 7 December 2026.)
  stem: {
    // (Its foot is roots, as the Cordia's: ridges of its own skin that run out a pace and go
    // under, 8 December 2026. `atItsFoot` is its rings where they lie: how far over the
    // ground each is, how thick the stem is there, and by how much its roots stand out. A
    // stem's roots reach away from the clump it stands in, and a quarter as far towards its
    // neighbours. Before them it was a swollen bell, hardly ridged: with ridges as deep as
    // the darker trees' and no light on their flanks it had stood in flat fins, "a tent's
    // flaps", and as a bell it was "a pipe on a flange with a hard round rim". Fewer roots
    // to a stem and none on its slender ones lost five blind pairs of five: "pipes or sawn
    // posts".)
    thick: [2.3, 1.08, 0.94, 0.74],
    // (They go under within a long stride of the trunk's axis, half as far as before: longer,
    // and as thin as they were long, they "lie on the ground like horns", 24 December 2026.
    // And they are broader: `rootsNarrow` is how much each narrows as it runs out.)
    // (Taller and narrower, so that their backs might be round, its roots lost three blind
    // pairs of three to these: "knife-crested, flat-flanked", "a ruled line".)
    atItsFoot: [
      // (Its roots go on down under the litter: ending at the ground's own height they stopped
      // there as blunt stubs, and where the ground falls away they stood out of it.)
      { up: -0.3, thick: 1.8, ridgedBy: 1.75 },
      { up: -0.15, thick: 1.7, ridgedBy: 1.4 },
      { up: -0.045, thick: 1.6, ridgedBy: 1.08 },
      { up: 0.015, thick: 1.52, ridgedBy: 0.86 },
      { up: 0.08, thick: 1.43, ridgedBy: 0.64 },
      { up: 0.2, thick: 1.28, ridgedBy: 0.34 },
      { up: 0.4, thick: 1.15, ridgedBy: 0.11 },
    ],
    ridgedUnderGround: 1.2,
    rootsNarrow: 0.8,
    ridgedAtShin: 0.03,
    reachesTowardsItsNeighbours: 0.25,
    // (its bark is pale: it takes this share of a foot's stain and of the dark of its nooks)
    darkened: 0.45,
    shinAt: 0.24,
    underGround: 1,
    // (enough sides that a ridge is rounded: with twelve, each was a spike of two faces)
    sides: 16,
  },
  // A limb goes out and up in three reaches, bowing a little to one side on the way (a straight
  // one is a candlestick's): so thick at each, as shares of its stem's thickness, and at its end.
  limb: { thick: [0.42, 0.27], atEnd: 0.07, sides: 6, bows: 0.6 },
  forks: { runsOn: 0.9, closesTo: 0.15, beginsInside: 1.1 },
  bark: { round: 5, metresAlong: 0.32 },
};

/** The stem that carries a limb, and where the limb's reaches and its end are. */
export function groveLimb(
  shape: GroveShape,
  which: number,
): { stem: GroveStem; points: Triple[]; bough: Bough } {
  const stem = shape.stems.find(({ limbs }) => limbs.includes(which));
  if (stem === undefined) throw new Error(`no stem of the grove tree carries limb ${which}`);
  const [x, y, z] = shape.limbs[which];
  const { fork } = stem;
  const rise = y - fork[1];
  const outX = x - fork[0];
  const outZ = z - fork[2];
  const bow = (which % 2 === 0 ? 1 : -1) * GROVE_WOOD.limb.bows;
  return {
    stem,
    bough: boughFrom(fork, [x, y, z]),
    points: [
      [
        fork[0] + outX * 0.3 - outZ * 0.06 * bow,
        fork[1] + rise * 0.3,
        fork[2] + outZ * 0.3 + outX * 0.06 * bow,
      ],
      [
        fork[0] + outX * 0.62 + outZ * 0.1 * bow,
        fork[1] + rise * 0.68,
        fork[2] + outZ * 0.62 - outX * 0.1 * bow,
      ],
      [fork[0] + outX * 0.92, y - 0.5, fork[2] + outZ * 0.92],
    ],
  };
}

/**
 * A limb is so thick where it begins inside the wood it leaves, as a share of that wood's
 * thickness, and thins to its own once it is out: begun at its own thickness, it stood out of
 * the end of a pipe, "a visible collar".
 */
const AS_THICK_AS_WHAT_IT_LEAVES = 0.96;

/** A grove tree's stems and limbs. */
export function groveWood(shape: GroveShape): PlantModel {
  const { stem: stems, limb: limbs, forks, bark } = GROVE_WOOD;
  const { model, run } = createWoodRuns(bark.metresAlong, true);
  const barkOf = new Map<GroveStem, WoodItLeaves['bark']>();
  for (const stem of shape.stems) {
    const { foot, knee, fork, radius, ridges, limbs: carried } = stem;
    const atFork = radius * stems.thick[3];
    const shin: Triple = [
      foot[0] + (knee[0] - foot[0]) * stems.shinAt,
      foot[1] + (knee[1] - foot[1]) * stems.shinAt,
      foot[2] + (knee[2] - foot[2]) * stems.shinAt,
    ];
    // (a ring of its foot stands on the stem's own line, so far over the ground)
    const overItsFoot = (up: number): Triple => [
      foot[0] + ((shin[0] - foot[0]) * up) / (shin[1] - foot[1]),
      foot[1] + up,
      foot[2] + ((shin[2] - foot[2]) * up) / (shin[1] - foot[1]),
    ];
    const fromTheClumpsMiddle = lengthOfSides(foot[0], foot[2]);
    const itsBark = run({
      points: [
        [foot[0], foot[1] - stems.underGround, foot[2]],
        ...stems.atItsFoot.map(({ up }) => overItsFoot(up)),
        shin,
        knee,
        fork,
        closedBetween(
          knee,
          fork,
          carried.map((which) => groveLimb(shape, which).points[0]),
          atFork * forks.runsOn,
        ),
      ],
      radii: [
        radius * stems.thick[0],
        ...stems.atItsFoot.map(({ thick }) => radius * thick),
        ...stems.thick.slice(1).map((share) => radius * share),
        atFork * forks.closesTo,
      ],
      sides: stems.sides,
      barkRound: bark.round,
      flutes: {
        count: ridges[0],
        turn: ridges[1],
        by: [
          stems.ridgedUnderGround,
          ...stems.atItsFoot.map(({ ridgedBy }) => ridgedBy),
          stems.ridgedAtShin,
        ],
        ...ROOTS_RUN_OUT,
        narrows: stems.rootsNarrow,
        darkened: stems.darkened,
        facesOut:
          fromTheClumpsMiddle === 0
            ? undefined
            : {
                x: foot[0] / fromTheClumpsMiddle,
                z: foot[2] / fromTheClumpsMiddle,
                least: stems.reachesTowardsItsNeighbours,
              },
      },
    });
    barkOf.set(stem, itsBark);
  }
  // (the fork among a stem's points: after the one under the ground, its foot's, its shin and its knee)
  const forkIsPoint = stems.atItsFoot.length + 3;
  for (const which of shape.limbs.keys()) {
    const { stem, points, bough } = groveLimb(shape, which);
    const itsBark = barkOf.get(stem);
    if (itsBark === undefined) throw new Error('a stem of the grove tree has no bark');
    const atFork = stem.radius * stems.thick[3];
    const inside = atFork * forks.beginsInside;
    const kneeToFork = wayFrom(stem.knee, stem.fork);
    run({
      points: [pastIt(stem.knee, stem.fork, -inside), ...points],
      radii: [
        atFork * AS_THICK_AS_WHAT_IT_LEAVES,
        ...limbs.thick.map((share) => stem.radius * share),
        limbs.atEnd,
      ],
      sides: limbs.sides,
      barkRound: bark.round,
      leaves: {
        runs: kneeToFork,
        bark: itsBark,
        at: forkIsPoint - inside / lengthOfSides(...kneeToFork),
      },
      bough,
    });
  }
  return model();
}
