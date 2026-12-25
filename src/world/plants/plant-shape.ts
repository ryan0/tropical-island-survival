import type { BufferGeometry } from 'three';
import { FULL_TURN, lengthOfSides, type Triple } from '../../core/maths';
import type { Random } from '../../core/random';
import { leverOf, type Bough } from './boughs';
import type { Join } from './wood-joins';
import { addBladeCrown, type BladeCrown } from './blade-crowns';
import type { AtlasRegion } from './leaf-atlas';
import { addLeafMass, type LeafMass, type SprigPlace } from './leaf-masses';
import {
  addBallTriangles,
  createTriangles,
  type ShapeLevels,
  type Corner,
  type Shade,
  type Shut,
  type Triangles,
} from './plant-triangles';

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

// A plant shape collects the triangles of one kind of plant, part by part (a dark core, a mass of
// leaves, a stem, a crown of blades), and writes each part twice: in full, and thinned out for
// the simpler shape drawn for plants further away. Building both at once from the same random
// numbers is what makes the two the same plant.

/** One kind of plant, in full and as it is drawn further away. */
export interface PlantModel {
  full: BufferGeometry;
  /** For plants further away; null for a kind that has only the one shape. */
  simpler: BufferGeometry | null;
  /** For the furthest of a tall kind, seen from across the water. */
  farther?: BufferGeometry;
  /** For the few within some metres, of a kind a player comes within arm's length of. */
  closeUp?: BufferGeometry;
  /**
   * For a kind whose sprigs are drawn as their own leaves for the nearest of them
   * (near-instances.ts): where each sprig is in the model.
   */
  sprigs?: readonly SprigPlace[];
  /**
   * How far the full shape reaches from its foot, level, for the room it asks for, and how high
   * it stands from afar: measured from its corners if left out.
   */
  extent?: { level: number; highestFromAfar: number };
}

/** The dark heart of a bush: a plain ball that stops you seeing through it. */
export interface DarkCore {
  centre: Triple;
  radius: number;
  halfHeight: number;
  segments: number;
  rings: number;
  /** Whether it is left out of the simpler shape, which is seen from too far to see into. */
  notFromAfar?: boolean;
  /**
   * Whether it is in the simpler shape alone: from near enough to see between the leaves, a ball
   * behind them is seen for what it is ("black voids and flat olive slabs inside the hedge").
   */
  onlyFromAfar?: boolean;
  /** What its picture's colours are multiplied by: 1 if left out. */
  shade?: number;
  /**
   * Whether it is lit as the underside of things is, by what the ground throws up and never by
   * the sun, and reads one small spot of its picture: an inside is in shade. (Lit as a ball
   * under the sun, and its picture laid round it, a bush's heart showed between its leaves as
   * "bright horizontal lime streaks".)
   */
  isInShade?: boolean;
  /**
   * Close up it draws in to nothing as the eye comes near, by degrees: there the eye looks in
   * among the plant's own wood and leaves, and a ball behind them is "a dark slab".
   */
  goesCloseUp?: boolean;
}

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

export interface PlantShape {
  /** What is added from here on is part of a bough, and turns with it in the wind (boughs.ts); or, with null, of none. */
  turnWith(bough: Bough | null): void;
  addDarkCore(core: DarkCore): void;
  /**
   * `placedBy` is a stream of random numbers of its own for the mass's sprigs, in place of the
   * shape's: for a part added to a kind since, so that every shape made after it stays as it was.
   */
  addLeafMass(mass: LeafMass, placedBy?: Random): SprigPlace[];
  addStem(stem: Stem): void;
  addBladeCrown(crown: BladeCrown): void;
  /** For a part that is none of these (a flower's petals): `draw` adds its triangles, once to each of the plant's shapes. */
  addToEveryShape(draw: (triangles: Triangles) => void): void;
  model(): PlantModel;
}

export interface PlantShapeOptions {
  /** Drawn with the leaf atlas: each part's texture coordinates land in its region of it. */
  inLeafAtlas: boolean;
  /**
   * A kind a player comes within arm's length of has a third shape, drawn for the few of it
   * within some metres: its sprigs are cups of leaves and not flat cards, and there are more of
   * them, so that the plant is not seen through.
   */
  hasCloseUp?: boolean;
  /** A tall kind seen from across the water has another, with half the simpler one's triangles. */
  hasFarther?: boolean;
}

function addDarkCore(
  { full, simpler, farther, closeUp }: ShapeLevels,
  {
    centre: [cx, cy, cz],
    radius,
    halfHeight,
    segments,
    rings,
    notFromAfar,
    goesCloseUp,
    onlyFromAfar = false,
    shade = 1,
    isInShade = false,
  }: DarkCore,
  region: AtlasRegion | undefined,
): void {
  const corners: Corner[] = [];
  for (let ring = 0; ring <= rings; ring++) {
    for (let segment = 0; segment <= segments; segment++) {
      const th = (segment / segments) * FULL_TURN;
      const ph = (ring / rings) * Math.PI;
      const nx = Math.sin(ph) * Math.cos(th);
      const ny = Math.cos(ph);
      const nz = Math.sin(ph) * Math.sin(th);
      corners.push([
        cx + nx * radius,
        cy + ny * halfHeight,
        cz + nz * radius,
        (segment / segments) * (isInShade ? 0.1 : 2),
        (ring / rings) * (isInShade ? 0.1 : 2),
        isInShade ? 0 : nx,
        isInShade ? -1 : ny * 0.6 + 0.4,
        isInShade ? 0 : nz,
        shade,
      ]);
    }
  }
  const gone = (corner: Corner): Corner => [cx, cy, cz, corner[3], corner[4], 0, 1, 0, shade];
  const whole = (corner: Corner): Shut => [
    corner[0],
    corner[1],
    corner[2],
    corner[5],
    corner[6],
    corner[7],
  ];
  addBallTriangles(corners, segments, rings, (a, b, c) => {
    if (notFromAfar !== true) {
      simpler.add(a, b, c, region);
      farther?.add(a, b, c, region);
    }
    if (onlyFromAfar) return;
    full.add(a, b, c, region);
    if (closeUp === null) return;
    if (goesCloseUp === true) {
      closeUp.addOpening(gone(a), gone(b), gone(c), region, whole(a), whole(b), whole(c));
    } else {
      closeUp.add(a, b, c, region);
    }
  });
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

function addStem(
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

/** `random` places the sprigs and the blades. */
export function createPlantShape(
  random: Random,
  { inLeafAtlas, hasCloseUp = false, hasFarther = false }: PlantShapeOptions,
): PlantShape {
  const levels: ShapeLevels = {
    full: createTriangles(),
    simpler: createTriangles(),
    farther: hasFarther ? createTriangles() : null,
    closeUp: hasCloseUp ? createTriangles() : null,
  };
  const inAtlas = (region: AtlasRegion) => (inLeafAtlas ? region : undefined);
  let itsBough: Bough | null = null;

  return {
    turnWith: (bough) => {
      // (nothing is seen to move from as far off as the furthest shape is for)
      for (const level of [levels.full, levels.simpler, levels.closeUp]) level?.turnWith(bough);
      itsBough = bough;
    },
    addDarkCore: (core) => {
      addDarkCore(levels, core, inAtlas('core'));
    },
    addLeafMass: (mass, placedBy = random) => {
      const places = addLeafMass(levels, placedBy, mass, inAtlas('leaf'));
      const bough = itsBough;
      if (bough === null) return places;
      const { way, quick } = bough;
      const runs: Triple = [way[0] * quick, way[1] * quick, way[2] * quick];
      return places.map((place) => ({
        ...place,
        swings: { runs, lever: leverOf(bough, ...place.centre) },
      }));
    },
    addStem: (stem) => {
      addStem(levels, stem, inAtlas('bark'));
    },
    addBladeCrown: (crown) => {
      addBladeCrown(levels, random, crown);
    },
    addToEveryShape: (draw) => {
      draw(levels.full);
      draw(levels.simpler);
      if (levels.farther !== null) draw(levels.farther);
      if (levels.closeUp !== null) draw(levels.closeUp);
    },
    model: () => ({
      full: levels.full.geometry(),
      simpler: levels.simpler.geometry(),
      farther: levels.farther?.geometry(),
      closeUp: levels.closeUp?.geometry(),
      extent: {
        level: levels.full.extent().level,
        highestFromAfar: levels.simpler.extent().highest,
      },
    }),
  };
}
