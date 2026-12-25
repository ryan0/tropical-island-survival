import { FULL_TURN, lengthOfSides, type Triple } from '../../core/maths';
import type { AtlasRegion } from './leaf-atlas';
import type { Corner, Shade, ShapeLevels, Shut } from './plant-triangles';
import type { Join } from './wood-joins';

// Stems: straight lengths of wood or stalk from one point to another, of so many sides, of which a
// plant's shape is built (plant-shape.ts). A trunk's foot is one too, its roots ridges of its skin.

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
/** Where earth takes a share of a foot's green light, it takes that share so many times over of its red and blue. */
const EARTHS = { red: 0.9, blue: 1.3 };

/** Which of a plant's shapes a stem is part of; the furthest has only what names it. */
export type DrawnIn =
  | 'the nearer shapes'
  | 'the furthest shape'
  | 'the simpler shape'
  | 'the full shape'
  | 'the close-up';

/**
 * How far across the strip of bark (0 to 1) a stem's corner reads: to one edge of it and back
 * again, so that two sides read it alike where they meet and share their corners. (Each side
 * read the strip from its left edge to its right, and so every corner was drawn twice: most of
 * what a bush near the eye gave the graphics card was its wood's corners.) An odd corner out
 * reads half way.
 */
const acrossTheStrip = (corner: number, sides: number): number =>
  sides % 2 === 1 && corner === sides - 1 ? 0.5 : corner % 2;

/** A stem from one point to another: five-sided, or of as many sides as it says. */
export interface Stem {
  from: Triple;
  to: Triple;
  fromRadius: number;
  toRadius: number;
  /**
   * Where along the bark picture's length it reads it at each end. (Three tenths of the picture
   * show its bands, which a smooth-barked trunk wants next to none of.)
   */
  bark: { atFoot: number; atTop: number };
  /** How bright its bark is beside the plant's leaves, or its colour: 1 if left out. */
  shade?: Shade;
  /** The same at its top, if it differs there: its colour goes from one to the other along it. */
  shadeAtTop?: Shade;
  /**
   * Its side that faces this way at each of its ends (a direction, one long) is darker by this
   * share, and the rest by degrees round it. For wood under a roof of leaves: the light in there comes from no side, and
   * a stem lit by it alone was one flat tone from edge to edge, a ribbon.
   */
  darkTowards?: { atFoot: Triple; atTop: Triple; by: number };
  /** A trunk thick enough to be walked up to wants more sides than a twig's five. */
  sides?: number;
  /**
   * Which of the plant's shapes it is part of: all of them unless it says. A thing made of many
   * thin stems (a cone of roots) has them bent and round near to, and few and straight from afar.
   */
  drawnIn?: DrawnIn;
  /**
   * For a twig that is there only close up: it is part of the shape for close up alone, and
   * shut it is a point here (its tip), so that it grows out as the eye comes near
   * (plant-triangles.ts, `addOpening`).
   */
  opensFrom?: Triple;
  /**
   * For a stem with bark of its own picture, laid again and again: how many times the picture
   * goes round it. Left out, every side reads the leaf atlas's one strip of it.
   */
  barkRound?: number;
  /**
   * The way the wood runs at each end of the stem (at a bend, half way between the stem before
   * and this one): its ring there is square to that. Left out, a stem's ends are level rings,
   * which suits an upright stem and flattens one that leans far over to a blade.
   *
   * `across` is the way each ring's first corner lies from its middle. Left out, it is worked
   * out from the run alone, which serves a single stem; along a run of several, a ring so
   * worked out could lie half a turn round from the last one, and the wood between them was
   * wrung flat like a ribbon. Whoever lays a run carries it along from ring to ring.
   */
  runs?: {
    atFoot: Triple;
    atTop: Triple;
    across?: { atFoot: Triple; atTop: Triple };
    /** Each ring is lit as if the run went this way there (as it does, if left out). */
    litAs?: { atFoot: Triple; atTop: Triple };
  };
  /**
   * For a trunk's foot, which is not round: it stands out in so many ridges, the first so far
   * round (radians), by this share of its thickness at each end, as a trunk does where its
   * roots leave it. (Round, a trunk met the ground "like a fence post", "a vase".) `uneven` is
   * how far one ridge may fall short of another, as a share of its reach: a real foot's roots
   * are of every size, and with every ridge alike it was a star. `narrows` is how much
   * narrower a ridge is for each share of the stem's thickness it stands out by: a root that
   * runs out over the ground is no wider than where it left the trunk (not at all if left out).
   * `wanders` is how far round the stem a ridge may turn aside for each such share (radians):
   * a root does not run out straight. `faces` is for a stem that stands in a clump with
   * others: its ridges reach furthest at that angle round it, and only `least` of that the
   * other way, where its neighbours stand.
   */
  flutes?: {
    count: number;
    turn: number;
    atFoot: number;
    atTop: number;
    uneven?: number;
    narrows?: number;
    /**
     * And narrower again the further it has run, for a root that ends thin, by the cube of how far
     * it stands out: narrowing by `narrows` alone, a root is one width from the trunk to where it
     * goes under, and its end is a blunt one ("claws": two judges, 24 December 2026).
     */
    tapers?: number;
    wanders?: number;
    faces?: { round: number; least: number };
    /**
     * The share it takes of the dark of its nooks and of its roots' stain (all of it if left
     * out): pale bark shows a shade that dark bark hides.
     */
    darkened?: number;
    /**
     * The rings before this stem's foot and after its top, in the run it is a length of: how
     * thick the run is there, by how much its ridges stand out, and how far off it is. With
     * them a corner faces as the run's skin slopes along it, and the same in the length next
     * to it.
     */
    before?: { radius: number; by: number; away: number };
    after?: { radius: number; by: number; away: number };
  };
  /** How light it is at each end beside its shade: a trunk is stained dark where it stands in the ground. As it is if left out. */
  lit?: { atFoot: number; atTop: number };
  /** What its skin does where other wood goes through it (wood-joins.ts). */
  join?: Join;
}

// Any way that no stem runs: a ring square to a stem is laid out from it.
const NO_STEMS_WAY: Triple = [0.25, -0.35, 0.9];

/**
 * A point of a stem's ring, `round` it by its cosine and sine: where it lies out from the ring's
 * middle and the way the stem's side faces there. An upright stem's ring is level, and its side
 * faces out and a little up. A stem whose run is given has its ring square to that run: level, a
 * limb that leans far over is flattened to a plank, and is lit as if it stood upright.
 */
function ringPoint(
  cos: number,
  sin: number,
  radius: number,
  runs: Triple | undefined,
  across: Triple | undefined,
): { out: Triple; faces: Triple } {
  if (runs === undefined) return { out: [cos * radius, 0, sin * radius], faces: [cos, 0.2, sin] };
  const length = lengthOfSides(runs[0], runs[1], runs[2]) || 1;
  const [ax, ay, az] = [runs[0] / length, runs[1] / length, runs[2] / length];
  // Two ways square to the run and to each other, turning the same way round as a level ring's:
  // the first is the way given, squared to the run, or else one worked out from the run alone.
  let ux: number;
  let uy: number;
  let uz: number;
  if (across === undefined) {
    const [rx, ry, rz] = NO_STEMS_WAY;
    ux = ay * rz - az * ry;
    uy = az * rx - ax * rz;
    uz = ax * ry - ay * rx;
  } else {
    const alongTheRun = across[0] * ax + across[1] * ay + across[2] * az;
    ux = across[0] - alongTheRun * ax;
    uy = across[1] - alongTheRun * ay;
    uz = across[2] - alongTheRun * az;
  }
  const ul = lengthOfSides(ux, uy, uz) || 1;
  ux /= ul;
  uy /= ul;
  uz /= ul;
  const wx = uy * az - uz * ay;
  const wy = uz * ax - ux * az;
  const wz = ux * ay - uy * ax;
  const faces: Triple = [cos * ux + sin * wx, cos * uy + sin * wy, cos * uz + sin * wz];
  return { out: [faces[0] * radius, faces[1] * radius, faces[2] * radius], faces };
}

/** The way a corner of a ridged stem faces: square to the stem by `turned`, and along it (the way it `runs`) by how fast it thins. */
function facing(square: Triple, turned: number, runs: Triple, thins: number): Triple {
  const length = lengthOfSides(runs[0], runs[1], runs[2]) || 1;
  const x = square[0] * turned + (runs[0] / length) * thins;
  const y = square[1] * turned + (runs[1] / length) * thins;
  const z = square[2] * turned + (runs[2] / length) * thins;
  const size = lengthOfSides(x, y, z) || 1;
  return [x / size, y / size, z / size];
}

export function addStem(
  { full, simpler, farther, closeUp }: ShapeLevels,
  stem: Stem,
  region: AtlasRegion | undefined,
): void {
  const { from, to, fromRadius: r0, toRadius: r1, bark, shade = 1, sides = 5 } = stem;
  const shadeAtTop = stem.shadeAtTop ?? shade;
  const turn = FULL_TURN / sides;
  const { flutes } = stem;
  // (a ridge's crest lies on a corner: between two, it was cut flat)
  const crestsApart = flutes === undefined ? 1 : (flutes.count * FULL_TURN) / sides;
  const firstCrest = flutes === undefined ? 0 : Math.round(flutes.turn / crestsApart) * crestsApart;
  // A foot of roots has its corners gathered towards each root's crest, where its skin turns
  // fastest, and spread out between: evenly spaced, a root had three corners across its back,
  // which is a box, and its flank fell into its own shadow along a hard line ("a bit of a
  // seam", Ryan, 8 December 2026: with the tree casting no shadow there was none).
  const ridges = flutes?.count ?? 1;
  const gathered =
    flutes?.narrows !== undefined && sides % ridges === 0 ? CORNERS_GATHER_AT_A_CREST : 0;
  // (and none where no root stands out, so that the round stem above may have fewer corners)
  const roundAt = (corner: number, by: number): number =>
    corner * turn -
    ((gathered * Math.min(1, by / CORNERS_GATHER_WHOLLY_AT)) / ridges) *
      Math.sin(ridges * corner * turn + firstCrest);
  for (let side = 0; side < sides; side++) {
    // (the next side's first angle worked out the same way, to the last bit: worked out as this
    // side's plus a turn, the two differed by a hair and the sky sparkled through the join)
    const footBy = flutes?.atFoot ?? 0;
    const topBy = flutes?.atTop ?? 0;
    const next = (side + 1) % sides;
    const foot = { a0: roundAt(side, footBy), a1: roundAt(next, footBy) };
    const top = { a0: roundAt(side, topBy), a1: roundAt(next, topBy) };
    const { barkRound, runs } = stem;
    const u0 =
      barkRound === undefined
        ? 0.1 + 0.1 * acrossTheStrip(side, sides)
        : (side / sides) * barkRound;
    const u1 =
      barkRound === undefined
        ? 0.1 + 0.1 * acrossTheStrip(next, sides)
        : ((side + 1) / sides) * barkRound;
    const corner = (
      [x, y, z]: Triple,
      angle: number,
      radius: number,
      ringRuns: Triple | undefined,
      ringAcross: Triple | undefined,
      u: number,
      along: number,
      lit: number,
      turnedBy: number,
      tiltedBy: number,
      darkWay: Triple | undefined,
      litAs = ringRuns,
      barkShade = shade,
    ): Corner => {
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      const { out } = ringPoint(cos, sin, radius, ringRuns, ringAcross);
      // (it faces straight out of a round stem; on a ridge's flank, as the flank does)
      const turned = lengthOfSides(1, turnedBy);
      const { faces: square } = ringPoint(
        (cos + turnedBy * sin) / turned,
        (sin - turnedBy * cos) / turned,
        1,
        litAs,
        ringAcross,
      );
      // (and along a ridged stem, as its skin slopes: a root's back faces the sky. Facing
      // square to the stem everywhere, a root lying on the ground was lit along its top as a
      // wall is, and its flank went black at a line: "a bit of a seam", Ryan, 8 December 2026.)
      const itsOwn: Triple =
        tiltedBy === 0 || litAs === undefined ? square : facing(square, turned, litAs, tiltedBy);
      const place: Triple = [x + out[0], y + out[1], z + out[2]];
      const { darkTowards, join } = stem;
      const joined = join?.(place, itsOwn, radius, [u, along]);
      const faces = joined?.faces ?? itsOwn;
      const itsLight = lit * (joined?.lit ?? 1);
      const all =
        darkTowards === undefined || darkWay === undefined
          ? itsLight
          : itsLight *
            (1 -
              darkTowards.by *
                (0.5 +
                  0.5 * (faces[0] * darkWay[0] + faces[1] * darkWay[1] + faces[2] * darkWay[2])));
      // (a trunk's foot is darkened by earth, which is brown: darkened as grey is, a pale root
      // took the blue of the sky over it and was a root of cement under a trunk of wood)
      const its: Triple =
        typeof barkShade === 'number' ? [barkShade, barkShade, barkShade] : [...barkShade];
      const shaded: Shade =
        all === 1
          ? barkShade
          : flutes !== undefined
            ? [its[0] * all ** EARTHS.red, its[1] * all, its[2] * all ** EARTHS.blue]
            : typeof barkShade === 'number'
              ? barkShade * all
              : [barkShade[0] * all, barkShade[1] * all, barkShade[2] * all];
      return [...(joined?.at ?? place), ...(joined?.bark ?? [u, along]), ...faces, shaded];
    };
    // A number from 0 to 1 that is the ridge's own at an angle round the stem, one for each
    // `salt`: a ridge differs from the next in its reach and in the way it wanders.
    const ofTheRidgeAt = (angle: number, salt: number): number => {
      if (flutes === undefined) return 0;
      const ridge =
        Math.floor((flutes.count * angle + firstCrest) / FULL_TURN + 0.5) % flutes.count;
      const ofItsOwn = Math.sin(ridge * 12.9898 + flutes.turn * 78.233 + salt) * 43758.5453;
      return ofItsOwn - Math.floor(ofItsOwn);
    };
    // How near a ridge's crest an angle round the stem is, 1 on it and 0 half way to the next,
    // where the ridges stand out by `by` of the stem's thickness.
    const onACrest = (angle: number, by: number): number => {
      if (flutes === undefined) return 0;
      const aside = (flutes.wanders ?? 0) * by * (2 * ofTheRidgeAt(angle, 4.1) - 1);
      // (rounded ridges: sharper, a foot stood on fins)
      const rounded = 0.5 + 0.5 * Math.cos(flutes.count * (angle - aside) + firstCrest);
      // (a ridge that narrows is flat across its back for a little way either side of its
      // crest, and so ends rounded: narrowing to its crest alone, a root was "a straight cone
      // tapering evenly to a sharp point", "a claw", "with a knife-edged back")
      if (flutes.narrows === undefined) return rounded;
      const thin = 1 + flutes.narrows * by + (flutes.tapers ?? 0) * by * by * by;
      const raised = A_ROOTS_BACK_IS_FLAT_FROM * rounded ** thin;
      const over = raised - (1 - A_ROOTS_BACK_ROUNDS_OVER);
      return over <= 0 ? raised : raised - (over * over) / (4 * A_ROOTS_BACK_ROUNDS_OVER);
    };
    // How far the ridge at an angle stands out, as a share of the most one may: each has a
    // reach of its own, and two meet where both have none.
    const reachAt = (angle: number): number => {
      if (flutes === undefined) return 0;
      const ofItsOwn = 1 - (flutes.uneven ?? 0) * ofTheRidgeAt(angle, 0);
      if (flutes.faces === undefined) return ofItsOwn;
      const facing = 0.5 + 0.5 * Math.cos(angle - flutes.faces.round);
      const { least } = flutes.faces;
      return ofItsOwn * (least + (1 - least) * facing * facing * (3 - 2 * facing));
    };
    const ridgedAt = (angle: number, by: number) => reachAt(angle) * onACrest(angle, by);
    const fluted = (angle: number, by: number) => 1 + by * ridgedAt(angle, by);
    // How fast a ridged stem thickens round it at an angle, as a share of its thickness there:
    // by so much its skin is turned from facing straight out. (Every corner faced straight
    // out, as a round stem's: a ridge had no lit flank and no dark one, and a foot's ridges
    // were "one flat tone".)
    const A_HAIR_ROUND = 0.01;
    const flankAt = (angle: number, by: number) =>
      by === 0
        ? 0
        : (by * (ridgedAt(angle + A_HAIR_ROUND, by) - ridgedAt(angle - A_HAIR_ROUND, by))) /
          (2 * A_HAIR_ROUND * fluted(angle, by));
    // The hollows between a foot's ridges are its darkest places: lit like the ridges, a foot
    // in shade was "one flat tone", and its ridges did not read as roots. (By how far a
    // corner is from a crest, whatever that ridge's reach, most of it well down a ridge's
    // flank, and only where the ridges stand well out: by how far it lay behind the fullest
    // ridge, the dark was on a short ridge's lit top too, and "a hand or two up the trunk,
    // which the shade of a hollow would not do".)
    const darkened = flutes?.darkened ?? 1;
    const inAHollow = (angle: number, by: number) =>
      (1 -
        darkened *
          A_HOLLOW_IS_DARK.by *
          Math.min(
            1,
            Math.max(0, by * (1 - onACrest(angle, by)) ** 2 - A_HOLLOW_IS_DARK.from) /
              A_HOLLOW_IS_DARK.fullAt,
          )) *
      (flutes?.narrows === undefined
        ? 1
        : 1 -
          darkened *
            A_ROOT_IS_STAINED.by *
            Math.min(1, (by * ridgedAt(angle, by)) / A_ROOT_IS_STAINED.fullAt));
    // How fast a ridged stem thins along its length at an angle round it, at its foot and at
    // its top: by the rings either side where the run gives them, so that two lengths of a
    // run face alike where they meet.
    const length = lengthOfSides(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
    const thinsAtFoot = (angle: number): number => {
      if (flutes === undefined) return 0;
      const { before } = flutes;
      const above = r1 * fluted(angle, topBy);
      return before === undefined
        ? (r0 * fluted(angle, footBy) - above) / length
        : (before.radius * fluted(angle, before.by) - above) / (length + before.away);
    };
    const thinsAtTop = (angle: number): number => {
      if (flutes === undefined) return 0;
      const { after } = flutes;
      const below = r0 * fluted(angle, footBy);
      return after === undefined
        ? (below - r1 * fluted(angle, topBy)) / length
        : (below - after.radius * fluted(angle, after.by)) / (length + after.away);
    };
    const foot0 = corner(
      from,
      foot.a0,
      r0 * fluted(foot.a0, footBy),
      runs?.atFoot,
      runs?.across?.atFoot,
      u0,
      bark.atFoot,
      (stem.lit?.atFoot ?? 1) * inAHollow(foot.a0, footBy),
      flankAt(foot.a0, footBy),
      thinsAtFoot(foot.a0),
      stem.darkTowards?.atFoot,
      runs?.litAs?.atFoot,
    );
    const foot1 = corner(
      from,
      foot.a1,
      r0 * fluted(foot.a1, footBy),
      runs?.atFoot,
      runs?.across?.atFoot,
      u1,
      bark.atFoot,
      (stem.lit?.atFoot ?? 1) * inAHollow(foot.a1, footBy),
      flankAt(foot.a1, footBy),
      thinsAtFoot(foot.a1),
      stem.darkTowards?.atFoot,
      runs?.litAs?.atFoot,
    );
    const top1 = corner(
      to,
      top.a1,
      r1 * fluted(top.a1, topBy),
      runs?.atTop,
      runs?.across?.atTop,
      u1,
      bark.atTop,
      (stem.lit?.atTop ?? 1) * inAHollow(top.a1, topBy),
      flankAt(top.a1, topBy),
      thinsAtTop(top.a1),
      stem.darkTowards?.atTop,
      runs?.litAs?.atTop,
      shadeAtTop,
    );
    const top0 = corner(
      to,
      top.a0,
      r1 * fluted(top.a0, topBy),
      runs?.atTop,
      runs?.across?.atTop,
      u0,
      bark.atTop,
      (stem.lit?.atTop ?? 1) * inAHollow(top.a0, topBy),
      flankAt(top.a0, topBy),
      thinsAtTop(top.a0),
      stem.darkTowards?.atTop,
      runs?.litAs?.atTop,
      shadeAtTop,
    );
    if (stem.opensFrom !== undefined) {
      const gone: Shut = [...stem.opensFrom, 0, 1, 0];
      closeUp?.addOpening(foot0, top1, foot1, region, gone, gone, gone);
      // (one that ends in a point has no second triangle to a side)
      if (r1 > 0) closeUp?.addOpening(foot0, top0, top1, region, gone, gone, gone);
      continue;
    }
    const levels =
      stem.drawnIn === undefined
        ? [full, simpler, closeUp]
        : stem.drawnIn === 'the simpler shape'
          ? [simpler]
          : stem.drawnIn === 'the furthest shape'
            ? [farther]
            : stem.drawnIn === 'the full shape'
              ? [full]
              : stem.drawnIn === 'the close-up'
                ? [closeUp]
                : [full, closeUp];
    for (const level of levels) {
      // (wound so that each side faces out of the stem. They faced in until 7 December 2026,
      // which a leaf atlas's two-sided material never showed; drawn with bark of its own, which
      // is one-sided, a trunk was its far wall seen through its near one: "inverted".)
      level?.add(foot0, top1, foot1, region);
      level?.add(foot0, top0, top1, region);
    }
  }
}
