import { FULL_TURN, type Triple } from '../../core/maths';
import { distanceBetween } from '../../core/triples';
import {
  pandanusFrame,
  OLD_PANDANUS,
  type PandanusShape,
  trunkAt,
  YOUNG_PANDANUS,
} from './pandanus-shape';
import type { PlantModel } from './plant-shape';
import { createWoodRuns } from './wood-runs';
import { frameWood } from './tree-frames';

// A screw pine's wood (pandanus-shape.ts): its trunk and branches, and the cone of roots that
// carries them.

/** The pandanus's trunk and branches, to be drawn with its ringed bark. */
export function pandanusWood(): PlantModel {
  return frameWood(pandanusFrame(YOUNG_PANDANUS), YOUNG_PANDANUS.heads);
}

/** The larger, older pandanus's trunk and branches. */
export function pandanusOldWood(): PlantModel {
  return frameWood(pandanusFrame(OLD_PANDANUS), OLD_PANDANUS.heads);
}

// The prop roots. A real one leaves the trunk's side, bows out and comes down to the ground like
// a tent's rope; the higher it leaves, the further out it lands; and no two cross. Ours are made
// so: each has a side of the trunk to itself (its own direction out from the trunk's middle, in
// which it stays from top to foot) and begins inside the trunk, so that none can pass through
// another or through the trunk; and neighbours leave at heights well apart, so that they do not
// crowd where they meet it. (Twenty straight sticks aimed at the trunk's middle ran into one
// another and into it, 6 December 2026.)
const PROP_ROOTS = {
  // (few enough, and spread enough, that the ground shows between them: thirty-four close
  // together were one pale fluted bell from afar)
  count: 21,
  /** The heights at which they leave the trunk, the lowest and the highest. */
  leaves: [0.4, 1.3],
  /** How far from the trunk's foot they reach the ground, by how high they left it: a cone. */
  lands: [0.24, 0.95],
  /** From a thumb thick to a wrist. */
  thickness: [0.017, 0.04],
  /** How far out of the straight line a root bows, as a share of its length. */
  bows: 0.13,
  /** A root's top is this share of the trunk's thickness from its middle, well inside its bark; its foot this far under the ground. */
  topInside: 0.2,
  footUnder: 0.9,
  /** Its bark's picture goes along it once in so many metres. */
  metresAlong: 0.25,
  /** A root springs this far out of the trunk before it turns down. */
  springsOut: 0.07,
  /** A few more leave from just under the fork and land far out: how far under it each leaves, and how far out it lands. */
  fromHighUp: [
    [0.18, 1.05],
    [0.1, 1.2],
  ],
} as const;

/** The pandanus's prop roots, to be drawn with their own bark. */
export function pandanusRoots(): PlantModel {
  return rootsOf(YOUNG_PANDANUS);
}

/** The larger, older pandanus's prop roots. */
export function pandanusOldRoots(): PlantModel {
  return rootsOf(OLD_PANDANUS);
}

/** A shape's prop roots. */
function rootsOf(shape: PandanusShape): PlantModel {
  const roots = PROP_ROOTS;
  const { wood, model, run } = createWoodRuns(roots.metresAlong);
  // A root begins at `within`, inside the trunk, thick as a collar, springs out and down to its
  // `shoulder`, and turns down from there to its foot: begun at its own height and angle it was
  // a cut end "leaning on the trunk like a stake", and leaving it nearly along it, "a plank".
  const root = (
    within: Triple,
    shoulder: Triple,
    bend: Triple,
    foot: Triple,
    thickness: number,
    isFromAfar: boolean,
  ) => {
    run({
      points: [within, shoulder, bend, foot],
      radii: [thickness * 1.5, thickness * 1.1, thickness, thickness * 1.08],
      // (round: five-sided, it was a plank)
      sides: 7,
      barkRound: 1,
      thin: { lengthsAtMost: 2 },
    });
    if (!isFromAfar) return;
    // (from afar straight and three-sided)
    wood.addStem({
      from: foot,
      to: within,
      fromRadius: thickness * 1.3,
      toRadius: thickness * 1.3,
      bark: { atFoot: 0, atTop: 4 },
      barkRound: 1,
      sides: 3,
      drawnIn: 'the simpler shape',
    });
  };
  for (let k = 0; k < roots.count + roots.fromHighUp.length; k++) {
    // Its own side of the trunk, a little off the even spacing; and how high it leaves, which
    // steps round the trunk so that a root's neighbours leave well above or below it.
    const way =
      ((k + 0.3 * Math.sin(k * 5.1)) / roots.count) * FULL_TURN +
      (k >= roots.count ? 0.4 : 0) +
      shape.rootsTurned;
    const high = ((k * 7) % roots.count) / (roots.count - 1);
    // (the last few leave from under the fork and land far out, as a pandanus's highest do)
    const fromHighUp = k >= roots.count ? roots.fromHighUp[k - roots.count] : null;
    const leavesAt =
      fromHighUp === null
        ? roots.leaves[0] + (roots.leaves[1] - roots.leaves[0]) * high
        : shape.forks[1] - fromHighUp[0];
    const landsAt = fromHighUp?.[1] ?? roots.lands[0] + (roots.lands[1] - roots.lands[0]) * high;
    const thick = (0.5 + 0.5 * Math.sin(k * 2.7)) ** 2;
    const thickness = roots.thickness[0] + (roots.thickness[1] - roots.thickness[0]) * thick;
    const outX = Math.cos(way);
    const outZ = Math.sin(way);
    const { radius, leans } = trunkAt(shape, leavesAt);
    const within: Triple = [
      leans + outX * radius * roots.topInside,
      leavesAt + 0.03,
      outZ * radius * roots.topInside,
    ];
    const outAtShoulder = radius + roots.springsOut * (0.6 + 0.8 * high);
    const shoulder: Triple = [
      leans + outX * outAtShoulder,
      leavesAt - roots.springsOut * 1.2,
      outZ * outAtShoulder,
    ];
    const foot: Triple = [outX * landsAt, -roots.footUnder, outZ * landsAt];
    const length = distanceBetween(shoulder, foot);
    // (no two bow alike: some hang nearly straight, and each sways a finger's width to one side)
    const bow = roots.bows * length * (0.25 + 0.75 * (0.5 + 0.5 * Math.sin(k * 3.3 + 1)));
    const sways = 0.014 * Math.sin(k * 4.7);
    const bend: Triple = [
      (shoulder[0] + foot[0]) / 2 + outX * bow - outZ * sways,
      (shoulder[1] + foot[1]) / 2 + bow * 0.45,
      (shoulder[2] + foot[2]) / 2 + outZ * bow + outX * sways,
    ];
    root(within, shoulder, bend, foot, thickness, k % 2 === 0);
  }
  return model();
}
