import { mix, smoothstep, type Triple, GOLDEN_ANGLE } from '../../core/maths';
import { distanceBetween } from '../../core/triples';
import type { Bough } from './boughs';
import { acrossIt, barkWhere, lieOfTheBark, type LieOfTheBark } from './lie-of-the-bark';
import { createPlantShape, type PlantModel, type PlantShape } from './plant-shape';
import type { DrawnIn } from './plant-stems';
import {
  alongACurve,
  fewerRings,
  headingsAlong,
  LENGTHS_TO_A_STRETCH_AT_MOST,
  type Rings,
} from './wood-along-a-curve';
import { createWoodJoins, type JoinedRun } from './wood-joins';

// Runs of wood: curved tubes that wear a bark of their own picture. Trunks, limbs and roots are laid
// of them (tree-frames.ts, pisonia-wood.ts, pandanus-wood.ts), each run in every shape its tree has.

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
    /** For a trunk's foot: its ridges (plant-stems.ts, `flutes`), and how far they stand out at each point. */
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

// A trunk whose foot is roots has so many corners to each of them, at arm's length and from
// further off: a root is a hand's breadth wide and a pace long. (With fourteen corners round a
// foot of five or six ridges, a ridge was two faces and a point, "flat and faceted, with
// pointed corners at the hem", a dark wedge on the sand.)
const CORNERS_TO_A_RIDGE = { atArmsLength: 12, afar: 5 };

// (And where it bends, one for so much of its turning (radians), up to so many: with three to a
// stretch, a trunk that leans one way and then the other did so at three corners, which show as
// corners against the sky. A limb, thinner and further up, is spared a few of them.)
const A_LENGTH_TURNS_BY = { atArmsLength: 0.065, ofALimbThere: 0.075, afar: 0.11 };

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
        bark: { atFoot: barkAt[at].taken, atTop: barkAt[at + 1].taken },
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
                        away: distanceBetween(points[at - 1], points[at]),
                      },
                after:
                  at + 2 >= points.length
                    ? undefined
                    : {
                        radius: radii[at + 2],
                        by: flutes.by[at + 2] ?? 0,
                        away: distanceBetween(points[at + 1], points[at + 2]),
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
      const beginsRound = along * GOLDEN_ANGLE;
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
