import { FULL_TURN, lengthOfSides, smoothstep, type Triple } from '../../core/maths';

// Where a limb leaves its trunk, two tubes of wood go through each other: the line they meet in
// was a crease, each side lit its own way ("creased, overlapping facets: straight folds where
// limb meets trunk", a judge at arm's length, 24 December 2026). Here the skin of each rounds
// over towards the other as it nears it, so that both face one way where they meet; the groove
// between them is filled a little, as a real fork's is; and where the two are nearly one skin
// the bark of each goes over into the other's.

/** Each side turns towards the other from this far off, as a share of the thinner's thickness. */
const TURNS_FROM = 1.1;
/** The groove is filled from this far off, as such a share, by up to a quarter of that. */
const FILLS_FROM = 0.9;
/** How much of its light the groove loses at its deepest: a fork's bark is pinched there. */
const A_GROOVE_IS_DARK = 0.25;
/** Their barks go over into each other where the two skins face so nearly one way (the cosine between them): none at the first, wholly at the second. */
const BARK_RUNS_ACROSS = { from: 0.2, wholly: 0.75 };

/** A run of wood as the joins see it: its middle line and how thick it is, and the run it springs from. */
interface Run {
  points: readonly Triple[];
  radii: readonly number[];
  leaves: Run | undefined;
  bark: BarkOnARun;
}

/** How a run's bark lies at each of its points: how much of its picture has gone by there, the way across the run that it begins, and how many times it goes round. */
export interface BarkOnARun {
  taken: readonly number[];
  across: readonly Triple[];
  round: number;
}

/** What a join makes of a point of a run's skin: where it goes, how it faces, and how much of its light it keeps. */
export interface JoinedSkin {
  at: Triple;
  faces: Triple;
  lit: number;
  /** Where in the bark's picture it reads: round the wood, and along it. */
  bark: BarkPlace;
}
type BarkPlace = readonly [round: number, along: number];

export type Join = (at: Triple, faces: Triple, radius: number, bark: BarkPlace) => JoinedSkin;

/** One length of a run. */
interface Length {
  from: Triple;
  to: Triple;
  fromRadius: number;
  toRadius: number;
  isItsRunsFirst: boolean;
  bark: { across: Triple; takenFrom: number; takenTo: number; round: number };
}

/** How far a point is from a run's skin, how thick the run is there, and the way that skin faces. */
interface Near {
  away: number;
  radius: number;
  faces: Triple;
  bark: BarkPlace;
}

const dot = (a: Triple, b: Triple) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

function nearestOf(lengths: readonly Length[], at: Triple): Near {
  let nearest: Near = { away: Infinity, radius: 1, faces: [0, 1, 0], bark: [0, 0] };
  for (const { from, to, fromRadius, toRadius, isItsRunsFirst, bark } of lengths) {
    const along: Triple = [to[0] - from[0], to[1] - from[1], to[2] - from[2]];
    const out: Triple = [at[0] - from[0], at[1] - from[1], at[2] - from[2]];
    const long = lengthOfSides(...along) || 1;
    const gone = dot(along, out) / (long * long);
    const held = Math.min(1, Math.max(0, gone));
    // (before its run's beginning, which is inside the wood it leaves, it fades out and does not
    // round over: its end's cap would turn the trunk's skin to the ground)
    const isBefore = isItsRunsFirst && gone < 0;
    const place = isBefore ? gone : held;
    const x = out[0] - along[0] * place;
    const y = out[1] - along[1] * place;
    const z = out[2] - along[2] * place;
    const off = lengthOfSides(x, y, z) || 1;
    const radius = fromRadius + (toRadius - fromRadius) * held;
    const away = off - radius + (isBefore ? -gone * long : 0);
    if (away >= nearest.away && !isBefore) continue;
    const faces: Triple = [x / off, y / off, z / off];
    // (round it as plant-shape.ts lays a ring's corners: from `across`, towards across x along)
    const [ax, ay, az] = bark.across;
    const aside =
      (faces[0] * (ay * along[2] - az * along[1]) +
        faces[1] * (az * along[0] - ax * along[2]) +
        faces[2] * (ax * along[1] - ay * along[0])) /
      long;
    const round = (Math.atan2(aside, dot(faces, bark.across)) / FULL_TURN) * bark.round;
    const taken = bark.takenFrom + (bark.takenTo - bark.takenFrom) * place;
    nearest = { away, radius, faces, bark: [round, taken] };
    // (its next length's end would seem nearer, and stands still along the bark)
    if (isBefore) break;
  }
  return nearest;
}

/** The skin of a run where the others near it are `near`, each the lengths of one run. */
function joinWith(near: readonly (readonly Length[])[]): Join {
  return (at, faces, radius, [round, along]) => {
    let [x, y, z] = faces;
    let itsRound = round;
    let itsAlong = along;
    let shares = 1;
    let fills = 0;
    let groove = 0;
    for (const lengths of near) {
      const other = nearestOf(lengths, at);
      const thinner = Math.min(radius, other.radius);
      const off = Math.abs(other.away);
      const turns = 1 - smoothstep(0, TURNS_FROM * thinner, off);
      x += other.faces[0] * turns;
      y += other.faces[1] * turns;
      z += other.faces[2] * turns;
      const alike = dot(faces, other.faces);
      const { from, wholly } = BARK_RUNS_ACROSS;
      const crosses = turns * smoothstep(from, wholly, alike);
      // (the bark's picture is the same a whole turn of it on: the nearest of the other's places)
      const turnsOff = Math.round(round - other.bark[0]);
      itsRound += (other.bark[0] + turnsOff) * crosses;
      itsAlong += other.bark[1] * crosses;
      shares += crosses;
      const close = Math.max(0, 1 - off / (FILLS_FROM * thinner)) ** 2;
      // (two skins that face one way have no groove between them)
      const deep = close * Math.min(1, 1 - alike);
      fills = Math.max(fills, (deep * FILLS_FROM * thinner) / 4);
      groove = Math.max(groove, deep);
    }
    const bark: BarkPlace = [itsRound / shares, itsAlong / shares];
    const lit = 1 - A_GROOVE_IS_DARK * groove;
    const size = lengthOfSides(x, y, z);
    // (between two limbs that face each other there is no way out to fill)
    if (size < 1e-3) return { at, faces, lit, bark };
    const out = (fills * Math.min(1, size)) / size;
    return {
      at: [at[0] + x * out, at[1] + y * out, at[2] + z * out],
      faces: [x / size, y / size, z / size],
      lit,
      bark,
    };
  };
}

const middleOf = (a: Triple, b: Triple): Triple => [
  (a[0] + b[0]) / 2,
  (a[1] + b[1]) / 2,
  (a[2] + b[2]) / 2,
];

/** The joins of a tree's runs: each run is told of before any length of one is joined. */
export function createWoodJoins() {
  const runs: Run[] = [];
  const areJoined = (one: Run, other: Run) =>
    one !== other &&
    (one.leaves === other ||
      other.leaves === one ||
      (one.leaves !== undefined && one.leaves === other.leaves));
  return {
    add(run: Run): Run {
      runs.push(run);
      return run;
    },
    /** What joins a length of a run to its neighbours, or nothing where none is near it. */
    of(run: Run, from: Triple, to: Triple, thick: number): Join | undefined {
      const middle = middleOf(from, to);
      const half = lengthOfSides(to[0] - from[0], to[1] - from[1], to[2] - from[2]) / 2;
      const near = runs
        .filter((other) => areJoined(run, other))
        .map(({ points, radii, bark }) => {
          const lengths: Length[] = [];
          for (let at = 0; at + 1 < points.length; at++) {
            const [a, b] = [points[at], points[at + 1]];
            const its = middleOf(a, b);
            const apart = lengthOfSides(its[0] - middle[0], its[1] - middle[1], its[2] - middle[2]);
            const itsHalf = lengthOfSides(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / 2;
            const reach = Math.max(radii[at], radii[at + 1]) + thick * (1 + TURNS_FROM);
            if (apart > half + itsHalf + reach) continue;
            lengths.push({
              from: a,
              to: b,
              fromRadius: radii[at],
              toRadius: radii[at + 1],
              isItsRunsFirst: at === 0,
              bark: {
                across: bark.across[at],
                takenFrom: bark.taken[at],
                takenTo: bark.taken[at + 1],
                round: bark.round,
              },
            });
          }
          return lengths;
        })
        .filter((lengths) => lengths.length > 0);
      return near.length === 0 ? undefined : joinWith(near);
    },
  };
}

export type WoodJoins = ReturnType<typeof createWoodJoins>;
export type JoinedRun = Run;
