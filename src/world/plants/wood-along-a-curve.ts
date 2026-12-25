import { FULL_TURN, type Triple } from '../../core/maths';
import { distanceBetween, dot, unit, wayFrom } from '../../core/triples';

// The line a run of wood is laid along (wood-runs.ts): a curve through its points, in as many
// lengths as its bends ask for.

/** A fluted trunk's rings are level from under the ground up to this height in its model (m): two hands over the ground's own, where its roots' backs lie. */
const A_FOOT_IS_LEVEL_UP_TO = 0.32;

// A run is drawn near to as a curve through its points, each stretch between two of them in so
// many lengths: one for every so many of its thicknesses, and no more than so many. (Straight
// from point to point, a limb was "straight tubes broken at kinks".) From afar it is straight.
const A_LENGTH_IS_SO_MANY_THICKNESSES = 0.9;
export const LENGTHS_TO_A_STRETCH_AT_MOST = 3;

const LENGTHS_TO_A_BEND_AT_MOST = 8;
/** A knotty trunk swells and thins along its length by so much of its thickness, once in about so many of its thicknesses. */
const KNOTS = { by: 0.05, apart: 7 } as const;

/** The angle between two ways, each one long. */
const angleBetween = (a: Triple, b: Triple): number =>
  Math.acos(Math.min(1, Math.max(-1, dot(a, b))));

/** The points a run of wood goes through. */
interface BentLine {
  points: readonly Triple[];
  /** How thick the wood is at each, and by what share of that its ridges stand out (none, if empty). */
  radii: readonly number[];
  flutedBy: readonly number[];
  /**
   * The way the wood it springs from runs, which it sets out: so that a limb leaves its trunk as a
   * real one does, along it at first, and swings out.
   */
  leaves: Triple | undefined;
}

/** How finely a curve is followed. */
interface LengthsOfACurve {
  /** So many lengths to a stretch between two points at most, but where it bends: there one for so much turning (radians). */
  lengthsAtMost: number;
  aLengthTurnsBy: number;
  /** Whether it swells and thins along its length. */
  isKnotty: boolean;
}

/**
 * The points of a curve through a bent line's, and how thick the wood is at each: it passes each
 * point heading from the one before to the one after.
 */
export function alongACurve(
  { points, radii, leaves, flutedBy }: BentLine,
  { lengthsAtMost, aLengthTurnsBy, isKnotty }: LengthsOfACurve,
): { points: Triple[]; radii: number[]; flutedBy: number[]; liesAt: number[] } {
  const last = points.length - 1;
  const heading = (at: number): Triple =>
    at === 0 && leaves !== undefined
      ? unit(leaves)
      : unit(wayFrom(points[Math.max(at - 1, 0)], points[Math.min(at + 1, last)]));
  const curve = {
    points: [points[0]],
    radii: [radii[0]],
    flutedBy: [flutedBy[0] ?? 0],
    /** Where each lies along the run: 2.5 is half way from its third point to its fourth. */
    liesAt: [0],
  };
  let gone = 0;
  for (let at = 0; at < last; at++) {
    const from = points[at];
    const to = points[at + 1];
    const chord = distanceBetween(from, to);
    const thick = radii[at] + radii[at + 1];
    // (a stretch longer than half its own thickness is in two lengths at least: a stout trunk's
    // stretches are short for their thickness, and in one length each its outline had corners)
    const atLeast = chord > 0.5 * thick ? 2 : 1;
    const sets = heading(at);
    const arrives = heading(at + 1);
    const straight = unit(wayFrom(from, to));
    const turns = angleBetween(sets, straight) + angleBetween(straight, arrives);
    const lengths = Math.max(
      Math.min(
        lengthsAtMost,
        Math.max(atLeast, Math.round(chord / (A_LENGTH_IS_SO_MANY_THICKNESSES * thick))),
      ),
      lengthsAtMost < LENGTHS_TO_A_STRETCH_AT_MOST || chord < thick
        ? 0
        : Math.min(LENGTHS_TO_A_BEND_AT_MOST, Math.ceil(turns / aLengthTurnsBy)),
    );
    for (let piece = 1; piece <= lengths; piece++) {
      const t = piece / lengths;
      // (Hermite's curve, its ends' speeds the chord's length: it rounds a bend and overshoots none)
      const h00 = 2 * t * t * t - 3 * t * t + 1;
      const h10 = t * t * t - 2 * t * t + t;
      const h01 = -2 * t * t * t + 3 * t * t;
      const h11 = t * t * t - t * t;
      curve.points.push([
        h00 * from[0] + h10 * chord * sets[0] + h01 * to[0] + h11 * chord * arrives[0],
        h00 * from[1] + h10 * chord * sets[1] + h01 * to[1] + h11 * chord * arrives[1],
        h00 * from[2] + h10 * chord * sets[2] + h01 * to[2] + h11 * chord * arrives[2],
      ]);
      const thinned = at === 0 && leaves !== undefined ? t * t * (3 - 2 * t) : t;
      const radius = radii[at] + (radii[at + 1] - radii[at]) * thinned;
      gone += chord / lengths;
      // (not at its foot, whose rings say themselves how it swells, nor where it closes)
      const isKnottyHere = isKnotty && chord > thick && at + 1 < last;
      const swells = isKnottyHere
        ? Math.sin((gone * FULL_TURN) / (KNOTS.apart * thick)) * Math.sin(Math.PI * t)
        : 0;
      curve.radii.push(radius * (1 + KNOTS.by * swells));
      const fluted = flutedBy[at] ?? 0;
      curve.flutedBy.push(fluted + ((flutedBy[at + 1] ?? 0) - fluted) * t);
      curve.liesAt.push(at + t);
    }
  }
  return curve;
}

/** The way a run goes at each of its points: at a bend, half way between the two stems that meet there. */
export function headingsAlong(
  points: readonly Triple[],
  leaves: Triple | undefined,
  hasFoot: boolean,
): Triple[] {
  return points.map((point, at): Triple => {
    if (at === 0 && leaves !== undefined) return unit(leaves);
    // (a trunk's foot stands level in the ground however the trunk leans above it: squared to
    // a leaning stem, a spread foot stood out of the ground on its one side like a tent's flap)
    if (hasFoot && point[1] <= A_FOOT_IS_LEVEL_UP_TO) return [0, 1, 0];
    const before =
      at > 0 ? unit(wayFrom(points[at - 1], point)) : unit(wayFrom(point, points[at + 1]));
    const after = at + 1 < points.length ? unit(wayFrom(point, points[at + 1])) : before;
    return unit([before[0] + after[0], before[1] + after[1], before[2] + after[2]]);
  });
}

/** The rings a shape of a run is made of: their middles, how thick the wood is at each, and where along the run each lies. */
export interface Rings {
  points: readonly Triple[];
  radii: readonly number[];
  liesAt: readonly number[];
}

/** Which of a run's points a shape from afar keeps: its first, its last, and each between that lies over half the run's thickness from the last kept. */
export function fewerRings(points: readonly Triple[], radii: readonly number[]): number[] {
  const kept = [0];
  for (let at = 1; at < points.length - 1; at++) {
    if (distanceBetween(points[kept[kept.length - 1]], points[at]) > radii[at]) kept.push(at);
  }
  kept.push(points.length - 1);
  return kept;
}
