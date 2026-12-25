import { FULL_TURN, lengthOfSides, type Triple } from '../../core/maths';
import { mixed } from '../../core/triples';
import type { SprigPlace } from './leaf-masses';

// Where the wood forks that carries rosettes of leaves, each at the end of a twig: for the shrubs that
// grow so (shrubs-wood.ts) and for the crowns of the trees that do (crowns-wood.ts).

/** Where a limb ends, and the size of the mass of leaves it carries. */
export type Limb = readonly [x: number, y: number, z: number, size: number];

export interface WoodUnderRosettes {
  twigGroups: { round: number; up: number };
  branchGroups: number;
  forksAt: { branch: number; twig: number };
  /** Its colour, as a multiple of the atlas's bark, which is a tan. */
  shade: Triple;
}

export function meanOf(points: readonly Triple[]): Triple {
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

/** How far round a foot and how far up from it a point lies, each as a share of the whole way. */
const roundTheFoot = ([x, , z]: Triple, foot: Triple) =>
  Math.atan2(z - foot[2], x - foot[0]) / FULL_TURN + 0.5;
export const upFromTheFoot = ([x, y, z]: Triple, foot: Triple) =>
  Math.atan2(y - foot[1], lengthOfSides(x - foot[0], z - foot[2])) / (FULL_TURN / 4);

/** A fork that bears some twigs, each with its rosette; and one of the lowest, whose branch shows under the crown. */
export interface Fork {
  at: Triple;
  rosettes: readonly SprigPlace[];
  isLowest: boolean;
}

/** A fork that bears some of those, at the end of a stem. */
export interface StemsFork {
  at: Triple;
  forks: readonly Fork[];
}

/**
 * Where the wood forks that carries some rosettes: they are gathered by where they lie round the
 * foot and how high, and those groups again.
 */
export function forksUnder(
  rosettes: readonly SprigPlace[],
  foot: Triple,
  grown: number,
  { twigGroups, branchGroups, forksAt }: WoodUnderRosettes,
): StemsFork[] {
  const round = Math.round(twigGroups.round * Math.sqrt(grown));
  const up = Math.round(twigGroups.up * Math.sqrt(grown));
  const forks = gathered(
    rosettes,
    ({ centre }) =>
      Math.min(round - 1, Math.floor(roundTheFoot(centre, foot) * round)) * 16 +
      Math.min(up - 1, Math.max(0, Math.floor(upFromTheFoot(centre, foot) * up))),
  ).map((group): Fork => ({
    at: mixed(foot, meanOf(group.map(({ centre }) => centre)), forksAt.twig),
    rosettes: group,
    isLowest: upFromTheFoot(group[0].centre, foot) * up < 1,
  }));
  return gathered(forks, ({ at }) =>
    Math.min(branchGroups - 1, Math.floor(roundTheFoot(at, foot) * branchGroups)),
  ).map((group) => ({
    at: mixed(foot, meanOf(group.map(({ at }) => at)), forksAt.branch),
    forks: group,
  }));
}

/** A point so far beyond a rosette's middle along the way it faces (m), or, below nought, behind it. */
export const beyond = ({ centre, faces }: SprigPlace, by: number): Triple => [
  centre[0] + faces[0] * by,
  centre[1] + faces[1] * by,
  centre[2] + faces[2] * by,
];
/** A twig is shut at a point a little behind its rosette's middle, in the cup (m). */
export const SHUT_BEHIND = -0.01;
