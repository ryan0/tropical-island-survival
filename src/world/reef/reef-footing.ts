import type { BufferGeometry } from 'three';
import { clamp, FULL_TURN, lengthOfSides, type Triple } from '../../core/maths';
import { reefConfig } from './reef-config';

// What a coral stands on, and how it stands there. Its foot is open underneath, so wherever part
// of the foot's edge has nothing under it the eye sees a hollow shell with a cut edge. So each
// coral is stood by its whole foot and not by its middle: it leans with what is under it, goes
// down into it until no part of its foot hangs, and where that is not enough stands further in.

/** What a coral can stand on: the height of the top of it over a place. */
export type StandingHeight = (x: number, z: number) => number;

/** A coral's foot, of one of size 1: the edge it is open at. */
export interface Foot {
  /** How far out the edge reaches. */
  reach: number;
  /** How high the edge lies, where it lies highest: below 0 it is in what the coral stands on. */
  height: number;
}

/** An open edge this much higher than a model's lowest is no part of its foot: a side branch's, in another. */
const FOOT_WITHIN = 0.03;

/** The foot that a coral has in any of its shapes, near and far: the widest, and the highest edge. */
export function footOfAll(models: readonly BufferGeometry[]): Foot {
  const feet = models.map(footOf);
  return {
    reach: Math.max(...feet.map(({ reach }) => reach)),
    height: Math.max(...feet.map(({ height }) => height)),
  };
}

/** Finds the foot of a coral's model: the lowest of the edges that only one triangle has. */
function footOf(model: BufferGeometry): Foot {
  const places = model.getAttribute('position').array;
  const corners = model.index?.array;
  if (corners === undefined) throw new Error('a coral whose triangles do not share corners');

  // (an edge is known by one number, made of its two corners': made of text, the names took most of the time)
  const cornersInAll = places.length / 3;
  const isOpen = new Map<number, boolean>();
  for (let i = 0; i < corners.length; i++) {
    const a = corners[i];
    const b = corners[i % 3 === 2 ? i - 2 : i + 1];
    const edge = Math.min(a, b) * cornersInAll + Math.max(a, b);
    isOpen.set(edge, !isOpen.has(edge));
  }
  const open = new Set<number>();
  for (const [edge, isAlone] of isOpen) {
    if (isAlone) open.add(Math.floor(edge / cornersInAll) * 3).add((edge % cornersInAll) * 3);
  }
  const lowest = Math.min(...Array.from(open, (corner) => places[corner + 1]));
  const foot: Foot = { reach: 0, height: -Infinity };
  for (const corner of open) {
    if (places[corner + 1] > lowest + FOOT_WITHIN) continue;
    foot.reach = Math.max(foot.reach, lengthOfSides(places[corner], places[corner + 2]));
    foot.height = Math.max(foot.height, places[corner + 1]);
  }
  return foot;
}

/** A coral as it is to be stood on something. */
export interface CoralToStand {
  x: number;
  z: number;
  size: number;
  squash: number;
  /** How high its foot is held above what it stands on: a table in tiers. */
  raised: number;
  /** The direction it leans in of its own, a little, besides leaning with what it stands on. */
  bearing: number;
  foot: Foot;
  /** How tall one of size 1 is, and how far its kind leans from upright, at most. */
  tall: number;
  leansTo: number;
  /** Its top may stand no higher than this (reefConfig.highestTop). */
  highestTop: number;
}

/** How a coral stands: its middle, its size, and how far and in which direction it leans. */
export interface Stance {
  x: number;
  y: number;
  z: number;
  size: number;
  tilt: number;
  bearing: number;
}

/** So many places round a foot's edge are looked at: at 12, a dip between two of them went unseen under the widest. */
const PLACES_ROUND = 18;
const ROUND_THE_EDGE = Array.from({ length: PLACES_ROUND }, (_, i) => {
  const angle = (i * FULL_TURN) / PLACES_ROUND;
  return { across: Math.cos(angle), along: Math.sin(angle) };
});
/** A coral's middle is this deep (m) in what it stands on, where that is level. */
const SET_IN = 0.05;
/** No two lean quite alike: each leans this far of its own. */
const OWN_LEAN = 0.08;
/** What drops away beside a foot counts as falling no more steeply than this: it leans over an edge, not down it. */
const STEEPEST_FELT = 1.5;
/** One whose foot hangs goes down by these shares of its height at a time, and no further than the last. */
const SINKS_BY = [0, 0.07, 0.14, 0.22, 0.3, 0.4] as const;
/** If it hangs still it stands further in, by this share of its foot's reach, and is so much smaller; so many times. */
const MOVES_IN = { times: 7, by: 0.4, smaller: 0.94 };

/** The slope of what lies round a place: how far it rises for each metre, and which way is uphill. */
interface Slope {
  steepness: number;
  uphillX: number;
  uphillZ: number;
}

/** The slope that a foot reaching so far feels round its edge. */
function slopeUnder(top: StandingHeight, x: number, z: number, reach: number): Slope {
  const under = top(x, z);
  let risingX = 0;
  let risingZ = 0;
  for (const { across, along } of ROUND_THE_EDGE) {
    const rise = top(x + across * reach, z + along * reach) - under;
    const felt = clamp(rise, -STEEPEST_FELT * reach, STEEPEST_FELT * reach) / reach;
    risingX += (felt * across * 2) / ROUND_THE_EDGE.length;
    risingZ += (felt * along * 2) / ROUND_THE_EDGE.length;
  }
  const steepness = lengthOfSides(risingX, risingZ);
  if (steepness === 0) return { steepness, uphillX: 0, uphillZ: 0 };
  return { steepness, uphillX: risingX / steepness, uphillZ: risingZ / steepness };
}

/** Which way is up for a coral on a slope: away from the slope, and a little its own way. */
function upOn({ steepness, uphillX, uphillZ }: Slope, { leansTo, bearing }: CoralToStand): Triple {
  const lean = Math.min(leansTo, Math.atan(steepness));
  const upX = Math.cos(bearing) * OWN_LEAN - uphillX * Math.sin(lean);
  const upY = Math.cos(lean);
  const upZ = Math.sin(bearing) * OWN_LEAN - uphillZ * Math.sin(lean);
  const length = lengthOfSides(upX, upY, upZ);
  return [upX / length, upY / length, upZ / length];
}

/** Whether what a coral stands on lies lower than its foot's edge somewhere: the edge is so high up it, and so far out. */
function hangs(
  top: StandingHeight,
  [x, y, z]: Triple,
  [upX, upY, upZ]: Triple,
  edge: number,
  reach: number,
): boolean {
  // Two ways across its foot, square to its way up and to each other.
  const acrossLength = lengthOfSides(upX, upY);
  const acrossX = upY / acrossLength;
  const acrossY = -upX / acrossLength;
  const alongX = -upZ * acrossY;
  const alongY = upZ * acrossX;
  const alongZ = upX * acrossY - upY * acrossX;
  return ROUND_THE_EDGE.some(({ across, along }) => {
    const edgeX = x + upX * edge + (acrossX * across + alongX * along) * reach;
    const edgeY = y + upY * edge + (acrossY * across + alongY * along) * reach;
    const edgeZ = z + upZ * edge + alongZ * along * reach;
    return edgeY > top(edgeX, edgeZ);
  });
}

/** Stands a coral on what is under it with no part of its foot hanging, or says that it cannot stand there. */
export function standCoral(coral: CoralToStand, top: StandingHeight): Stance | null {
  const { squash, raised, foot, tall, highestTop } = coral;
  let { x, z, size } = coral;
  for (let moves = 0; moves <= MOVES_IN.times; moves++) {
    const under = top(x, z);
    size = Math.min(size, (highestTop - under - raised) / (tall * squash));
    if (size < reefConfig.smallestSize) return null;

    const reach = foot.reach * size;
    const slope = slopeUnder(top, x, z, reach);
    const up = upOn(slope, coral);
    for (const share of SINKS_BY) {
      const down = share * tall * size * squash;
      const middle: Triple = [
        x - up[0] * down,
        under + raised - SET_IN - up[1] * down,
        z - up[2] * down,
      ];
      if (hangs(top, middle, up, foot.height * size * squash, reach)) continue;

      return {
        x: middle[0],
        y: middle[1],
        z: middle[2],
        size,
        tilt: Math.acos(up[1]),
        bearing: Math.atan2(up[2], up[0]),
      };
    }

    x += slope.uphillX * MOVES_IN.by * reach;
    z += slope.uphillZ * MOVES_IN.by * reach;
    size *= MOVES_IN.smaller;
  }
  return null;
}
