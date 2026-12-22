import { DataTexture, LinearFilter, RGBAFormat } from 'three';
import { smoothstep } from '../core/maths';
import { worldConfig } from './world-config';

// A map of what stands over the ground, for the ground's colouring: under a palm's crown lie its
// dead fronds and husks, under a tree its leaves, and creepers run out over the sand from the foot
// of a shrub. Without it the litter lay where a pattern of noise put it, which was nowhere in
// particular. It is drawn once, from where the palms and the plants were put.

const { span, size } = worldConfig.treeCoverMap;

/** What kind of plant a crown is: each drops its litter differently. */
export type CrownKind = 'palm' | 'tree' | 'shrub';

/** The crown of one plant, seen from above. */
export interface Crown {
  x: number;
  z: number;
  /** How far it reaches from its middle, in metres. */
  reach: number;
  kind: CrownKind;
  /** Where its trunk enters the ground, if it has one, and how thick it is there (m). */
  foot?: { x: number; z: number; radius: number };
}

/**
 * How a trunk marks the ground at its foot: the ground is in the trunk's own shade there
 * whatever the sky (`shade`, as a share of a shrub's low roof's, from so far out from the bark
 * to so far), and what the tree drops lies thickest against it (`litter`, likewise). A trunk met
 * litter that ran flat and unchanged to its bark: "the ground at base of tree... should more
 * visually match the fact there is a tree sprouting from it" (Ryan, 7 December 2026).
 */
// (four fifths as dark at the bark as under a shrub, out to a step: at three fifths, a fresh
// judge shown the feet with it and without "could not see any difference in the ground round
// the feet"; as dark as a shrub's and wider, the grove's great trunks stood in black pits)
const AT_A_TRUNKS_FOOT = {
  shade: 0.8,
  shadeBetween: [0.15, 1.05],
  litter: 1,
  litterBetween: [0.4, 1.7],
} as const;

/**
 * How each kind marks the ground, by how many of its reaches out a spot lies. Litter is all there
 * within the first and gone by the second; plants at its foot likewise.
 */
const marks: Record<
  CrownKind,
  {
    litter: readonly [number, number];
    plantsAtFoot: readonly [number, number] | null;
    litterMost: number;
    /** Whether its leaves are a low roof right over the ground, which is dark under it whatever the sky. */
    isALowRoof: boolean;
  }
> = {
  // A palm drops whole fronds and nuts, which lie out to where its crown reaches.
  palm: { litter: [0.35, 1.25], plantsAtFoot: null, litterMost: 1, isALowRoof: false },
  tree: { litter: [0.6, 1.2], plantsAtFoot: null, litterMost: 0.9, isALowRoof: false },
  // A shrub's dead leaves lie under it and a little way out; creepers and seedlings gather round
  // its foot.
  shrub: { litter: [0.6, 1.35], plantsAtFoot: [1.0, 2.4], litterMost: 0.7, isALowRoof: true },
};
/** The ground is darkest under a low roof within the first of these reaches out, and as open ground by the second. */
const UNDER_A_LOW_ROOF: readonly [number, number] = [0.45, 1.15];

/** Dots are drawn for a crown this many reaches out, beyond the reach of any mark. */
const DRAWN_WITHIN = 2.5;
/** Blue, how deep the shade is, is full where this many crowns stand over a spot. */
const CROWNS_FOR_DEEP_SHADE = 3;

/** Where a distance from the atoll's centre falls on the map, in dots from its edge. */
function dotsAcross(fromCentre: number): number {
  return (fromCentre / span) * size + size / 2;
}

function drawCrown(pixels: Uint8Array, crown: Crown): void {
  const mark = marks[crown.kind];
  const middleColumn = dotsAcross(crown.x);
  const middleRow = dotsAcross(crown.z);
  const reach = ((crown.reach * DRAWN_WITHIN) / span) * size;
  const firstRow = Math.max(0, Math.floor(middleRow - reach));
  const lastRow = Math.min(size - 1, Math.ceil(middleRow + reach));
  const firstColumn = Math.max(0, Math.floor(middleColumn - reach));
  const lastColumn = Math.min(size - 1, Math.ceil(middleColumn + reach));

  for (let row = firstRow; row <= lastRow; row++) {
    for (let column = firstColumn; column <= lastColumn; column++) {
      const metresAcross = ((column + 0.5 - middleColumn) / size) * span;
      const metresDown = ((row + 0.5 - middleRow) / size) * span;
      const reachesOut = Math.hypot(metresAcross, metresDown) / crown.reach;
      const red = (row * size + column) * 4;
      const litter = mark.litterMost * (1 - smoothstep(mark.litter[0], mark.litter[1], reachesOut));
      pixels[red] = Math.max(pixels[red], Math.round(255 * litter));
      if (mark.plantsAtFoot !== null) {
        const atFoot = 1 - smoothstep(mark.plantsAtFoot[0], mark.plantsAtFoot[1], reachesOut);
        pixels[red + 1] = Math.max(pixels[red + 1], Math.round(255 * atFoot));
      }
      if (mark.isALowRoof) {
        const under = 1 - smoothstep(UNDER_A_LOW_ROOF[0], UNDER_A_LOW_ROOF[1], reachesOut);
        pixels[red + 3] = Math.max(pixels[red + 3], Math.round(255 * under));
      }
      const shade = 1 - smoothstep(0.7, 1.1, reachesOut);
      pixels[red + 2] = Math.min(
        255,
        pixels[red + 2] + Math.round((255 * shade) / CROWNS_FOR_DEEP_SHADE),
      );
    }
  }
}

/** A length of wood lying on the ground, from end to end, and half its thickness (m). */
export interface LyingThing {
  from: readonly [x: number, z: number];
  to: readonly [x: number, z: number];
  halfThick: number;
}

/**
 * How lying wood marks the ground: the sand is in the wood's own shade beside and under it, so
 * dark at the wood (as a share of a shrub's low roof's) and gone so far out from it (m). Every
 * judge of the driftwood said the same of it, in five rounds: it "lies on the ground instead of
 * in it... little or no dark line where wood meets sand" (8 December 2026).
 */
// (wide for a thing a hand thick: the map's dots are two fifths of a metre, and a shade gone
// in that distance was not to be seen at all. Gone by four fifths of a metre it was taken in
// five blind pairs of five, and was still "soft, wide and on both sides of the wood, where the
// photographs have it crisp, narrow and on one side... a painted grey pool on open sand":
// so darker at the wood and gone sooner, which is as narrow as the map can draw.)
const BESIDE_LYING_WOOD = { shade: 1, goneBy: 0.55 } as const;

function drawLyingThing(pixels: Uint8Array, { from, to, halfThick }: LyingThing): void {
  const { shade, goneBy } = BESIDE_LYING_WOOD;
  const reach = halfThick + goneBy;
  const firstColumn = Math.max(0, Math.floor(dotsAcross(Math.min(from[0], to[0]) - reach)));
  const lastColumn = Math.min(size - 1, Math.ceil(dotsAcross(Math.max(from[0], to[0]) + reach)));
  const firstRow = Math.max(0, Math.floor(dotsAcross(Math.min(from[1], to[1]) - reach)));
  const lastRow = Math.min(size - 1, Math.ceil(dotsAcross(Math.max(from[1], to[1]) + reach)));
  const alongX = to[0] - from[0];
  const alongZ = to[1] - from[1];
  const lengthSquared = alongX * alongX + alongZ * alongZ || 1;
  for (let row = firstRow; row <= lastRow; row++) {
    for (let column = firstColumn; column <= lastColumn; column++) {
      const x = ((column + 0.5) / size - 0.5) * span;
      const z = ((row + 0.5) / size - 0.5) * span;
      // (how far the dot is from the nearest point of the wood's length)
      const along = Math.min(
        1,
        Math.max(0, ((x - from[0]) * alongX + (z - from[1]) * alongZ) / lengthSquared),
      );
      const fromWood = Math.hypot(x - from[0] - alongX * along, z - from[1] - alongZ * along);
      const shaded = shade * (1 - smoothstep(halfThick, reach, fromWood));
      const alpha = (row * size + column) * 4 + 3;
      pixels[alpha] = Math.max(pixels[alpha], Math.round(255 * shaded));
    }
  }
}

/** Where a tussock of grass stands, and how far its blades reach from its middle (m). */
export interface TussockStands {
  x: number;
  z: number;
  reach: number;
}

/**
 * How a tussock marks the ground: in its own shade under its heart, so dark (as a share of a
 * shrub's low roof's), and as open sand by so many of its reaches out. The grass casts no
 * shadow, and stood on the sand as if laid there.
 */
const UNDER_A_TUSSOCK = { shade: 0.62, goneBy: 0.95 } as const;

function drawTussock(pixels: Uint8Array, { x, z, reach }: TussockStands): void {
  const middleColumn = dotsAcross(x);
  const middleRow = dotsAcross(z);
  const goneBy = reach * UNDER_A_TUSSOCK.goneBy;
  const dots = Math.ceil((goneBy / span) * size) + 1;
  for (let row = Math.floor(middleRow) - dots; row <= middleRow + dots; row++) {
    for (let column = Math.floor(middleColumn) - dots; column <= middleColumn + dots; column++) {
      if (row < 0 || row >= size || column < 0 || column >= size) continue;
      const out = (Math.hypot(column + 0.5 - middleColumn, row + 0.5 - middleRow) / size) * span;
      const shaded = UNDER_A_TUSSOCK.shade * (1 - smoothstep(0, goneBy, out));
      const alpha = (row * size + column) * 4 + 3;
      pixels[alpha] = Math.max(pixels[alpha], Math.round(255 * shaded));
    }
  }
}

function drawFoot(pixels: Uint8Array, { x, z, radius }: NonNullable<Crown['foot']>): void {
  const { shade, shadeBetween, litter, litterBetween } = AT_A_TRUNKS_FOOT;
  const middleColumn = dotsAcross(x);
  const middleRow = dotsAcross(z);
  const reach = ((radius + Math.max(shadeBetween[1], litterBetween[1])) / span) * size + 1;
  const firstRow = Math.max(0, Math.floor(middleRow - reach));
  const lastRow = Math.min(size - 1, Math.ceil(middleRow + reach));
  const firstColumn = Math.max(0, Math.floor(middleColumn - reach));
  const lastColumn = Math.min(size - 1, Math.ceil(middleColumn + reach));
  for (let row = firstRow; row <= lastRow; row++) {
    for (let column = firstColumn; column <= lastColumn; column++) {
      const metresAcross = ((column + 0.5 - middleColumn) / size) * span;
      const metresDown = ((row + 0.5 - middleRow) / size) * span;
      const fromBark = Math.hypot(metresAcross, metresDown) - radius;
      const red = (row * size + column) * 4;
      const lies = litter * (1 - smoothstep(litterBetween[0], litterBetween[1], fromBark));
      pixels[red] = Math.max(pixels[red], Math.round(255 * lies));
      const shaded = shade * (1 - smoothstep(shadeBetween[0], shadeBetween[1], fromBark));
      pixels[red + 3] = Math.max(pixels[red + 3], Math.round(255 * shaded));
    }
  }
}

/** The side of a square of the grid `crownsOver` keeps, in metres. */
const GRID_SQUARE = 1;

/**
 * Whether a point lies under any of the crowns, for the program (what falls from a palm lies
 * under it): a grid over the same square as the map, quick to ask of many thousands of points.
 */
export function crownsOver(crowns: readonly Crown[]): (x: number, z: number) => boolean {
  const squares = Math.ceil(span / GRID_SQUARE);
  const isUnder = new Uint8Array(squares * squares);
  const squareOf = (fromCentre: number) => Math.floor((fromCentre + span / 2) / GRID_SQUARE);
  for (const crown of crowns) {
    const firstRow = Math.max(0, squareOf(crown.z - crown.reach));
    const lastRow = Math.min(squares - 1, squareOf(crown.z + crown.reach));
    const firstColumn = Math.max(0, squareOf(crown.x - crown.reach));
    const lastColumn = Math.min(squares - 1, squareOf(crown.x + crown.reach));
    for (let row = firstRow; row <= lastRow; row++) {
      for (let column = firstColumn; column <= lastColumn; column++) {
        const x = (column + 0.5) * GRID_SQUARE - span / 2;
        const z = (row + 0.5) * GRID_SQUARE - span / 2;
        if (Math.hypot(x - crown.x, z - crown.z) <= crown.reach)
          isUnder[row * squares + column] = 1;
      }
    }
  }
  return (x, z) => {
    const row = squareOf(z);
    const column = squareOf(x);
    if (row < 0 || row >= squares || column < 0 || column >= squares) return false;
    return isUnder[row * squares + column] === 1;
  };
}

/**
 * The map, `span` metres square about the atoll's centre. Red: how much litter lies here, under
 * a crown. Green: how near the foot of a shrub this is, where creepers gather. Blue: how deep the
 * shade is, by how many crowns stand over the spot. Alpha: how far under a shrub's low roof it
 * is, or in the shade at a trunk's foot, beside lying wood or under a tussock. Smoothly filtered and without
 * mipmaps, so
 * that it may be read inside a branch (docs/DEVICE_NOTES.md).
 */
export function createTreeCoverMap(
  crowns: readonly Crown[],
  lyingWood: readonly LyingThing[] = [],
  tussocks: readonly TussockStands[] = [],
): DataTexture {
  const pixels = new Uint8Array(size * size * 4);
  for (const crown of crowns) {
    drawCrown(pixels, crown);
    if (crown.foot !== undefined) drawFoot(pixels, crown.foot);
  }
  for (const wood of lyingWood) drawLyingThing(pixels, wood);
  for (const tussock of tussocks) drawTussock(pixels, tussock);
  const map = new DataTexture(pixels, size, size, RGBAFormat);
  map.magFilter = LinearFilter;
  map.minFilter = LinearFilter;
  map.needsUpdate = true;
  return map;
}
