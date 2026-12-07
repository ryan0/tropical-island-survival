import { FULL_TURN, type Triple } from '../../core/maths';
import type { SprigPlace } from './leaf-masses';
import type { PlantShape } from './plant-shape';

// The wood that carries rosettes of leaves: for the shrubs whose every twig ends in one
// (leafy-plants.ts) and for the crowns of the trees that grow so (rosette-trees.ts).

/** Where a limb ends, and the size of the mass of leaves it carries. */
export type Limb = readonly [x: number, y: number, z: number, size: number];

/** A twig's last stretch, this share of its length, runs along its rosette's stalk. */
const TWIG_TURNS_UP_OVER = 0.38;
export interface Wood {
  twigGroups: { round: number; up: number };
  branchGroups: number;
  forksAt: { branch: number; twig: number };
  thick: { stem: number; branch: number; twig: number; tip: number };
  /** Its colour, as a multiple of the atlas's bark, which is a tan. */
  shade: Triple;
  /** A stem enters the ground this far below it, and this share of the way in towards the mound's foot. */
  rootedBelow: number;
  footInwards: number;
  /** Whether a twig turns up into its rosette along the rosette's stalk: a shrub's at arm's length; a tree's crown is not seen so near, and is spared the triangles. */
  twigsTurnUp: boolean;
  /**
   * Whether its branches are there from afar, as its stems are, and not only close up. A
   * tree's crown is looked up into from metres off: with its branches there only close up, its
   * rosettes hung in the sky.
   */
  branchesFromAfar?: boolean;
}

const midway = (a: Triple, b: Triple, share: number): Triple => [
  a[0] + (b[0] - a[0]) * share,
  a[1] + (b[1] - a[1]) * share,
  a[2] + (b[2] - a[2]) * share,
];

function meanOf(points: readonly Triple[]): Triple {
  const sum: [number, number, number] = [0, 0, 0];
  for (const [x, y, z] of points) {
    sum[0] += x;
    sum[1] += y;
    sum[2] += z;
  }
  return [sum[0] / points.length, sum[1] / points.length, sum[2] / points.length];
}

/** The things gathered by a key, in the order the keys were first met. */
function gathered<Thing>(things: readonly Thing[], keyOf: (thing: Thing) => number): Thing[][] {
  const groups = new Map<number, Thing[]>();
  for (const thing of things) {
    const key = keyOf(thing);
    const group = groups.get(key);
    if (group === undefined) groups.set(key, [thing]);
    else group.push(thing);
  }
  return [...groups.values()];
}

/**
 * The wood that carries a mound's rosettes: from each, a twig back to a fork it shares with its
 * neighbours; from each fork, a branch back to one of a few stems; and each stem down into the
 * ground by the mound's foot (or, for a tree's crown, back to the end of the limb that is its foot). Twigs and branches are there only close up, and grow out of what
 * they carry as the eye comes near; the stems are in the nearer shapes; from afar there is none.
 */
export function growWoodUnder(
  shrub: PlantShape,
  rosettes: readonly SprigPlace[],
  foot: Triple,
  grown: number,
  wood: Wood,
): void {
  const round = Math.round(wood.twigGroups.round * Math.sqrt(grown));
  const up = Math.round(wood.twigGroups.up * Math.sqrt(grown));
  const roundTheFoot = ([x, , z]: Triple) => Math.atan2(z - foot[2], x - foot[0]) / FULL_TURN + 0.5;
  const upFromTheFoot = ([x, y, z]: Triple) =>
    Math.atan2(y - foot[1], Math.hypot(x - foot[0], z - foot[2])) / (FULL_TURN / 4);
  const stem = (from: Triple, to: Triple, fromRadius: number, toRadius: number) => ({
    from,
    to,
    fromRadius,
    toRadius,
    barkStart: 0,
    barkSpan: 0.05,
    shade: wood.shade,
    sides: 3,
  });

  const twigGroups = gathered(
    rosettes,
    ({ centre }) =>
      Math.min(round - 1, Math.floor(roundTheFoot(centre) * round)) * 16 +
      Math.min(up - 1, Math.max(0, Math.floor(upFromTheFoot(centre) * up))),
  );
  const forks = twigGroups.map((group) => {
    const fork = midway(foot, meanOf(group.map(({ centre }) => centre)), wood.forksAt.twig);
    for (const { centre, faces } of group) {
      // (a twig ends a little behind its rosette's middle, in the cup)
      const tip: Triple = [
        centre[0] - faces[0] * 0.01,
        centre[1] - faces[1] * 0.01,
        centre[2] - faces[2] * 0.01,
      ];
      if (!wood.twigsTurnUp) {
        shrub.addStem({ ...stem(fork, tip, wood.thick.twig, wood.thick.tip), opensFrom: tip });
        continue;
      }
      // It comes up into its rosette along the rosette's own stalk: straight from the fork, a
      // bush's twigs were "a bundle of skewers".
      const length = Math.hypot(tip[0] - fork[0], tip[1] - fork[1], tip[2] - fork[2]);
      const knee: Triple = [
        tip[0] - faces[0] * length * TWIG_TURNS_UP_OVER,
        tip[1] - faces[1] * length * TWIG_TURNS_UP_OVER,
        tip[2] - faces[2] * length * TWIG_TURNS_UP_OVER,
      ];
      const atKnee = (wood.thick.twig + wood.thick.tip) / 2;
      shrub.addStem({ ...stem(fork, knee, wood.thick.twig, atKnee), opensFrom: tip });
      shrub.addStem({ ...stem(knee, tip, atKnee, wood.thick.tip), opensFrom: tip });
    }
    return fork;
  });
  const branchGroups = gathered(forks, (fork) =>
    Math.min(wood.branchGroups - 1, Math.floor(roundTheFoot(fork) * wood.branchGroups)),
  );
  for (const group of branchGroups) {
    const fork = midway(foot, meanOf(group), wood.forksAt.branch);
    for (const twigFork of group) {
      // (a shrub's branch too is there only close up, and grows out of the fork it carries)
      shrub.addStem(
        wood.branchesFromAfar === true
          ? {
              ...stem(fork, twigFork, wood.thick.branch, wood.thick.twig),
              drawnIn: 'the nearer shapes',
            }
          : { ...stem(fork, twigFork, wood.thick.branch, wood.thick.twig), opensFrom: twigFork },
      );
    }
    const inTheGround: Triple = [
      fork[0] + (foot[0] - fork[0]) * (1 - wood.footInwards),
      foot[1] - wood.rootedBelow,
      fork[2] + (foot[2] - fork[2]) * (1 - wood.footInwards),
    ];
    shrub.addStem({
      ...stem(inTheGround, fork, wood.thick.stem, wood.thick.branch),
      drawnIn: 'the nearer shapes',
    });
  }
}
