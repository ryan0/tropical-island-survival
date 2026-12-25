import { lengthOfSides, type Triple } from '../../core/maths';
import { cross, distanceBetween, dot, squaredTo, unit } from '../../core/triples';
import type { AtlasRegion } from './leaf-atlas';
import type { Corner, Shade, ShapeLevels, Shut, Triangles } from './plant-triangles';
import { ridgedSkin, roundSkin, type RidgesOfAStem } from './trunk-ridges';
import type { Join } from './wood-joins';

// Stems: straight lengths of wood or stalk from one point to another, of so many sides, of which a
// plant's shape is built (plant-shape.ts). A trunk's foot is one too, its roots ridges of its skin.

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
  /** For a trunk's foot, which is not round (trunk-ridges.ts). */
  flutes?: RidgesOfAStem;
  /** How light it is at each end beside its shade: a trunk is stained dark where it stands in the ground. As it is if left out. */
  lit?: { atFoot: number; atTop: number };
  /** What its skin does where other wood goes through it (wood-joins.ts). */
  join?: Join;
}

// Any way that no stem runs: a ring square to a stem is laid out from it.
const NO_STEMS_WAY: Triple = [0.25, -0.35, 0.9];

/** The way a ring's stem runs, and two ways across it, square to that and to each other: its corners go round from the one to the other. */
interface RingLies {
  runs: Triple;
  across: Triple;
  over: Triple;
}

/** How a ring lies that is square to the way its stem runs; null for a stem whose rings are level. */
function ringSquareTo(runs: Triple | undefined, across: Triple | undefined): RingLies | null {
  if (runs === undefined) return null;
  const along = unit(runs);
  const first = across === undefined ? unit(cross(along, NO_STEMS_WAY)) : squaredTo(along, across);
  return { runs: along, across: first, over: cross(first, along) };
}

/**
 * The way a point of a ring lies from its middle, by the cosine and sine of its angle round it.
 * Level, a ring of a limb that leans far over is flattened to a plank.
 */
const outFrom = (ring: RingLies | null, cos: number, sin: number): Triple =>
  ring === null
    ? [cos, 0, sin]
    : [
        cos * ring.across[0] + sin * ring.over[0],
        cos * ring.across[1] + sin * ring.over[1],
        cos * ring.across[2] + sin * ring.over[2],
      ];

/** The way a corner of a ridged stem faces: square to the stem by `turned`, and along it (the way it `runs`) by how fast it thins. */
const facing = (square: Triple, turned: number, runs: Triple, thins: number): Triple =>
  unit([
    square[0] * turned + runs[0] * thins,
    square[1] * turned + runs[1] * thins,
    square[2] * turned + runs[2] * thins,
  ]);

/** One end of a stem: the ring its corners stand on there. */
interface StemsEnd {
  middle: Triple;
  radius: number;
  /** How far its ridges stand out. */
  ridgedBy: number;
  ring: RingLies | null;
  /** The ring it is lit as if it were. */
  litAsRing: RingLies | null;
  alongTheBark: number;
  shade: Shade;
  lit: number;
  darkWay: Triple | undefined;
  /** How fast a ridged stem thins along its length at an angle round it. */
  thinsAt: (angle: number) => number;
}

/** A shade as earth darkens it, to that share of its light. */
function darkenedByEarth(shade: Shade, light: number): Triple {
  const [red, green, blue] = typeof shade === 'number' ? [shade, shade, shade] : shade;
  return [red * light ** EARTHS.red, green * light, blue * light ** EARTHS.blue];
}

const dimmed = (shade: Shade, light: number): Shade =>
  typeof shade === 'number'
    ? shade * light
    : [shade[0] * light, shade[1] * light, shade[2] * light];

/** Which of a plant's shapes a stem is added to. */
function shapesFor(
  drawnIn: DrawnIn | undefined,
  { full, simpler, farther, closeUp }: ShapeLevels,
): readonly (Triangles | null)[] {
  switch (drawnIn) {
    case undefined:
      return [full, simpler, closeUp];
    case 'the nearer shapes':
      return [full, closeUp];
    case 'the simpler shape':
      return [simpler];
    case 'the furthest shape':
      return [farther];
    case 'the full shape':
      return [full];
    case 'the close-up':
      return [closeUp];
  }
}

export function addStem(shapes: ShapeLevels, stem: Stem, region: AtlasRegion | undefined): void {
  const { from, to, fromRadius, toRadius, bark, shade = 1, sides = 5 } = stem;
  const { flutes, barkRound, runs, lit, darkTowards, join, opensFrom } = stem;
  const skin = flutes === undefined ? roundSkin(sides) : ridgedSkin(flutes, sides);
  const footBy = flutes?.atFoot ?? 0;
  const topBy = flutes?.atTop ?? 0;
  const thickAtFoot = (angle: number) => fromRadius * skin.thickness(angle, footBy);
  const thickAtTop = (angle: number) => toRadius * skin.thickness(angle, topBy);
  const length = distanceBetween(from, to);
  // (how fast it thins goes by the rings either side where the run gives them, so that two lengths of
  // a run face alike where they meet)
  const foot: StemsEnd = {
    middle: from,
    radius: fromRadius,
    ridgedBy: footBy,
    ring: ringSquareTo(runs?.atFoot, runs?.across?.atFoot),
    litAsRing: ringSquareTo(runs?.litAs?.atFoot ?? runs?.atFoot, runs?.across?.atFoot),
    alongTheBark: bark.atFoot,
    shade,
    lit: lit?.atFoot ?? 1,
    darkWay: darkTowards?.atFoot,
    thinsAt(angle) {
      if (flutes === undefined) return 0;
      const { before } = flutes;
      if (before === undefined) return (thickAtFoot(angle) - thickAtTop(angle)) / length;
      const below = before.radius * skin.thickness(angle, before.by);
      return (below - thickAtTop(angle)) / (length + before.away);
    },
  };
  const top: StemsEnd = {
    middle: to,
    radius: toRadius,
    ridgedBy: topBy,
    ring: ringSquareTo(runs?.atTop, runs?.across?.atTop),
    litAsRing: ringSquareTo(runs?.litAs?.atTop ?? runs?.atTop, runs?.across?.atTop),
    alongTheBark: bark.atTop,
    shade: stem.shadeAtTop ?? shade,
    lit: lit?.atTop ?? 1,
    darkWay: darkTowards?.atTop,
    thinsAt(angle) {
      if (flutes === undefined) return 0;
      const { after } = flutes;
      if (after === undefined) return (thickAtFoot(angle) - thickAtTop(angle)) / length;
      const above = after.radius * skin.thickness(angle, after.by);
      return (thickAtFoot(angle) - above) / (length + after.away);
    },
  };

  /** The nth corner of an end's ring, which reads the bark at `u` across it. */
  const cornerOf = (end: StemsEnd, nth: number, u: number): Corner => {
    const { middle, ridgedBy, litAsRing, darkWay } = end;
    const angle = skin.angleOf(nth, ridgedBy);
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const radius = end.radius * skin.thickness(angle, ridgedBy);
    const out = outFrom(end.ring, cos, sin);
    const place: Triple = [
      middle[0] + out[0] * radius,
      middle[1] + out[1] * radius,
      middle[2] + out[2] * radius,
    ];
    // (it faces straight out of a round stem; on a ridge's flank, as the flank does)
    const turnedBy = skin.flankAt(angle, ridgedBy);
    const turned = lengthOfSides(1, turnedBy);
    const [x, y, z] = outFrom(
      litAsRing,
      (cos + turnedBy * sin) / turned,
      (sin - turnedBy * cos) / turned,
    );
    // (a level ring's side faces out and a little up)
    const square: Triple = litAsRing === null ? [x, 0.2, z] : [x, y, z];
    // (and along a ridged stem, as its skin slopes: a root's back faces the sky. Facing
    // square to the stem everywhere, a root lying on the ground was lit along its top as a
    // wall is, and its flank went black at a line: "a bit of a seam", 8 December 2026.)
    const thins = end.thinsAt(angle);
    const itsOwn =
      thins === 0 || litAsRing === null ? square : facing(square, turned, litAsRing.runs, thins);
    const joined = join?.(place, itsOwn, radius, [u, end.alongTheBark]);
    const faces = joined?.faces ?? itsOwn;
    const itsLight = end.lit * skin.litAt(angle, ridgedBy) * (joined?.lit ?? 1);
    const light =
      darkTowards === undefined || darkWay === undefined
        ? itsLight
        : itsLight * (1 - darkTowards.by * (0.5 + 0.5 * dot(faces, darkWay)));
    // (a trunk's foot is darkened by earth, which is brown: darkened as grey is, a pale root
    // took the blue of the sky over it and was a root of cement under a trunk of wood)
    const shaded =
      light === 1
        ? end.shade
        : flutes !== undefined
          ? darkenedByEarth(end.shade, light)
          : dimmed(end.shade, light);
    const barkAt = joined?.bark ?? [u, end.alongTheBark];
    return [...(joined?.at ?? place), ...barkAt, ...faces, shaded];
  };

  /**
   * The corners of an end's ring, and its first again to close it, there at the bark's far edge: two
   * sides share the corner between them to the last bit. (A hair apart, the sky sparkled through.)
   */
  const cornersOf = (end: StemsEnd): Corner[] =>
    Array.from({ length: sides + 1 }, (_, edge) => {
      const nth = edge % sides;
      const across =
        barkRound === undefined
          ? 0.1 + 0.1 * acrossTheStrip(nth, sides)
          : (edge / sides) * barkRound;
      return cornerOf(end, nth, across);
    });
  const atFoot = cornersOf(foot);
  const atTop = cornersOf(top);

  for (let side = 0; side < sides; side++) {
    const [foot0, foot1] = [atFoot[side], atFoot[side + 1]];
    const [top0, top1] = [atTop[side], atTop[side + 1]];
    if (opensFrom !== undefined) {
      const gone: Shut = [...opensFrom, 0, 1, 0];
      shapes.closeUp?.addOpening(foot0, top1, foot1, region, gone, gone, gone);
      // (one that ends in a point has no second triangle to a side)
      if (toRadius > 0) shapes.closeUp?.addOpening(foot0, top0, top1, region, gone, gone, gone);
      continue;
    }
    for (const shape of shapesFor(stem.drawnIn, shapes)) {
      // (wound so that each side faces out of the stem. They faced in until 7 December 2026,
      // which a leaf atlas's two-sided material never showed; drawn with bark of its own, which
      // is one-sided, a trunk was its far wall seen through its near one: "inverted".)
      shape?.add(foot0, top1, foot1, region);
      shape?.add(foot0, top0, top1, region);
    }
  }
}
