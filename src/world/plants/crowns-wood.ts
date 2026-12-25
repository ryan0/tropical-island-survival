import type { Triple } from '../../core/maths';
import { distanceBetween, mixed } from '../../core/triples';
import type { SprigPlace } from './leaf-masses';
import type { PlantShape } from './plant-shape';
import {
  beyond,
  forksUnder,
  SHUT_BEHIND,
  upFromTheFoot,
  type WoodUnderRosettes,
} from './wood-forks';
import {
  lay,
  ofItsOwn,
  ringsAtEvenSteps,
  ringsThrough,
  SIDES_OF_A_BOWED_STEM,
} from './wood-in-rings';

// The wood in the crown of a tree whose every twig ends in a rosette of leaves (rosette-tree.ts).

/**
 * A tree's twig, which comes to its rosette aslant, goes this far through it (m) and ends there in
 * a point: a twig keeps its thickness to its knee and draws in from there. (A point is a triangle
 * less to each side, and a tree has some hundreds of twigs.)
 */
const A_TREES_TWIG_GOES_THROUGH = 0.02;

/** A tree's twigs that climb more steeply than this from the end of their limb are above the rest of its crown. */
const UNDER_A_CROWNS_TOP_ABOVE = 0.28;

/**
 * And near to, the wood of a tree's crown bends in so many lengths, a stem's in one more, and is
 * round from this thickness on (m): with every branch of every crown as round as its stems, a
 * grove was 26 thousand triangles more to a frame.
 */
const A_CROWNS_WOOD = { lengths: 2, isRoundFrom: 0.034 };

/**
 * The wood of a tree's crown, which is looked up into from metres off: its branches are there from
 * afar, as its stems are, and not only close up. (With its branches there only close up, its
 * rosettes hung in the sky.)
 */
export interface CrownsWood extends WoodUnderRosettes {
  thick: { stem: number; branch: number; twig: number };
  /**
   * Its colour where it leaves its limb, which wears bark of its own picture: in one grey from
   * there on, a brown limb ended in "angular grey pipes".
   */
  shadeAtLimb?: Triple;
  /**
   * Straight twigs from one point, seen from underneath, were the spokes of an umbrella: each twig
   * has a knee, this share of its length off the straight line, and a fork's twigs leave their
   * branch one after another over this share of its end. Its branches and stems have a knee likewise.
   */
  crooks: { by: number; leaveOver: number };
}

/**
 * The wood that carries a tree's crown: twigs, branches and stems as a shrub's, back to the end of
 * the limb that bears them (`foot`).
 */
export function growCrownsWood(
  crown: PlantShape,
  rosettes: readonly SprigPlace[],
  foot: Triple,
  wood: CrownsWood,
): void {
  const { thick, shade, crooks } = wood;

  /** A point off the straight line, `by` of the way's length at most, some way along it; `salt` tells one use from another. */
  const kneeOf = (from: Triple, to: Triple, along: readonly [number, number], salt: number) => {
    const aside = distanceBetween(from, to) * crooks.by * 2;
    const [x, y, z] = mixed(from, to, along[0] + along[1] * ofItsOwn(to, salt));
    return [
      x + (ofItsOwn(to, salt + 1) - 0.5) * aside,
      y + (ofItsOwn(to, salt + 2) - 0.5) * aside,
      z + (ofItsOwn(to, salt + 3) - 0.5) * aside,
    ] as const;
  };

  function growTwig(fork: Triple, branchFork: Triple, rosette: SprigPlace): void {
    const tip = beyond(rosette, SHUT_BEHIND);
    const end = beyond(rosette, A_TREES_TWIG_GOES_THROUGH);
    const leavesAt = mixed(fork, branchFork, crooks.leaveOver * ofItsOwn(tip, 0));
    // (a twig that climbs to the crown's top has the crown between it and an eye underneath,
    // and is one straight length: a third of the twigs, and an eighth of a near crown's triangles)
    const isStraight = upFromTheFoot(rosette.centre, foot) > UNDER_A_CROWNS_TOP_ABOVE;
    const rings = isStraight
      ? ringsThrough([leavesAt, end], [thick.twig, 0], [shade, shade])
      : ringsThrough(
          [leavesAt, kneeOf(leavesAt, tip, [0.35, 0.3], 1), end],
          [thick.twig, thick.twig, 0],
          [shade, shade, shade],
        );
    lay(crown, rings, { opensFrom: tip });
  }

  /** A length of wood that is there from afar, with a knee of its own; near to, that knee is a bend, and the wood round. */
  function growLength(
    from: Triple,
    to: Triple,
    radii: readonly [number, number],
    shadeAtFoot: Triple,
  ): void {
    const knee = kneeOf(from, to, [0.4, 0.25], 5);
    lay(
      crown,
      ringsThrough(
        [from, knee, to],
        [radii[0], (radii[0] + radii[1]) / 2, radii[1]],
        [shadeAtFoot, mixed(shadeAtFoot, shade, 0.5), shade],
      ),
      { drawnIn: 'the full shape' },
    );
    // (a curve passes half way between its middle and what it is drawn towards: through the knee,
    // so that the branch is where it is from further off)
    const middle = mixed(from, to, 0.5);
    const isRound = radii[0] >= A_CROWNS_WOOD.isRoundFrom;
    lay(
      crown,
      ringsAtEvenSteps(
        [from, [2 * knee[0] - middle[0], 2 * knee[1] - middle[1], 2 * knee[2] - middle[2]], to],
        radii,
        [shadeAtFoot, shade],
        A_CROWNS_WOOD.lengths + (isRound ? 1 : 0),
      ),
      { drawnIn: 'the close-up', sides: isRound ? SIDES_OF_A_BOWED_STEM : 3 },
    );
  }

  const stems = forksUnder(rosettes, foot, 1, wood);
  for (const { at: branchFork, forks } of stems) {
    for (const fork of forks) {
      for (const rosette of fork.rosettes) growTwig(fork.at, branchFork, rosette);
    }
  }
  for (const { at: branchFork, forks } of stems) {
    for (const fork of forks) {
      growLength(branchFork, fork.at, [thick.branch, thick.twig], shade);
    }
    growLength(foot, branchFork, [thick.stem, thick.branch], wood.shadeAtLimb ?? shade);
  }
}
