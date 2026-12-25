import { FULL_TURN, lengthOfSides } from '../../core/maths';
import type { Random } from '../../core/random';
import type { Landmarks, Point } from '../landmarks';
import type { CoralPlacer } from './coral-placer';
import { reefConfig } from './reef-config';

// The coral heads, mounds of old reef rock ("bommies"): their form, and where they stand. They
// stand in patches on the sandy floor, most of them off home, a few in each of the gardens' deep
// basins. Where the water is shallow enough they grow up to just under the surface, as wide flat
// platforms; in deeper water they are lower mounds.

export interface CoralHead {
  x: number;
  z: number;
  /** The height of the sea floor under it. */
  floor: number;
  radius: number;
  /** How high it stands above the floor. */
  height: number;
}

const {
  offHome,
  inBasins,
  floors,
  radius: radii,
  underSurface,
  tallest,
  lowest,
  crowding,
} = reefConfig.heads;

/** A head's rock is sunk this share of its height into the floor, so that it grows out of it. */
const SUNK_SHARE = 0.12;
/** The rock stands this many times the head's height above its sunken foot: the part sunk, too. */
export const HEAD_ROCK_HEIGHT = 1.12;

/** The height of a head's foot, sunk a little into the sea floor. */
export function bottomOfHead(head: CoralHead): number {
  return head.floor - SUNK_SHARE * head.height;
}

/** How high a head is so many radii out from its middle, as a share of its height there: nearly flat, falling at the rim. */
export function headProfile(radiiOut: number): number {
  return Math.pow(Math.max(0, 1 - Math.pow(radiiOut, 3.5)), 0.5);
}

/** The pattern of the patches they stand in, from -1 to 1. */
function patches(x: number, z: number): number {
  return (
    Math.sin(x * 0.11 + 1.7 * Math.sin(z * 0.07)) *
    Math.sin(z * 0.13 + 1.2 * Math.sin(x * 0.09) + 1)
  );
}
/** They stand where the pattern is above this, and up to so much more by chance, so that the patches have ragged edges. */
const PATCHES_FROM = { offHome: 0.1, inBasins: -0.15, more: 0.3 };

/** Heads keep this far clear of rocks, and of the water along the pier. */
const CLEAR_OF_ROCKS = 1.5;
const PIER_CLEARANCE = { toEachSide: 8, alongBeyondLength: 10 };
/** A place counts as a basin's floor from this much of it. */
const WELL_INSIDE = 0.8;

function isInAPatch(random: Random, x: number, z: number, from: number): boolean {
  return patches(x, z) >= from + random() * PATCHES_FROM.more;
}

const isAtTheirDepth = (floor: number) => floor <= floors.shallowest && floor >= floors.deepest;

function isAlongThePier(pier: Landmarks['pier'], x: number, z: number): boolean {
  return (
    Math.abs(x - pier.x) < PIER_CLEARANCE.toEachSide &&
    Math.abs(z - pier.z0) < pier.length + PIER_CLEARANCE.alongBeyondLength
  );
}

/** Whether a place lies in the square about home where the heads off home are looked for. */
const isOffHome = (home: Point, x: number, z: number) =>
  Math.abs(x - home.x) < offHome.within && Math.abs(z - home.z) < offHome.within;

interface HeadSearch {
  /** So many places are looked at, and so many heads kept at the most. */
  tries: number;
  most: number;
  /** The square looked over: its middle, and how far it reaches from there each way. */
  middle: Point;
  reach: number;
  /** Whether a head may stand at a place. */
  mayStand: (x: number, z: number) => boolean;
}

/** Puts heads on the floor wherever they may stand and there is room and water enough for one. */
function putHeads(placer: CoralPlacer, search: HeadSearch): CoralHead[] {
  const { random, groundHeight } = placer;
  const { tries, most, middle, reach, mayStand } = search;
  const heads: CoralHead[] = [];
  for (let tried = 0; tried < tries && heads.length < most; tried++) {
    const x = middle.x + (random() * 2 - 1) * reach;
    const z = middle.z + (random() * 2 - 1) * reach;
    if (!mayStand(x, z)) continue;

    const floor = groundHeight(x, z);
    const radius = radii.least + random() * random() * radii.more;
    const height = Math.min(
      -floor - underSurface.least - underSurface.more * random(),
      tallest.least + radius * tallest.byRadius,
    );
    if (height <= lowest) continue;
    const crowds = (other: CoralHead) =>
      lengthOfSides(x - other.x, z - other.z) < (radius + other.radius) * crowding;
    if (heads.some(crowds)) continue;

    const head: CoralHead = { x, z, floor, radius, height };
    heads.push(head);
    placer.putHead(head, random() * FULL_TURN);
  }
  return heads;
}

/** The heads off home: in patches, clear of the pier. */
export function putHeadsOffHome(placer: CoralPlacer, { home, pier }: Landmarks): CoralHead[] {
  const { random, groundHeight, isInRock } = placer;
  return putHeads(placer, {
    ...offHome,
    middle: home,
    reach: offHome.within,
    mayStand: (x, z) =>
      isAtTheirDepth(groundHeight(x, z)) &&
      isInAPatch(random, x, z, PATCHES_FROM.offHome) &&
      !isInRock(x, z, CLEAR_OF_ROCKS) &&
      !isAlongThePier(pier, x, z),
  });
}

/** And those on the floors of the gardens' deep basins, in clusters: something to dive to in each. */
export function putHeadsInBasins(
  placer: CoralPlacer,
  gardenBasin: (x: number, z: number) => number,
  home: Point,
): CoralHead[] {
  const { random, groundHeight, isInRock } = placer;
  return putHeads(placer, {
    ...inBasins,
    middle: { x: 0, z: 0 },
    reach: reefConfig.reach,
    mayStand: (x, z) =>
      !isOffHome(home, x, z) &&
      gardenBasin(x, z) >= WELL_INSIDE &&
      isInAPatch(random, x, z, PATCHES_FROM.inBasins) &&
      isAtTheirDepth(groundHeight(x, z)) &&
      !isInRock(x, z, CLEAR_OF_ROCKS),
  });
}
