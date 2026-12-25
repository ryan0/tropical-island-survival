import { lengthOfSides, type Triple } from '../../core/maths';
import { distanceBetween, wayFrom, mixed } from '../../core/triples';
import { BARK_STRIP_IS_LONG } from './leaf-atlas';
import type { PlantShape } from './plant-shape';
import type { Stem } from './plant-stems';

// Wood laid from ring to ring along a curve, for the twigs, branches and stems under rosettes
// (shrubs-wood.ts, crowns-wood.ts).

/** How much darker a shrub's wood is on the side turned in and down, and how far down that side faces (as against in). */
export const DARK_UNDERNEATH = { by: 0.62, down: 0.7 };

/** The way from a point of a bush's wood in to the bush's middle, and down. */
export function inAndDown([x, , z]: Triple, foot: Triple): Triple {
  const inwards = lengthOfSides(foot[0] - x, foot[2] - z) || 1;
  const length = lengthOfSides(1, DARK_UNDERNEATH.down);
  return [
    (foot[0] - x) / inwards / length,
    -DARK_UNDERNEATH.down / length,
    (foot[2] - z) / inwards / length,
  ];
}

/** A shrub's stems and branches have so many sides, seen at arm's length; its twigs, and a tree's, three. */
export const SIDES_OF_A_BOWED_STEM = 5;

/** A number from 0 to 1 that is a point's own: the same wherever it is asked, and no stream's. */
export function ofItsOwn([x, y, z]: Triple, which: number): number {
  const mixed = Math.sin(x * 12.9898 + y * 51.431 + z * 78.233 + which * 37.719) * 43758.5453;
  return mixed - Math.floor(mixed);
}

/**
 * Where along the strip of bark each point of a run of wood reads it: as much of the strip as the
 * run is long, up it or back down it, so that two lengths of the run read it alike where they meet
 * and share their corners there. A run begins at a place of its own; one that ends in a rosette
 * ends at the strip's end, where its rings are fainter (leaf-atlas.ts).
 */
function alongTheBark(points: readonly Triple[], endsInARosette = false): number[] {
  const inTurn = endsInARosette ? [...points].reverse() : points;
  const spans = inTurn
    .slice(1)
    .map((to, before) => Math.min(0.95, distanceBetween(inTurn[before], to) / BARK_STRIP_IS_LONG));
  const itsOwn = ofItsOwn(points[0], 12) * (1 - spans[0]);
  // (of several lengths the first goes back down the strip, and turns where the rings are strong:
  // turning at the faint end, a stem had none where it comes out of the ground)
  const reads = [endsInARosette ? 1 : spans.length === 1 ? itsOwn : itsOwn + spans[0]];
  for (const span of spans) {
    const last = reads[reads.length - 1];
    // (a length too long for what is left either way goes where most is left: squeezed into the
    // faint end, the twigs before one's face had no rings at all)
    const goesUp = last < 0.5 || (!endsInARosette && last + span <= 1);
    reads.push(goesUp ? Math.min(1, last + span) : Math.max(0, last - span));
  }
  return endsInARosette ? reads.reverse() : reads;
}

/** A point so far along the curve from `from` to `to` that is drawn towards `towards` on its way. */
function onACurve(from: Triple, towards: Triple, to: Triple, share: number): Triple {
  const a = (1 - share) * (1 - share);
  const b = 2 * (1 - share) * share;
  const c = share * share;
  return [
    a * from[0] + b * towards[0] + c * to[0],
    a * from[1] + b * towards[1] + c * to[1],
    a * from[2] + b * towards[2] + c * to[2],
  ];
}

/** One ring of a run of wood: where it is and which way the wood runs there, how thick, and its colour. */
interface Ring {
  at: Triple;
  runs: Triple;
  radius: number;
  shade: Triple;
}

type HowLaid = Partial<Pick<Stem, 'drawnIn' | 'opensFrom' | 'sides'>> & {
  endsInARosette?: boolean;
  /** Its side turned in to this point of the ground, and down, is dark: for wood under a roof of leaves. */
  darkTowards?: Triple;
};

/**
 * Lays wood from ring to ring. Two lengths that meet have the one ring between them, alike in
 * everything, so that its corners are drawn once and no seam shows there.
 */
export function lay(
  shape: PlantShape,
  rings: readonly Ring[],
  { endsInARosette, darkTowards, ...how }: HowLaid,
): void {
  const reads = alongTheBark(
    rings.map(({ at }) => at),
    endsInARosette,
  );
  for (let next = 1; next < rings.length; next++) {
    const [foot, top] = [rings[next - 1], rings[next]];
    shape.addStem({
      from: foot.at,
      to: top.at,
      fromRadius: foot.radius,
      toRadius: top.radius,
      bark: { atFoot: reads[next - 1], atTop: reads[next] },
      shade: foot.shade,
      shadeAtTop: top.shade,
      sides: 3,
      runs: { atFoot: foot.runs, atTop: top.runs },
      darkTowards:
        darkTowards === undefined
          ? undefined
          : {
              atFoot: inAndDown(foot.at, darkTowards),
              atTop: inAndDown(top.at, darkTowards),
              by: DARK_UNDERNEATH.by,
            },
      ...how,
    });
  }
}

/** Rings along the curve from `from` to `to` that is drawn towards `towards`, each so far along it. */
export function ringsOnACurve(
  from: Triple,
  towards: Triple,
  to: Triple,
  rings: readonly (readonly [share: number, radius: number, shade: Triple])[],
): Ring[] {
  return rings.map(([share, radius, shade]) => ({
    at: onACurve(from, towards, to, share),
    runs: mixed(wayFrom(from, towards), wayFrom(towards, to), share),
    radius,
    shade,
  }));
}

/** Rings at even steps along that curve, from one thickness and one colour to another. */
export const ringsAtEvenSteps = (
  [from, towards, to]: readonly [Triple, Triple, Triple],
  [fromRadius, toRadius]: readonly [number, number],
  [fromShade, toShade]: readonly [Triple, Triple],
  pieces: number,
): Ring[] =>
  ringsOnACurve(
    from,
    towards,
    to,
    Array.from({ length: pieces + 1 }, (_, ring) => [
      ring / pieces,
      fromRadius + (toRadius - fromRadius) * (ring / pieces),
      mixed(fromShade, toShade, ring / pieces),
    ]),
  );

/** The rings of wood that runs straight from point to point: at a knee, square to the way half between the two. */
export function ringsThrough(
  points: readonly Triple[],
  radii: readonly number[],
  shades: readonly Triple[],
): Ring[] {
  const ways = points.slice(1).map((to, before) => {
    const [x, y, z] = wayFrom(points[before], to);
    const length = lengthOfSides(x, y, z) || 1;
    return [x / length, y / length, z / length] as const;
  });
  return points.map((at, which) => {
    const [x, y, z] = ways[Math.max(0, which - 1)];
    const [nextX, nextY, nextZ] = ways[Math.min(ways.length - 1, which)];
    return {
      at,
      runs: [x + nextX, y + nextY, z + nextZ],
      radius: radii[which],
      shade: shades[which],
    };
  });
}
