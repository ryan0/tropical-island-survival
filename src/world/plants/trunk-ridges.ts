import { FULL_TURN } from '../../core/maths';

// The ridges a trunk stands out in at its foot, as it does where its roots leave it. (Round, a trunk
// met the ground "like a fence post", "a vase".) How far they stand out at a ring of the trunk, as a
// share of its thickness there, is `by` all through this file: 0 is a round ring.

/** What the ridges of a trunk's foot are like. */
export interface Ridges {
  count: number;
  /** How far round the first of them is (radians). */
  turn: number;
  /**
   * How far one may fall short of another, as a share of its reach (all alike if left out): a real
   * foot's roots are of every size, and with every ridge alike it was a star.
   */
  uneven?: number;
  /**
   * How much narrower a ridge is for each share of the trunk's thickness it stands out by (not at
   * all if left out): a root that runs out over the ground is no wider than where it left the trunk.
   */
  narrows?: number;
  /**
   * And narrower again the further it has run, for a root that ends thin, by the cube of how far it
   * stands out: narrowing by `narrows` alone, a root is one width from the trunk to where it goes
   * under, and its end is a blunt one ("claws": two judges, 24 December 2026).
   */
  tapers?: number;
  /**
   * How far round the trunk a ridge may turn aside for each such share (radians; not at all if left
   * out): a root does not run out straight.
   */
  wanders?: number;
  /**
   * The share the trunk takes of a foot's darkening: its stain towards the ground, the dark of its
   * nooks and its roots' stain (all of it if left out). Pale bark shows a shade that dark bark hides:
   * with all of it, a pale tree's bottom was "a bit unnaturally dark" (8 December 2026), "dipped in
   * grey paint".
   */
  darkened?: number;
}

/** The ridges along one stem of a trunk. */
export interface RidgesOfAStem extends Ridges {
  /** How far they stand out at each end. */
  atFoot: number;
  atTop: number;
  /**
   * For a stem that stands in a clump with others: its ridges reach furthest at that angle round it,
   * and only `least` of that the other way, where its neighbours stand.
   */
  faces?: { round: number; least: number };
  /**
   * The rings before this stem's foot and after its top, in the run it is a length of: how thick the
   * run is there, by how much its ridges stand out, and how far off it is. With them a corner faces
   * as the run's skin slopes along it, and the same in the length next to it.
   */
  before?: { radius: number; by: number; away: number };
  after?: { radius: number; by: number; away: number };
}

/** What a stem's corners ask of its ridges: of a corner at an angle round a ring where they stand out `by` so much. */
interface RidgedSkin {
  /** The angle round the stem of the nth corner of a ring. */
  angleOf: (corner: number, by: number) => number;
  /** How thick the stem is there, as a multiple of what it would be round. */
  thickness: (angle: number, by: number) => number;
  /** How fast it thickens round it there, as a share of that thickness: by so much its skin is turned from facing straight out. */
  flankAt: (angle: number, by: number) => number;
  /** The share of its light it keeps there. */
  litAt: (angle: number, by: number) => number;
}

// A hollow between a foot's ridges is darker than a ridge by up to this share of its light:
// none of it where the ridges stand out by under `from` of the stem's thickness, all of it
// where they stand out by `fullAt` more.
const A_HOLLOW_IS_DARK = { by: 0.5, from: 0.1, fullAt: 0.4 };
// A ridge that narrows as it runs out (a root) is at its full reach wherever it would have
// been within this share of it: 1 is a ridge that comes to a crest. (At 1.6 a root ended like
// a sawn log.)
const A_ROOTS_BACK_IS_FLAT_FROM = 1.2;
// (and it comes to that reach by degrees, over so much of it either side: clipped there, a
// root's back ended at a hard shoulder, light above it and black below)
const A_ROOTS_BACK_ROUNDS_OVER = 0.5;
// How far a rooted foot's corners are gathered towards each root's crest: at 0 they are
// evenly spaced round it, at 1 they would all lie on the crests.
const CORNERS_GATHER_AT_A_CREST = 0.6;
/** So gathered where its roots stand out by this share of its thickness and more. */
const CORNERS_GATHER_WHOLLY_AT = 0.5;
// A root is darker the further it runs from its trunk, by up to this share of its light where
// it stands out by `fullAt` of the stem's thickness: its skin is stained by the ground it
// lies on, where the trunk's is clean. ("The feet carry the trunk's clean pale skin right to
// their tips.")
const A_ROOT_IS_STAINED = { by: 0.35, fullAt: 1.5 };
/** How far either side of an angle a ridge is looked at to tell how steep its flank is (radians). */
const A_HAIR_ROUND = 0.01;

/** The skin of a stem of so many sides that has no ridges. */
export function roundSkin(sides: number): RidgedSkin {
  return {
    angleOf: (corner) => corner * (FULL_TURN / sides),
    thickness: () => 1,
    flankAt: () => 0,
    litAt: () => 1,
  };
}

/** And of one that has these. */
export function ridgedSkin(ridges: RidgesOfAStem, sides: number): RidgedSkin {
  const { count, turn, uneven = 0, narrows, tapers = 0, wanders = 0, faces, darkened = 1 } = ridges;
  // (a ridge's crest lies on a corner: between two, it was cut flat)
  const crestsApart = (count * FULL_TURN) / sides;
  const firstCrest = Math.round(turn / crestsApart) * crestsApart;
  // A foot of roots has its corners gathered towards each root's crest, where its skin turns
  // fastest, and spread out between: evenly spaced, a root had three corners across its back,
  // which is a box, and its flank fell into its own shadow along a hard line ("a bit of a
  // seam", 8 December 2026: with the tree casting no shadow there was none).
  const gathered = narrows !== undefined && sides % count === 0 ? CORNERS_GATHER_AT_A_CREST : 0;

  /** A number from 0 to 1 that is the ridge's own at an angle, one for each `salt`: a ridge differs from the next in its reach and in the way it wanders. */
  const ofTheRidgeAt = (angle: number, salt: number): number => {
    const ridge = Math.floor((count * angle + firstCrest) / FULL_TURN + 0.5) % count;
    const ofItsOwn = Math.sin(ridge * 12.9898 + turn * 78.233 + salt) * 43758.5453;
    return ofItsOwn - Math.floor(ofItsOwn);
  };

  /** How near a ridge's crest an angle is: 1 on it, and 0 half way to the next. */
  const onACrest = (angle: number, by: number): number => {
    const aside = wanders * by * (2 * ofTheRidgeAt(angle, 4.1) - 1);
    // (rounded ridges: sharper, a foot stood on fins)
    const rounded = 0.5 + 0.5 * Math.cos(count * (angle - aside) + firstCrest);
    // (a ridge that narrows is flat across its back for a little way either side of its
    // crest, and so ends rounded: narrowing to its crest alone, a root was "a straight cone
    // tapering evenly to a sharp point", "a claw", "with a knife-edged back")
    if (narrows === undefined) return rounded;
    const thin = 1 + narrows * by + tapers * by * by * by;
    const raised = A_ROOTS_BACK_IS_FLAT_FROM * rounded ** thin;
    const over = raised - (1 - A_ROOTS_BACK_ROUNDS_OVER);
    return over <= 0 ? raised : raised - (over * over) / (4 * A_ROOTS_BACK_ROUNDS_OVER);
  };

  /** How far the ridge at an angle stands out, as a share of the most one may: each has a reach of its own, and two meet where both have none. */
  const reachAt = (angle: number): number => {
    const ofItsOwn = 1 - uneven * ofTheRidgeAt(angle, 0);
    if (faces === undefined) return ofItsOwn;
    const facing = 0.5 + 0.5 * Math.cos(angle - faces.round);
    return ofItsOwn * (faces.least + (1 - faces.least) * facing * facing * (3 - 2 * facing));
  };

  const ridgedAt = (angle: number, by: number) => reachAt(angle) * onACrest(angle, by);
  const thickness = (angle: number, by: number) => 1 + by * ridgedAt(angle, by);
  return {
    // (none gathered where no root stands out, so that the round stem above may have fewer corners)
    angleOf: (corner, by) => {
      const evenly = corner * (FULL_TURN / sides);
      const gatheredHere = gathered * Math.min(1, by / CORNERS_GATHER_WHOLLY_AT);
      return (
        evenly -
        (gatheredHere / count) * Math.sin(count * corner * (FULL_TURN / sides) + firstCrest)
      );
    },
    thickness,
    // (Every corner faced straight out, as a round stem's: a ridge had no lit flank and no dark
    // one, and a foot's ridges were "one flat tone".)
    flankAt: (angle, by) =>
      by === 0
        ? 0
        : (by * (ridgedAt(angle + A_HAIR_ROUND, by) - ridgedAt(angle - A_HAIR_ROUND, by))) /
          (2 * A_HAIR_ROUND * thickness(angle, by)),
    // The hollows between a foot's ridges are its darkest places: lit like the ridges, a foot
    // in shade was "one flat tone", and its ridges did not read as roots. (By how far a
    // corner is from a crest, whatever that ridge's reach, most of it well down a ridge's
    // flank, and only where the ridges stand well out: by how far it lay behind the fullest
    // ridge, the dark was on a short ridge's lit top too, and "a hand or two up the trunk,
    // which the shade of a hollow would not do".)
    litAt: (angle, by) => {
      const { from, fullAt } = A_HOLLOW_IS_DARK;
      const inAHollow = Math.max(0, by * (1 - onACrest(angle, by)) ** 2 - from) / fullAt;
      const lit = 1 - darkened * A_HOLLOW_IS_DARK.by * Math.min(1, inAHollow);
      if (narrows === undefined) return lit;
      const outOnARoot = Math.min(1, (by * ridgedAt(angle, by)) / A_ROOT_IS_STAINED.fullAt);
      return lit * (1 - darkened * A_ROOT_IS_STAINED.by * outOnARoot);
    },
  };
}
