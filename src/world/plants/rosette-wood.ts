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
  /**
   * For a crown looked up into from underneath, where straight twigs from one point were the
   * spokes of an umbrella: each twig has a knee, this share of its length off the straight
   * line, and a fork's twigs leave their branch one after another over this share of its end.
   * Its branches, where they are there from afar, have a knee likewise.
   */
  twigsCrook?: { by: number; leaveOver: number };
}

/** A number from 0 to 1 that is a point's own: the same wherever it is asked, and no stream's. */
function ofItsOwn([x, y, z]: Triple, which: number): number {
  const mixed = Math.sin(x * 12.9898 + y * 51.431 + z * 78.233 + which * 37.719) * 43758.5453;
  return mixed - Math.floor(mixed);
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
  const stem = (from: Triple, to: Triple, fromRadius: number, toRadius: number) => {
    // (its rings square to its own way: level, a branch that ran nearly level was a flat ribbon)
    const runs: Triple = [to[0] - from[0], to[1] - from[1], to[2] - from[2]];
    return {
      from,
      to,
      fromRadius,
      toRadius,
      barkStart: 0,
      barkSpan: 0.05,
      shade: wood.shade,
      sides: 3,
      runs: { atFoot: runs, atTop: runs },
    };
  };

  const twigGroups = gathered(
    rosettes,
    ({ centre }) =>
      Math.min(round - 1, Math.floor(roundTheFoot(centre) * round)) * 16 +
      Math.min(up - 1, Math.max(0, Math.floor(upFromTheFoot(centre) * up))),
  );
  const forks = twigGroups.map((group) =>
    midway(foot, meanOf(group.map(({ centre }) => centre)), wood.forksAt.twig),
  );
  const branchGroups = gathered(forks, (fork) =>
    Math.min(wood.branchGroups - 1, Math.floor(roundTheFoot(fork) * wood.branchGroups)),
  );
  const branchForks = branchGroups.map((group) => midway(foot, meanOf(group), wood.forksAt.branch));
  const branchForkOf = new Map<Triple, Triple>();
  branchGroups.forEach((group, which) => {
    for (const twigFork of group) branchForkOf.set(twigFork, branchForks[which]);
  });

  twigGroups.forEach((group, which) => {
    const fork = forks[which];
    for (const { centre, faces } of group) {
      // (a twig ends a little behind its rosette's middle, in the cup)
      const tip: Triple = [
        centre[0] - faces[0] * 0.01,
        centre[1] - faces[1] * 0.01,
        centre[2] - faces[2] * 0.01,
      ];
      const atKnee = (wood.thick.twig + wood.thick.tip) / 2;
      if (!wood.twigsTurnUp) {
        const crook = wood.twigsCrook;
        if (crook === undefined) {
          shrub.addStem({ ...stem(fork, tip, wood.thick.twig, wood.thick.tip), opensFrom: tip });
          continue;
        }
        const leavesAt = midway(
          fork,
          branchForkOf.get(fork) ?? fork,
          crook.leaveOver * ofItsOwn(tip, 0),
        );
        const aside =
          Math.hypot(tip[0] - leavesAt[0], tip[1] - leavesAt[1], tip[2] - leavesAt[2]) *
          crook.by *
          2;
        const straight = midway(leavesAt, tip, 0.35 + 0.3 * ofItsOwn(tip, 1));
        const knee: Triple = [
          straight[0] + (ofItsOwn(tip, 2) - 0.5) * aside,
          straight[1] + (ofItsOwn(tip, 3) - 0.5) * aside,
          straight[2] + (ofItsOwn(tip, 4) - 0.5) * aside,
        ];
        shrub.addStem({ ...stem(leavesAt, knee, wood.thick.twig, atKnee), opensFrom: tip });
        shrub.addStem({ ...stem(knee, tip, atKnee, wood.thick.tip), opensFrom: tip });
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
      shrub.addStem({ ...stem(fork, knee, wood.thick.twig, atKnee), opensFrom: tip });
      shrub.addStem({ ...stem(knee, tip, atKnee, wood.thick.tip), opensFrom: tip });
    }
  });
  // A length of wood that is there from afar: straight, or with a knee of its own if the
  // crown's wood is crooked.
  const fromAfar = (from: Triple, to: Triple, fromRadius: number, toRadius: number) => {
    const crook = wood.twigsCrook;
    if (crook === undefined) {
      shrub.addStem({ ...stem(from, to, fromRadius, toRadius), drawnIn: 'the nearer shapes' });
      return;
    }
    const aside = Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]) * crook.by * 2;
    const straight = midway(from, to, 0.4 + 0.25 * ofItsOwn(to, 5));
    const knee: Triple = [
      straight[0] + (ofItsOwn(to, 6) - 0.5) * aside,
      straight[1] + (ofItsOwn(to, 7) - 0.5) * aside,
      straight[2] + (ofItsOwn(to, 8) - 0.5) * aside,
    ];
    const atKnee = (fromRadius + toRadius) / 2;
    shrub.addStem({ ...stem(from, knee, fromRadius, atKnee), drawnIn: 'the nearer shapes' });
    shrub.addStem({ ...stem(knee, to, atKnee, toRadius), drawnIn: 'the nearer shapes' });
  };
  branchGroups.forEach((group, which) => {
    const fork = branchForks[which];
    for (const twigFork of group) {
      // (a shrub's branch too is there only close up, and grows out of the fork it carries)
      if (wood.branchesFromAfar === true) {
        fromAfar(fork, twigFork, wood.thick.branch, wood.thick.twig);
      } else {
        shrub.addStem({
          ...stem(fork, twigFork, wood.thick.branch, wood.thick.twig),
          opensFrom: twigFork,
        });
      }
    }
    const inTheGround: Triple = [
      fork[0] + (foot[0] - fork[0]) * (1 - wood.footInwards),
      foot[1] - wood.rootedBelow,
      fork[2] + (foot[2] - fork[2]) * (1 - wood.footInwards),
    ];
    if (wood.branchesFromAfar === true) {
      fromAfar(inTheGround, fork, wood.thick.stem, wood.thick.branch);
    } else {
      shrub.addStem({
        ...stem(inTheGround, fork, wood.thick.stem, wood.thick.branch),
        drawnIn: 'the nearer shapes',
      });
    }
  });
}
