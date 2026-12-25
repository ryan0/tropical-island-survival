import type { Triple } from '../../core/maths';
import { distanceBetween, mixed } from '../../core/triples';
import type { SprigPlace } from './leaf-masses';
import type { PlantShape } from './plant-shape';
import {
  beyond,
  forksUnder,
  meanOf,
  SHUT_BEHIND,
  upFromTheFoot,
  type Fork,
  type StemsFork,
  type WoodUnderRosettes,
} from './wood-forks';
import {
  lay,
  ofItsOwn,
  ringsAtEvenSteps,
  ringsOnACurve,
  ringsThrough,
  SIDES_OF_A_BOWED_STEM,
} from './wood-in-rings';

// The wood of a shrub whose every twig ends in a rosette of leaves (naupaka-bush.ts).

/** A twig's last stretch, this share of its length, runs along its rosette's stalk. */
const TWIG_TURNS_UP_OVER = 0.38;
/**
 * A shrub's twig goes on through the middle of its rosette, this far (m) or this share of its
 * length, whichever is less, and ends there in a point among the youngest leaves, as a bud does.
 * (Ended a centimetre short of the middle, where the near leaves all begin, it was "a flat cut
 * disc" with the sky between it and a rosette that hovered over it.)
 */
const TWIG_GOES_THROUGH = { by: 0.034, ofItsLength: 0.2 };
/**
 * It keeps its thickness, and the colour of old wood, for this share of its way and more, up to
 * so far (m) from its end; from there it draws in to its point and goes green.
 */
const TWIG_DRAWS_IN = { fromAtLeast: 0.64, over: 0.12 };

/**
 * A shrub's wood that runs up more steeply from its foot than this, as a share of straight up, is
 * under its roof of leaves: what shows of a bush's wood is what stands under its skirts.
 */
const UNDER_THE_ROOF_ABOVE = 0.3;

/** The wood of a shrub, seen at arm's length: every length of it runs along a curve, and its twigs turn up into their rosettes along the rosettes' stalks. */
export interface ShrubsWood extends WoodUnderRosettes {
  /** How thick each length is (its radius, m); `tip` is where a twig begins to draw in. */
  thick: { stem: number; branch: number; twig: number; tip: number };
  /** The colour of the last stretch of a twig, still green under the leaves it carries. As the rest if left out. */
  youngShade?: Triple;
  /**
   * For a bush whose leaves close over its wood: its colour in there, where little light comes.
   * Its branches and twigs have it, but for a twig's last stretch, and a stem goes over to it on
   * its way up. As the rest if left out.
   */
  underItsLeaves?: Triple;
  /** A stem enters the ground this far below it, and this share of the way in towards the mound's foot. */
  rootedBelow: number;
  footInwards: number;
  /** Whether its stems are drawn from afar: for a bush whose heads stand clear of the ground on bare wood. */
  stemsShowFromAfar?: boolean;
  /**
   * The middle of each length's curve is this share of its length off the straight line at most.
   * (Straight, with one sharp knee to a twig, a bush's wood was "a cage of wire".)
   */
  bows: number;
}

/**
 * The wood that carries a mound's rosettes: from each, a twig back to a fork it shares with its
 * neighbours; from each fork, a branch back to one of a few stems; and each stem down into the
 * ground by the mound's foot. Twigs are there only close up, and grow out of the rosettes they carry
 * as the eye comes near. The stems are in the nearer shapes; so are the branches, every one close up
 * and from a few steps the lowest, each one straight length, which is what shows under a crown. From
 * afar a bush whose heads stand clear of the ground has each stem as one plain length into its head.
 * (Until 7 December 2026 the branches too came only close up and from afar there was no wood: a bush
 * with nothing behind it was a crown in the air over stubs of stem, "the leaves look to be floating".)
 */
export function growShrubsWood(
  shrub: PlantShape,
  rosettes: readonly SprigPlace[],
  foot: Triple,
  grown: number,
  wood: ShrubsWood,
): void {
  const { thick, shade } = wood;
  const inside = wood.underItsLeaves ?? shade;
  const young = wood.youngShade ?? shade;

  /** A point for a curve from `from` to `to` to be drawn towards: off their middle by the wood's bow, each its own way, and a little up. */
  const bowsTowards = (from: Triple, to: Triple): Triple => {
    const bow = wood.bows * distanceBetween(from, to);
    const [x, y, z] = mixed(from, to, 0.5);
    return [
      x + (ofItsOwn(to, 9) - 0.5) * 2 * bow,
      y + (0.3 + 0.7 * ofItsOwn(to, 10)) * bow,
      z + (ofItsOwn(to, 11) - 0.5) * 2 * bow,
    ];
  };

  function growTwig(fork: Triple, rosette: SprigPlace): void {
    // It comes up into its rosette along the rosette's own stalk: straight from the fork, a
    // bush's twigs were "a bundle of skewers".
    const { faces } = rosette;
    const tip = beyond(rosette, SHUT_BEHIND);
    const length = distanceBetween(fork, tip);
    const turnsUpAt: Triple = [
      tip[0] - faces[0] * length * TWIG_TURNS_UP_OVER,
      tip[1] - faces[1] * length * TWIG_TURNS_UP_OVER,
      tip[2] - faces[2] * length * TWIG_TURNS_UP_OVER,
    ];
    // (in two pieces: a twig is as thick as a pencil, and a third piece to each was a third
    // more of a bush's triangles near the eye, for a curve that could not be told from this)
    const bud = beyond(
      rosette,
      Math.min(TWIG_GOES_THROUGH.by, TWIG_GOES_THROUGH.ofItsLength * length),
    );
    const drawsInFrom = Math.max(TWIG_DRAWS_IN.fromAtLeast, 1 - TWIG_DRAWS_IN.over / length);
    lay(
      shrub,
      ringsOnACurve(fork, turnsUpAt, bud, [
        [0, thick.twig, inside],
        [drawsInFrom, thick.tip, mixed(inside, young, 0.25)],
        [1, 0, young],
      ]),
      { opensFrom: tip, endsInARosette: true, darkTowards: foot },
    );
  }

  function growBranch(from: Triple, { at, isLowest }: Fork): void {
    const isUnderTheRoof = upFromTheFoot(at, foot) > UNDER_THE_ROOF_ABOVE;
    lay(
      shrub,
      ringsAtEvenSteps(
        [from, bowsTowards(from, at), at],
        [thick.branch, thick.twig],
        [inside, inside],
        isUnderTheRoof ? 1 : 2,
      ),
      { drawnIn: 'the close-up', sides: SIDES_OF_A_BOWED_STEM, darkTowards: foot },
    );
    // (every branch, bowed, in the full shape too was 1,300 triangles more to each bush of the
    // hedge, and 80 thousand to a frame)
    if (!isLowest) return;
    lay(shrub, ringsThrough([from, at], [thick.branch, thick.twig], [inside, inside]), {
      drawnIn: 'the full shape',
    });
  }

  function growStem({ at: fork, forks }: StemsFork): void {
    const inTheGround: Triple = [
      fork[0] + (foot[0] - fork[0]) * (1 - wood.footInwards),
      foot[1] - wood.rootedBelow,
      fork[2] + (foot[2] - fork[2]) * (1 - wood.footInwards),
    ];
    if (wood.stemsShowFromAfar === true) {
      // From afar, a stem is one plain length to its fork and one on into the middle of its head.
      const intoItsHead = meanOf(forks.map(({ at }) => at));
      const plain = ringsThrough(
        [inTheGround, fork, intoItsHead],
        [thick.stem, thick.branch, thick.twig],
        [shade, inside, inside],
      );
      for (const drawnIn of ['the simpler shape', 'the furthest shape'] as const) {
        lay(shrub, plain, { drawnIn });
      }
    }
    // (a stem comes up out of the ground steeply and leans over to its fork)
    const upright: Triple = [
      inTheGround[0] + (fork[0] - inTheGround[0]) * 0.3,
      inTheGround[1] + (fork[1] - inTheGround[1]) * 0.75,
      inTheGround[2] + (fork[2] - inTheGround[2]) * 0.3,
    ];
    const aside = bowsTowards(inTheGround, fork);
    const middle = mixed(inTheGround, fork, 0.5);
    lay(
      shrub,
      ringsAtEvenSteps(
        [
          inTheGround,
          [upright[0] + aside[0] - middle[0], upright[1], upright[2] + aside[2] - middle[2]],
          fork,
        ],
        [thick.stem, thick.branch],
        [shade, inside],
        3,
      ),
      { drawnIn: 'the nearer shapes', sides: SIDES_OF_A_BOWED_STEM, darkTowards: foot },
    );
  }

  const stems = forksUnder(rosettes, foot, grown, wood);
  for (const { forks } of stems) {
    for (const fork of forks) for (const rosette of fork.rosettes) growTwig(fork.at, rosette);
  }
  for (const stem of stems) {
    for (const fork of stem.forks) growBranch(stem.at, fork);
    growStem(stem);
  }
}
