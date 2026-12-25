import { FULL_TURN, lengthOfSides, mix, smoothstep, type Triple } from '../../core/maths';
import { createPlantShape, type DrawnIn, type PlantModel, type PlantShape } from './plant-shape';
import { boughFrom, type Bough } from './boughs';
import { createWoodJoins, type JoinedRun } from './wood-joins';

// A tree's frame of trunk and limbs, and the runs of wood it is laid in: curved tubes that wear a
// bark of their own picture, closed at every fork. The trees that bear rosettes are built on it
// (rosette-trees.ts), and the pandanus (pandanus.ts).

/**
 * A tree's frame. Its trunk runs from well under the ground (planted on a slope or tilted, a
 * trunk that ended a hand under it showed its cut end on the downhill side) up to its fork: wide
 * where it enters the ground, as a trunk's root collar is. From the fork so many limbs wander
 * out, each to a fork of its own, and from there lesser limbs go on, crooked, to the ends that
 * carry the crown's masses. (A trunk and straight limbs fanned from one point was "a candelabra".)
 */
export interface TreeFrame {
  /** Where the trunk is at each point below its fork, and how thick at each and at the fork. */
  trunk: { points: readonly Triple[]; radii: readonly number[]; sides: number; flutes?: Flutes };
  fork: Triple;
  /** Which of the crown's masses each limb from the trunk's fork carries, by number. */
  carries: readonly (readonly number[])[];
  /** How far out from the trunk's fork towards what it carries, and how far up, a limb's own fork is. */
  forksOut: number;
  forksUp: number;
  /** How thick the limbs are: from the trunk's fork to their own, and from there to their ends. */
  radii: { first: readonly number[]; second: readonly number[] };
  /** How far a limb's bend stands off the straight line between its ends, in metres. */
  wanders: number;
  /**
   * Where wood forks, the wood below runs on a little past the fork and closes to a point, and
   * what springs from it begins back inside it: so that no open end shows between the limbs
   * ("gaps where the branches meet": Ryan, 7 December 2026). As shares of the thickness of the
   * wood that forks. A limb begins more than that thickness back, nearly as thick as the wood
   * it leaves, and sets out along it: begun at the fork, thin and at its own angle, it stood
   * out of the trunk's side over a ledge, "like a sleeve".
   */
  forks: { runsOn: number; closesTo: number; beginsInside: number };
  /**
   * Its bark's picture goes so many times round, and along once in so many metres. (As many round
   * a limb as round the trunk, for a limb wears the trunk's bark on: `WoodItLeaves`.)
   */
  bark: { round: number; metresAlong: number; limbSides: number };
}

const lengthOf = (from: Triple, to: Triple) =>
  lengthOfSides(to[0] - from[0], to[1] - from[1], to[2] - from[2]);

export const way = (from: Triple, to: Triple): Triple => [
  to[0] - from[0],
  to[1] - from[1],
  to[2] - from[2],
];

/** The point so far from `from`, the way wood runs from `towards` to `from` (or back along it, for a distance under 0). */
export function pastIt(towards: Triple, from: Triple, distance: number): Triple {
  const length = lengthOf(towards, from) || 1;
  return [
    from[0] + ((from[0] - towards[0]) / length) * distance,
    from[1] + ((from[1] - towards[1]) / length) * distance,
    from[2] + ((from[2] - towards[2]) / length) * distance,
  ];
}

/**
 * A trunk's ridges where its roots leave it: so many, the first so far round, standing out by
 * this share of its thickness at each of a run's points; and how far one may fall short of
 * another, as a share of its reach (all alike if left out).
 */
export interface Flutes {
  count: number;
  turn: number;
  by: readonly number[];
  uneven?: number;
  /** How much narrower a ridge is for each share of the trunk's thickness it stands out by (not at all if left out). */
  narrows?: number;
  tapers?: number;
  /** How far round the trunk a ridge may turn aside for each such share (radians; not at all if left out). */
  wanders?: number;
  /**
   * For a stem that stands in a clump: the way out of the clump from it, level (x and z), and
   * the share of their reach its ridges keep the other way, where its neighbours stand.
   */
  facesOut?: { x: number; z: number; least: number };
  /**
   * The share the trunk takes of a foot's darkening: its stain towards the ground, the dark of
   * its nooks and its roots' stain (all of it if left out). Pale bark shows a shade that dark
   * bark hides: with all of it, a pale tree's bottom was "a bit unnaturally dark" (Ryan, 8
   * December 2026), "dipped in grey paint".
   */
  darkened?: number;
}

/** How a bark's picture is laid: along the wood once in so many metres. */
interface WoodRuns {
  wood: PlantShape;
  /** The wood with its runs in it, each joined to those it meets: asked for when all are told of. */
  model: () => PlantModel;
  /**
   * A run of wood through `points`, as thick at each as `radii` says, of so many sides, its
   * bark's picture going so many times round it. Gives how its bark lies, for what springs from it.
   */
  run: (
    points: readonly Triple[],
    radii: readonly number[],
    sides: number,
    round: number,
    leaves?: WoodItLeaves,
    /** For thin wood seen only from near (a root): fewer lengths to a stretch, and none of it from afar. */
    thin?: { lengthsAtMost: number },
    /** For a trunk's foot: its ridges (plant-shape.ts, `flutes`), and how far they stand out at each point. */
    flutes?: Flutes,
    /** The bough it is, or is part of, which the wind turns about its joint: none for a trunk. */
    bough?: Bough,
  ) => LieOfTheBark;
}

/**
 * The wood a run springs from: the way that wood runs there, which is the way the run's first
 * ring faces (its own stood a ledge out of the fork's far side), and that wood's bark, which the
 * run wears on from the place where it begins, if it goes as many times round. (Limbs begun as
 * thick as their trunk and each in bark of its own met it in a level line right round the tree at
 * eye height, "a hard horizontal seam where two barks meet".)
 */
export interface WoodItLeaves {
  runs: Triple;
  bark: LieOfTheBark;
  /** Where on that wood it begins, counted in that wood's points. */
  at: number;
}

// A run is drawn near to as a curve through its points, each stretch between two of them in so
// many lengths: one for every so many of its thicknesses, and no more than so many. (Straight
// from point to point, a limb was "straight tubes broken at kinks".) From afar it is straight.
// Wood is stained dark where it stands in the ground, to this much of its light, and lightens
// to its own over so many metres above it: no tree's foot met the ground with any darkening,
// and each "sat on the litter".
const AT_THE_GROUND = 0.64;
const STAINED_UP_TO = 0.55;
const stainedAt = (height: number): number => {
  const up = Math.min(1, Math.max(0, height / STAINED_UP_TO));
  return AT_THE_GROUND + (1 - AT_THE_GROUND) * up * up * (3 - 2 * up);
};

/** A fluted trunk's rings are level from under the ground up to this height in its model (m): two hands over the ground's own, where its roots' backs lie. */
const A_FOOT_IS_LEVEL_UP_TO = 0.32;
// A trunk whose foot is roots has so many corners to each of them, at arm's length and from
// further off: a root is a hand's breadth wide and a pace long. (With fourteen corners round a
// foot of five or six ridges, a ridge was two faces and a point, "flat and faceted, with
// pointed corners at the hem", a dark wedge on the sand.)
const CORNERS_TO_A_RIDGE = { atArmsLength: 12, afar: 5 };

const A_LENGTH_IS_SO_MANY_THICKNESSES = 0.9;
const LENGTHS_TO_A_STRETCH_AT_MOST = 3;
// (And where it bends, one for so much of its turning (radians), up to so many: with three to a
// stretch, a trunk that leans one way and then the other did so at three corners, which show as
// corners against the sky. A limb, thinner and further up, is spared a few of them.)
const A_LENGTH_TURNS_BY = { atArmsLength: 0.065, ofALimbThere: 0.075, afar: 0.11 };
const LENGTHS_TO_A_BEND_AT_MOST = 8;
/** A trunk that `isKnotty` swells and thins along its length by so much of its thickness, once in about so many of its thicknesses. */
const KNOTS = { by: 0.05, apart: 7 } as const;
/**
 * And at arm's length, of a tree with a shape for that, so many at the least: a limb of six
 * sides, begun inside a round trunk, left a ledge of the trunk over each of its flats. And more
 * if it is so thick (m): that is a limb its trunk forks into, at an eye's height.
 */
const SIDES_AT_ARMS_LENGTH = { atLeast: 10, thick: 0.15, ofAThickOne: 16 };
/** A trunk whose foot is roots has so many above them there, where it is round. */
const SIDES_ABOVE_ITS_ROOTS_AT_ARMS_LENGTH = 24;
/** The round trunk begins inside the top of its rooted foot, this much thinner, so that no two skins lie in one place. */
const BEGINS_INSIDE_ITS_FOOT = 0.985;
/**
 * A limb is lit as it leans itself only after so many of its thicknesses. (At once, it was brown
 * from the ground's light down to a level line, and the trunk under it, which leans the other
 * way, grey from the sky's.)
 */
const LIT_ITS_OWN_WAY_AFTER = 4;
/** In the simpler shape, for twenty paces off and more, a run of wood has this share of its sides, and never fewer than so many. */
const SIDES_FROM_AFAR = { share: 0.55, atLeast: 4 };
/** And in the shape for the furthest, seen from across the water, so many whatever it has. */
const SIDES_FURTHEST_OFF = { trunk: 5, limb: 3 };

const unitOf = ([x, y, z]: Triple): Triple => {
  const length = lengthOfSides(x, y, z) || 1;
  return [x / length, y / length, z / length];
};

/** The angle between two ways, each one long. */
const between = (a: Triple, b: Triple): number =>
  Math.acos(Math.min(1, Math.max(-1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])));

/**
 * The points of a curve through `points`, and how thick the wood is at each: it passes each
 * point heading from the one before to the one after, and sets out the way `leaves` runs, if
 * that is given (the wood it springs from: so that a limb leaves its trunk as a real one does,
 * along it at first, and swings out).
 */
function alongACurve(
  points: readonly Triple[],
  radii: readonly number[],
  leaves: Triple | undefined,
  lengthsAtMost: number,
  aLengthTurnsBy: number,
  flutedBy: readonly number[],
  isKnotty: boolean,
): { points: Triple[]; radii: number[]; flutedBy: number[]; liesAt: number[] } {
  const last = points.length - 1;
  const heading = (at: number): Triple =>
    at === 0 && leaves !== undefined
      ? unitOf(leaves)
      : unitOf(way(points[Math.max(at - 1, 0)], points[Math.min(at + 1, last)]));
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
    const chord = lengthOf(from, to);
    const thick = radii[at] + radii[at + 1];
    // (a stretch longer than half its own thickness is in two lengths at least: a stout trunk's
    // stretches are short for their thickness, and in one length each its outline had corners)
    const atLeast = chord > 0.5 * thick ? 2 : 1;
    const sets = heading(at);
    const arrives = heading(at + 1);
    const straight = unitOf(way(from, to));
    const turns = between(sets, straight) + between(straight, arrives);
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
function headingsAlong(
  points: readonly Triple[],
  leaves: Triple | undefined,
  hasFoot: boolean,
): Triple[] {
  return points.map((point, at): Triple => {
    if (at === 0 && leaves !== undefined) return unitOf(leaves);
    // (a trunk's foot stands level in the ground however the trunk leans above it: squared to
    // a leaning stem, a spread foot stood out of the ground on its one side like a tent's flap)
    if (hasFoot && point[1] <= A_FOOT_IS_LEVEL_UP_TO) return [0, 1, 0];
    const before = at > 0 ? unitOf(way(points[at - 1], point)) : unitOf(way(point, points[at + 1]));
    const after = at + 1 < points.length ? unitOf(way(point, points[at + 1])) : before;
    return unitOf([before[0] + after[0], before[1] + after[1], before[2] + after[2]]);
  });
}

/** What is left of `way` when none of it goes along `runs`: square to it, and one long. */
function squaredTo(runs: Triple, way: Triple): Triple {
  const along = way[0] * runs[0] + way[1] * runs[1] + way[2] * runs[2];
  return unitOf([way[0] - along * runs[0], way[1] - along * runs[1], way[2] - along * runs[2]]);
}

/**
 * How the bark lies on a run: at each ring of its nearest shape, how much of the bark's picture
 * the run has taken by there, and the way across it that the picture begins.
 *
 * Every shape of the run wears this one skin, whatever rings it has itself. (Each measured the
 * bark along its own bends, and shorter with fewer of them: where a tree changed shape its bark
 * leapt to another place, all over it, 14 m from the eye.)
 */
interface LieOfTheBark {
  liesAt: readonly number[];
  taken: readonly number[];
  across: readonly Triple[];
  /** The way the wood runs at each. */
  headings: readonly Triple[];
  /**
   * The way its first ring is lit as if it ran: that of the wood it springs from, and the rings
   * after it by degrees as they run themselves (`LIT_ITS_OWN_WAY_AFTER`).
   */
  litAtFirstAs: Triple;
}

/** How the bark lies at one place on a run: how much of its picture has gone by, the way across the run that the picture begins, and the way the run goes. */
interface BarkAtARing {
  taken: number;
  across: Triple;
  heading: Triple;
}

/** The way across a run that heads `first`, so far round it (radians). */
function acrossIt(first: Triple, beginsRound: number): Triple {
  const upright: Triple = Math.abs(first[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  const aside = unitOf([
    first[1] * upright[2] - first[2] * upright[1],
    first[2] * upright[0] - first[0] * upright[2],
    first[0] * upright[1] - first[1] * upright[0],
  ]);
  return squaredTo(first, [
    upright[0] * Math.cos(beginsRound) + aside[0] * Math.sin(beginsRound),
    upright[1] * Math.cos(beginsRound) + aside[1] * Math.sin(beginsRound),
    upright[2] * Math.cos(beginsRound) + aside[2] * Math.sin(beginsRound),
  ]);
}

function lieOfTheBark(
  points: readonly Triple[],
  headings: readonly Triple[],
  liesAt: readonly number[],
  begins: BarkAtARing,
  metresAlong: number,
): LieOfTheBark {
  const across = [begins.across];
  const taken = [begins.taken];
  // Each ring's first corner lies as the last ring's did, as nearly as its own run lets it.
  for (let at = 1; at < points.length; at++) {
    across.push(squaredTo(headings[at], across[at - 1]));
    taken.push(taken[at - 1] + lengthOf(points[at - 1], points[at]) / metresAlong);
  }
  return { liesAt, taken, across, headings, litAtFirstAs: begins.heading };
}

/** The rings a shape of a run is made of: their middles, how thick the wood is at each, and where along the run each lies. */
interface Rings {
  points: readonly Triple[];
  radii: readonly number[];
  liesAt: readonly number[];
}

/** How it lies at one place along the run, for a ring there that faces the way `runs`. */
function barkWhere(
  { liesAt, taken, across, headings }: LieOfTheBark,
  place: number,
  runs: Triple,
): BarkAtARing {
  let next = 1;
  while (next < liesAt.length - 1 && liesAt[next] < place) next++;
  const share = (place - liesAt[next - 1]) / (liesAt[next] - liesAt[next - 1]);
  const between = (from: Triple, to: Triple): Triple => [
    from[0] + (to[0] - from[0]) * share,
    from[1] + (to[1] - from[1]) * share,
    from[2] + (to[2] - from[2]) * share,
  ];
  return {
    taken: taken[next - 1] + (taken[next] - taken[next - 1]) * share,
    across: squaredTo(runs, between(across[next - 1], across[next])),
    heading: unitOf(between(headings[next - 1], headings[next])),
  };
}

/** Which of a run's points a shape from afar keeps: its first, its last, and each between that lies over half the run's thickness from the last kept. */
function fewerRings(points: readonly Triple[], radii: readonly number[]): number[] {
  const kept = [0];
  for (let at = 1; at < points.length - 1; at++) {
    if (lengthOf(points[kept[kept.length - 1]], points[at]) > radii[at]) kept.push(at);
  }
  kept.push(points.length - 1);
  return kept;
}

/**
 * A shape of wood built of runs, each run's bark beginning where the last's left off, so that no
 * two wear the same stretch.
 *
 * `hasFinerFoot` is for a tree whose foot is roots that run out (`narrows` in its trunk's
 * ridges): the wood has a shape for the trees at arm's length, the same but for more corners to
 * a root, and from further off a root has as few as any ridge. (With the many in every tree
 * shown as itself, the feet were a fiftieth more triangles in a frame among the trees.)
 */
export function createWoodRuns(metresAlong: number, hasFinerFoot = false): WoodRuns {
  // (it has no leaves to place: its stream of random numbers is never drawn from)
  const wood = createPlantShape(() => 0.5, {
    inLeafAtlas: false,
    hasCloseUp: hasFinerFoot,
    hasFarther: true,
  });
  let along = 0;
  // Every run is told of before any is laid: a trunk's skin turns towards limbs laid after it.
  const joins = createWoodJoins();
  const runOfBark = new Map<LieOfTheBark, JoinedRun>();
  const layings: { bough: Bough | null; layIt: () => void }[] = [];
  /** Lays a run through the points into some of the wood's shapes. */
  const lay = (
    { points, radii, liesAt }: Rings,
    bark: LieOfTheBark,
    // (where each run's picture begins round it is a way of its own, by where its bark begins:
    // a pandanus's roots were all "the same board, with the same rows of dark dots")
    beginsRound: number,
    { sides, aboveItsRoots }: { sides: number; aboveItsRoots: number },
    round: number,
    leaves: Triple | undefined,
    drawnIn: DrawnIn,
    flutes: Flutes | undefined,
    joined: JoinedRun | undefined,
  ): void => {
    const runsAt = headingsAlong(points, leaves, flutes !== undefined);
    const barkAt = runsAt.map((runs, at) => barkWhere(bark, liesAt[at], runs));
    const litAt = runsAt.map(([x, y, z], at): Triple => {
      const [fromX, fromY, fromZ] = bark.litAtFirstAs;
      const gone = (barkAt[at].taken - barkAt[0].taken) * metresAlong;
      const itsOwn = smoothstep(0, LIT_ITS_OWN_WAY_AFTER * radii[0], gone);
      return [mix(fromX, x, itsOwn), mix(fromY, y, itsOwn), mix(fromZ, z, itsOwn)];
    });
    // (a trunk is round from the first of its lengths that has no ridge at either end)
    const ridgedBy = (at: number) => flutes?.by[at] ?? 0;
    const roundFrom =
      flutes === undefined || aboveItsRoots >= sides
        ? points.length
        : points.findIndex((_, at) => at > 0 && ridgedBy(at) === 0 && ridgedBy(at + 1) === 0);
    const addLength = (at: number, itsSides: number, thinner: number): void => {
      wood.addStem({
        from: points[at],
        to: points[at + 1],
        fromRadius: radii[at] * thinner,
        toRadius: radii[at + 1],
        barkStart: barkAt[at].taken,
        barkSpan: barkAt[at + 1].taken - barkAt[at].taken,
        barkRound: round,
        sides: itsSides,
        join:
          joined === undefined
            ? undefined
            : joins.of(joined, points[at], points[at + 1], Math.max(radii[at], radii[at + 1])),
        lit: {
          atFoot: 1 - (1 - stainedAt(points[at][1])) * (flutes?.darkened ?? 1),
          atTop: 1 - (1 - stainedAt(points[at + 1][1])) * (flutes?.darkened ?? 1),
        },
        runs: {
          atFoot: runsAt[at],
          atTop: runsAt[at + 1],
          litAs: { atFoot: litAt[at], atTop: litAt[at + 1] },
          across: { atFoot: barkAt[at].across, atTop: barkAt[at + 1].across },
        },
        flutes:
          flutes === undefined
            ? undefined
            : {
                count: flutes.count,
                turn: flutes.turn,
                atFoot: flutes.by[at] ?? 0,
                atTop: flutes.by[at + 1] ?? 0,
                uneven: flutes.uneven,
                narrows: flutes.narrows,
                tapers: flutes.tapers,
                wanders: flutes.wanders,
                darkened: flutes.darkened,
                // (a level ring's corner at an angle round it looks that angle less the
                // run's own turn, from +x towards +z)
                faces:
                  flutes.facesOut === undefined
                    ? undefined
                    : {
                        round: Math.atan2(flutes.facesOut.z, flutes.facesOut.x) + beginsRound,
                        least: flutes.facesOut.least,
                      },
                before:
                  at === 0
                    ? undefined
                    : {
                        radius: radii[at - 1],
                        by: flutes.by[at - 1] ?? 0,
                        away: lengthOf(points[at - 1], points[at]),
                      },
                after:
                  at + 2 >= points.length
                    ? undefined
                    : {
                        radius: radii[at + 2],
                        by: flutes.by[at + 2] ?? 0,
                        away: lengthOf(points[at + 1], points[at + 2]),
                      },
              },
        drawnIn,
      });
    };
    for (let at = 0; at + 1 < points.length; at++) {
      if (at <= roundFrom) addLength(at, sides, 1);
      if (at >= roundFrom) {
        addLength(at, aboveItsRoots, at === roundFrom ? BEGINS_INSIDE_ITS_FOOT : 1);
      }
    }
  };
  return {
    wood,
    model() {
      for (const { bough, layIt } of layings) {
        wood.turnWith(bough);
        layIt();
      }
      return wood.model();
    },
    run(points, radii, sides, round, leaves, thin, flutes, bough) {
      const laidLater = (layIt: () => void) => layings.push({ bough: bough ?? null, layIt });
      // (a tree with a shape for arm's length has its bends in fewer lengths a few steps off: in as
      // many, the rounder trunks were 28 thousand triangles more to a frame looking inland)
      const curveSeen = (aLengthTurnsBy: number) => {
        const curve = alongACurve(
          points,
          radii,
          leaves?.runs,
          thin?.lengthsAtMost ?? LENGTHS_TO_A_STRETCH_AT_MOST,
          aLengthTurnsBy,
          flutes?.by ?? [],
          flutes?.narrows !== undefined,
        );
        return {
          points: curve.points,
          radii: curve.radii,
          liesAt: curve.liesAt,
          flutes: flutes === undefined ? undefined : { ...flutes, by: curve.flutedBy },
        };
      };
      const near = curveSeen(
        flutes === undefined ? A_LENGTH_TURNS_BY.ofALimbThere : A_LENGTH_TURNS_BY.atArmsLength,
      );
      const headings = headingsAlong(near.points, leaves?.runs, flutes !== undefined);
      const beginsRound = along * 2.39996;
      const bark = lieOfTheBark(
        near.points,
        headings,
        near.liesAt,
        leaves === undefined
          ? { taken: along, across: acrossIt(headings[0], beginsRound), heading: headings[0] }
          : barkWhere(leaves.bark, leaves.at, headings[0]),
        metresAlong,
      );
      along += bark.taken[bark.taken.length - 1] - bark.taken[0];
      // (thin wood, a pandanus's many roots, is joined to nothing)
      const joined =
        thin === undefined
          ? joins.add({
              points: near.points,
              radii: near.radii,
              leaves: leaves && runOfBark.get(leaves.bark),
              bark: { taken: bark.taken, across: bark.across, round },
            })
          : undefined;
      if (joined !== undefined) runOfBark.set(bark, joined);
      // (the simpler shape, for twenty paces off and more, has no corner on every root's crest:
      // that was six thousand triangles a frame for what is four dots wide. Nor has it every ring
      // of a foot that is roots: only those more than half the trunk's thickness from the last.)
      if (thin === undefined) {
        const kept =
          flutes?.narrows === undefined ? points.map((_, at) => at) : fewerRings(points, radii);
        const layFromAfar = (sidesThere: number, drawnIn: DrawnIn, isJoined: boolean) => {
          const fewer = Math.min(sides, sidesThere);
          laidLater(() => {
            lay(
              {
                points: kept.map((at) => points[at]),
                // (a run has one thickness more than its points: its last, where it closes)
                radii: [...kept.map((at) => radii[at]), ...radii.slice(points.length)],
                liesAt: kept,
              },
              bark,
              beginsRound,
              { sides: fewer, aboveItsRoots: fewer },
              round,
              leaves?.runs,
              drawnIn,
              flutes === undefined
                ? undefined
                : { ...flutes, by: kept.map((at) => flutes.by[at] ?? 0) },
              isJoined ? joined : undefined,
            );
          });
        };
        layFromAfar(
          Math.max(SIDES_FROM_AFAR.atLeast, Math.round(sides * SIDES_FROM_AFAR.share)),
          'the simpler shape',
          true,
        );
        const { trunk, limb } = SIDES_FURTHEST_OFF;
        layFromAfar(flutes === undefined ? limb : trunk, 'the furthest shape', false);
      }
      const layNear = (
        curve: typeof near,
        itsSides: { sides: number; aboveItsRoots: number },
        drawnIn: DrawnIn,
      ) =>
        laidLater(() => {
          lay(
            curve,
            bark,
            beginsRound,
            itsSides,
            round,
            leaves?.runs,
            drawnIn,
            curve.flutes,
            joined,
          );
        });
      if (!hasFinerFoot) {
        layNear(near, { sides, aboveItsRoots: sides }, 'the nearer shapes');
        return bark;
      }
      // (beyond arm's length a root has a few corners, and its crest still one of them: with
      // the trunk's own sides, which are no whole number to a ridge, some roots were cut short
      // and the foot was another foot ten paces on)
      const roots = flutes?.narrows === undefined ? 0 : flutes.count;
      layNear(
        curveSeen(A_LENGTH_TURNS_BY.afar),
        { sides: Math.max(sides, roots * CORNERS_TO_A_RIDGE.afar), aboveItsRoots: sides },
        'the full shape',
      );
      const { atLeast, thick, ofAThickOne } = SIDES_AT_ARMS_LENGTH;
      layNear(
        near,
        {
          sides: Math.max(
            sides,
            atLeast,
            radii[0] > thick ? ofAThickOne : 0,
            roots * CORNERS_TO_A_RIDGE.atArmsLength,
          ),
          aboveItsRoots: SIDES_ABOVE_ITS_ROOTS_AT_ARMS_LENGTH,
        },
        'the close-up',
      );
      return bark;
    },
  };
}

/**
 * Where wood that forks at `fork` closes to a point: so far on, the way between what springs from
 * it (`towards`), or straight on from `before` if those go opposite ways. Straight on always,
 * its end stood out between crooked limbs as "a broken-off stump", "a pointed cone in the crotch".
 */
export function closedBetween(
  before: Triple,
  fork: Triple,
  towards: readonly Triple[],
  distance: number,
): Triple {
  const between: [number, number, number] = [0, 0, 0];
  for (const point of towards) {
    const heads = unitOf(way(fork, point));
    between[0] += heads[0];
    between[1] += heads[1];
    between[2] += heads[2];
  }
  if (lengthOfSides(...between) < 0.3 * towards.length) return pastIt(before, fork, distance);
  const heads = unitOf(between);
  return [
    fork[0] + heads[0] * distance,
    fork[1] + heads[1] * distance,
    fork[2] + heads[2] * distance,
  ];
}

/**
 * Wood that forks is whole where its limbs begin inside it, thinned to this share of itself at
 * its fork, and so thick half way from there to its point. The limbs are what shows from where
 * they begin: whole up to its fork, it stood out as a shoulder on the side no limb leaves, and
 * under a limb that turns up as a square heel.
 */
const THINS_INSIDE_ITS_LIMBS = { atItsFork: 0.6, halfWay: 0.42 };

/** The end of wood that forks: where its limbs begin, its fork, and the point it closes to, with how thick it is at each. */
function insideItsLimbs(
  before: Triple,
  fork: Triple,
  towards: readonly Triple[],
  thick: number,
  { runsOn, closesTo, beginsInside }: TreeFrame['forks'],
): { limbsBegin: Triple; points: Triple[]; radii: number[] } {
  const limbsBegin = pastIt(before, fork, -thick * beginsInside);
  const point = closedBetween(before, fork, towards, thick * runsOn);
  const halfWay: Triple = [
    (fork[0] + point[0]) / 2,
    (fork[1] + point[1]) / 2,
    (fork[2] + point[2]) / 2,
  ];
  const { atItsFork, halfWay: thickHalfWay } = THINS_INSIDE_ITS_LIMBS;
  return {
    limbsBegin,
    points: [limbsBegin, fork, halfWay, point],
    radii: [thick, thick * atItsFork, thick * thickHalfWay, thick * closesTo],
  };
}

/**
 * A limb begins a little thinner than the wood it leaves, so that it comes out through that wood's
 * skin by degrees: as thick as it, its first ring stood out all round as a step.
 */
const BEGINS_THINNER = 0.93;

/** How much of a limb's own way is in the way it sets out, beside that of the wood it leaves. */
const SETS_OUT_ITS_OWN_WAY = 0.25;

/** A limb of this length and over wanders by the whole of its frame's `wanders`, a shorter one by its share. */
const A_LIMB_WANDERS_IN_FULL_FROM = 2;

/** Where each limb from the trunk's fork forks again: part of the way to the middle of the ends it carries. */
function limbsForks(frame: TreeFrame, limbEnds: readonly Triple[]): Triple[] {
  return frame.carries.map((carried) => {
    const between = [0, 1, 2].map(
      (axis) => carried.reduce((sum, which) => sum + limbEnds[which][axis], 0) / carried.length,
    );
    return [
      frame.fork[0] + (between[0] - frame.fork[0]) * frame.forksOut,
      frame.fork[1] + (between[1] - frame.fork[1]) * frame.forksUp,
      frame.fork[2] + (between[2] - frame.fork[2]) * frame.forksOut,
    ];
  });
}

/**
 * The boughs of a frame that the wind turns, one to each end: from its limb's fork to that end. The
 * trunk and the limbs from its own fork are too thick to be seen to give.
 */
export function boughsOf(frame: TreeFrame, limbEnds: readonly Triple[]): Bough[] {
  const forks = limbsForks(frame, limbEnds);
  return limbEnds.map((end, which) =>
    boughFrom(forks[frame.carries.findIndex((carried) => carried.includes(which))], end),
  );
}

/** A tree's trunk and limbs, to be drawn with its bark's own picture: `limbEnds` is where each limb ends, by number. */
export function frameWood(frame: TreeFrame, limbEnds: readonly Triple[]): PlantModel {
  const { trunk, forks, bark } = frame;
  const { model, run } = createWoodRuns(bark.metresAlong, trunk.flutes?.narrows !== undefined);
  const limbOf = (
    points: readonly Triple[],
    radii: readonly number[],
    leaves: WoodItLeaves,
    bough?: Bough,
  ) => run(points, radii, bark.limbSides, bark.round, leaves, undefined, undefined, bough);
  const boughs = boughsOf(frame, limbEnds);
  const trunkAtFork = trunk.radii[trunk.radii.length - 1];
  const belowFork = trunk.points[trunk.points.length - 1];
  // A limb's bend: part way along it, stood off to one side and up, by a turn of its own; by
  // less for a short limb than a long one (by the whole of it, a limb a metre long was a dog's
  // leg, "a square, box-like corner").
  const bend = (from: Triple, to: Triple, partWay: number, turn: number): Triple => {
    const [dx, , dz] = way(from, to);
    const level = lengthOfSides(dx, dz) || 1;
    const wanders = frame.wanders * Math.min(1, lengthOf(from, to) / A_LIMB_WANDERS_IN_FULL_FROM);
    const aside = Math.sin(turn) * wanders;
    return [
      from[0] + dx * partWay + (-dz / level) * aside,
      from[1] + (to[1] - from[1]) * partWay + Math.abs(Math.cos(turn)) * wanders,
      from[2] + dz * partWay + (dx / level) * aside,
    ];
  };
  // A limb sets out nearly the way the wood it leaves runs: wholly so, a limb that left its
  // parent sideways turned a mitred corner as it came out of it; half its own way, its underside
  // faced the ground from the first, and stood dark over the trunk's rim, "like a collar".
  const setsOut = (parentsWay: Triple, from: Triple, to: Triple): Triple => {
    const along = unitOf(parentsWay);
    const own = unitOf(way(from, to));
    return [
      along[0] + own[0] * SETS_OUT_ITS_OWN_WAY,
      along[1] + own[1] * SETS_OUT_ITS_OWN_WAY,
      along[2] + own[2] * SETS_OUT_ITS_OWN_WAY,
    ];
  };
  // Each limb from the trunk's fork: the ends it carries, its own fork, and its bend on the way.
  const limbs = limbsForks(frame, limbEnds).map((fork, limb) => ({
    ends: frame.carries[limb].map((which) => limbEnds[which]),
    fork,
    firstBend: bend(frame.fork, fork, 0.5, limb * 2.3 + 0.7),
  }));
  const trunksEnd = insideItsLimbs(
    belowFork,
    frame.fork,
    limbs.map(({ firstBend }) => firstBend),
    trunkAtFork,
    forks,
  );
  // (where its limbs begin hardly above its last bend, the bend is left to them: two rings nearer
  // than the wood is thick, each tilted its own way, had a wedge of smeared bark between them)
  const bends =
    trunk.points.length - (lengthOf(belowFork, trunksEnd.limbsBegin) < trunkAtFork ? 1 : 0);
  const trunksBark = run(
    [...trunk.points.slice(0, bends), ...trunksEnd.points],
    [...trunk.radii.slice(0, bends), ...trunksEnd.radii],
    trunk.sides,
    bark.round,
    undefined,
    undefined,
    trunk.flutes,
  );
  const trunksWay = way(belowFork, frame.fork);
  limbs.forEach(({ ends, fork, firstBend }, limb) => {
    const limbAtFork = frame.radii.first[frame.radii.first.length - 1];
    const secondBends = ends.map((end, which) =>
      bend(fork, end, 0.55, limb * 1.9 + which * 2.6 + 1.4),
    );
    const limbsEnd = insideItsLimbs(firstBend, fork, secondBends, limbAtFork, forks);
    const itsPoints = [trunksEnd.limbsBegin, firstBend, ...limbsEnd.points];
    const limbsBark = limbOf(
      itsPoints,
      [trunkAtFork * BEGINS_THINNER, ...frame.radii.first.slice(1, -1), ...limbsEnd.radii],
      { runs: setsOut(trunksWay, frame.fork, firstBend), bark: trunksBark, at: bends },
    );
    ends.forEach((end, which) => {
      limbOf(
        [limbsEnd.limbsBegin, secondBends[which], end],
        [limbAtFork * BEGINS_THINNER, ...frame.radii.second.slice(1)],
        {
          runs: setsOut(way(firstBend, fork), fork, secondBends[which]),
          bark: limbsBark,
          at: itsPoints.indexOf(limbsEnd.limbsBegin),
        },
        boughs[frame.carries[limb][which]],
      );
    });
  });
  return model();
}
