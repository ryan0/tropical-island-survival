import type { Box3, Vector3 } from 'three';
import { FULL_TURN, HALF_TURN, lengthOfSides, wrap } from '../core/maths';
import type { IslandShape } from '../world/island-shape';
import type { Point } from '../world/landmarks';
import { waterConfig } from './water-config';

// What of the sea lies behind the land itself, as low an eye as a wader's or a swimmer's sees it. The ring of land
// stands two to three metres over the sea, and from off the ocean's beach it hides the whole of the lagoon and the sea
// on the atoll's far side, with all that is under them; and yet every piece of both was drawn. (What the plants hide
// besides, the card alone can say, and only where the sea is drawn after them: sea-in-view.ts.)
//
// The land counts here as a few walls, one inside another, that go right round the atoll, each as high as the lowest ground
// along each stretch of it. Seen from the eye they are a skyline: how steeply up or down it looks over the land in each
// direction, and how far off that land is. What lies further off than that, and lower, is hidden.

/** A thing that may be hidden: points round its outline, on the still sea, and how high over it the thing ever stands (m). */
export interface Stretch {
  readonly outline: readonly Point[];
  readonly standsUpTo: number;
}

export interface BehindLand {
  /** Once a frame: where the eye stands, or that nothing counts as hidden from it. */
  lookFrom(eye: Vector3, isAnythingHidden: boolean): void;
  hides(stretch: Stretch): boolean;
}

/** All that lies in a box, as far up as `standsUpTo`. */
export function stretchOfBox({ min, max }: Box3, standsUpTo: number): Stretch {
  const [x, z] = [(min.x + max.x) / 2, (min.z + max.z) / 2];
  // (once round, by its corners and the middles of its sides)
  const outline = [
    { x: min.x, z: min.z },
    { x, z: min.z },
    { x: max.x, z: min.z },
    { x: max.x, z },
    { x: max.x, z: max.z },
    { x, z: max.z },
    { x: min.x, z: max.z },
    { x: min.x, z },
  ];
  return { outline, standsUpTo: Math.min(max.y, standsUpTo) };
}

interface Wall {
  /** Where its stretches begin and end, one after another round the atoll, and the first again. */
  readonly x: Float32Array;
  readonly z: Float32Array;
  /** How high each stretch stands over the still sea at the least (m). */
  readonly height: Float32Array;
  /** How long the longest of them is (m). */
  readonly longest: number;
}

const config = waterConfig.behindLand;
const NO_LAND = -Infinity;

/** The wall that stands this share of the way over the ring of land from the ocean's beach to the lagoon's. */
function wallOver(island: IslandShape, share: number): Wall {
  const { stretches, groundAskedEvery, groundMayLieLower } = config;
  const x = new Float32Array(stretches + 1);
  const z = new Float32Array(stretches + 1);
  const height = new Float32Array(stretches);
  let longest = 0;
  for (let i = 0; i <= stretches; i++) {
    const direction = ((i % stretches) / stretches) * FULL_TURN;
    const r = island.radius(direction) - share * island.landWidth(direction);
    x[i] = Math.cos(direction) * r;
    z[i] = Math.sin(direction) * r;
  }
  for (let i = 0; i < stretches; i++) {
    const [alongX, alongZ] = [x[i + 1] - x[i], z[i + 1] - z[i]];
    const long = lengthOfSides(alongX, alongZ);
    longest = Math.max(longest, long);
    const steps = Math.ceil(long / groundAskedEvery);
    let lowest = Infinity;
    for (let step = 0; step <= steps; step++) {
      const part = step / steps;
      lowest = Math.min(lowest, island.groundHeight(x[i] + alongX * part, z[i] + alongZ * part));
    }
    height[i] = lowest - groundMayLieLower;
  }
  return { x, z, height, longest };
}

export function createBehindLand(island: IslandShape): BehindLand {
  const walls = config.wallsStandAt.map((share) => wallOver(island, share));
  const { directions, stretches } = config;
  // The skyline: in each part of a turn round the eye, how the line of sight over the land rises (metres for each metre
  // along; below 0 it falls), and how far off the land is that it goes over (m).
  const rises = new Float32Array(directions);
  const landLiesAt = new Float32Array(directions);
  // The same of one side of one wall, while it is worked out.
  const sideRises = new Float32Array(directions);
  const sideLiesAt = new Float32Array(directions);
  // Where each of its corners is seen from the eye: which part of a turn it is in, and how far off (m).
  const cornersPart = new Float32Array(stretches + 1);
  const cornersDistance = new Float32Array(stretches + 1);
  // The nearest any of that land is, and the steepest it rises.
  let nearestLand = Infinity;
  let steepestRise = NO_LAND;
  let isAnyHidden = false;
  let eyeX = Infinity;
  let eyeY = 0;
  let eyeZ = 0;

  const partOfTurn = (x: number, z: number) =>
    ((Math.atan2(z - eyeZ, x - eyeX) + HALF_TURN) / FULL_TURN) * directions;

  /**
   * One wall has two sides to an eye outside it, the near and the far, and each hides by itself. Going round it, the near
   * goes by from one hand to the other and the far the opposite way (`turning`, 1 or -1). A part of a turn that a side
   * fills with a low stretch and a high one is as low as the lower, and one that it does not fill hides nothing.
   */
  function addSide({ height, longest }: Wall, turning: number): void {
    sideRises.fill(Infinity);
    sideLiesAt.fill(0);
    let wasThisSide = false;
    // (and the first once more, which has to know of the last)
    for (let each = 0; each <= stretches; each++) {
      const i = each % stretches;
      let begins = cornersPart[i];
      let ends = cornersPart[i + 1];
      // (a stretch that lies across where the turn begins and ends goes on into the next turn)
      if (ends - begins > directions / 2) begins += directions;
      else if (begins - ends > directions / 2) ends += directions;
      const isThisSide = (ends - begins) * turning > 0;
      if (isThisSide !== wasThisSide) sideRises[Math.floor(begins) % directions] = NO_LAND;
      wasThisSide = isThisSide;
      if (!isThisSide) continue;

      const nearest = Math.min(cornersDistance[i], cornersDistance[i + 1]);
      const furthest = Math.max(cornersDistance[i], cornersDistance[i + 1]);
      const top = height[i] - eyeY;
      // (between its ends it may pass nearer the eye than either)
      const rise = top / (top < 0 ? Math.max(nearest - longest / 2, 0.1) : furthest);
      const last = Math.floor(Math.max(begins, ends));
      for (let part = Math.floor(Math.min(begins, ends)); part <= last; part++) {
        const at = part % directions;
        sideRises[at] = Math.min(sideRises[at], rise);
        sideLiesAt[at] = Math.max(sideLiesAt[at], furthest);
      }
    }
    for (let at = 0; at < directions; at++) {
      if (sideRises[at] === Infinity || sideRises[at] <= rises[at]) continue;
      rises[at] = sideRises[at];
      landLiesAt[at] = sideLiesAt[at];
    }
  }

  return {
    lookFrom(eye, isAnythingHidden) {
      isAnyHidden = isAnythingHidden;
      if (!isAnyHidden || (eye.x === eyeX && eye.y === eyeY && eye.z === eyeZ)) return;

      eyeX = eye.x;
      eyeY = eye.y;
      eyeZ = eye.z;
      rises.fill(NO_LAND);
      for (const wall of walls) {
        const { x, z } = wall;
        for (let corner = 0; corner <= stretches; corner++) {
          cornersPart[corner] = partOfTurn(x[corner], z[corner]);
          cornersDistance[corner] = lengthOfSides(x[corner] - eyeX, z[corner] - eyeZ);
        }
        addSide(wall, 1);
        addSide(wall, -1);
      }
      nearestLand = Infinity;
      steepestRise = NO_LAND;
      for (let at = 0; at < directions; at++) {
        if (rises[at] === NO_LAND) continue;
        nearestLand = Math.min(nearestLand, landLiesAt[at]);
        steepestRise = Math.max(steepestRise, rises[at]);
      }
    },

    hides({ outline, standsUpTo }) {
      if (!isAnyHidden) return false;

      let nearest = Infinity;
      let furthest = 0;
      for (const { x, z } of outline) {
        const distance = lengthOfSides(x - eyeX, z - eyeZ);
        nearest = Math.min(nearest, distance);
        furthest = Math.max(furthest, distance);
      }
      const top = standsUpTo - eyeY;
      const risesTo = top / (top < 0 ? furthest : nearest);
      // (Most of what is in view is told by this alone.)
      if (nearest <= nearestLand || risesTo >= steepestRise) return false;

      let at = partOfTurn(outline[0].x, outline[0].z);
      let least = at;
      let most = at;
      for (const { x, z } of outline) {
        // (each from the one before it, by the shorter way round)
        const turnedBy = partOfTurn(x, z) - at;
        at += turnedBy - directions * Math.round(turnedBy / directions);
        least = Math.min(least, at);
        most = Math.max(most, at);
      }
      // (an eye in the midst of it sees some of it)
      if (most - least > directions / 2) return false;

      for (let part = Math.floor(least); part <= Math.floor(most); part++) {
        const here = wrap(part, directions);
        if (landLiesAt[here] >= nearest || rises[here] <= risesTo) return false;
      }
      return true;
    },
  };
}
