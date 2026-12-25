import { DataTexture, LinearFilter, RGBAFormat } from 'three';
import { lengthOfSides, smoothstep } from '../core/maths';
import { worldConfig } from './world-config';

// A map of what stands over the ground, for the ground's colouring: under a palm's crown lie its
// dead fronds and husks, under a tree its leaves, and creepers run out over the sand from the foot
// of a shrub. (Without it the litter lay where a pattern of noise put it, which was nowhere in
// particular.) It is drawn once, from where the palms, the plants and the rocks were put.

const { span, size } = worldConfig.treeCoverMap;

/** A place on the ground: x and z. */
type Place = readonly [x: number, z: number];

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

/** A thing lying on the ground, from end to end, and half its thickness (m): the rocks are told so. */
export interface LyingThing {
  from: Place;
  to: Place;
  halfThick: number;
}

/** Where a tussock of grass stands, and how far its blades reach from its middle (m). */
export interface TussockStands {
  x: number;
  z: number;
  reach: number;
}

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
/** Dots are drawn for a crown this many reaches out, beyond the reach of any mark. */
const CROWN_DRAWN_WITHIN = 2.5;
/** The shade of one crown is whole within the first of these reaches out and gone by the second. */
const CROWNS_SHADE: readonly [number, number] = [0.7, 1.1];
/** How deep the shade is (blue) is full where this many crowns stand over a spot. */
const CROWNS_FOR_DEEP_SHADE = 3;
/** The ground is darkest under a low roof within the first of these reaches out, and as open ground by the second. */
const UNDER_A_LOW_ROOF: readonly [number, number] = [0.45, 1.15];
/**
 * A bush of this reach (m) and more is a roof the sky does not come through; a smaller one shades
 * the ground by its share of it. (With the hedge's dark, each seedling on the open beach stood in
 * a soft black spot, as if sprayed there.)
 */
const A_WHOLE_ROOF_REACHES = 1.4;

/**
 * What a tree drops lies thickest against its trunk: all there so far out from the bark, and gone
 * by so far (m). (A trunk whose litter ran flat and unchanged to its bark did not sprout from the
 * ground. The dark at its foot is touch-shades/', to the shape of the trunk itself: this map's
 * dots are two fifths of a metre.)
 */
const LITTER_AT_A_TRUNKS_FOOT: readonly [number, number] = [0.4, 1.7];

/**
 * A rock's own shade beside and under it, so dark at the rock (as a share of a shrub's low roof's)
 * and gone so far out from it (m). That is as narrow as the map can draw: soft and wide, and right
 * only for what is large. Whatever is smaller has its shade from touch-shades/.
 */
const BESIDE_A_ROCK = { shade: 1, goneBy: 0.55 } as const;

/**
 * A tussock's own shade under its heart, so dark (as a share of a shrub's low roof's) and gone by
 * so many of its reaches out. (The grass casts no shadow, and stood on the sand as if laid there.)
 */
const UNDER_A_TUSSOCK = { shade: 0.62, goneBy: 0.95 } as const;

/** Where the map keeps each thing it says of a spot: a dot's red, green, blue and alpha. */
const LITTER = 0;
const NEAR_A_SHRUBS_FOOT = 1;
const DEEP_SHADE = 2;
const UNDER_A_ROOF = 3;

/**
 * The map, `span` metres square about the atoll's centre. Red: how much litter lies here, under
 * a crown. Green: how near the foot of a shrub this is, where creepers gather. Blue: how deep the
 * shade is, by how many crowns stand over the spot. Alpha: how far under a shrub's low roof it
 * is, or in the shade round a rock or under a tussock. Smoothly filtered and without mipmaps, so
 * that it may be read inside a branch (docs/DEVICE_NOTES.md).
 */
export function createTreeCoverMap(
  crowns: readonly Crown[],
  rocks: readonly LyingThing[],
  tussocks: readonly TussockStands[],
): DataTexture {
  const pixels = new Uint8Array(size * size * 4);
  for (const crown of crowns) {
    drawCrown(pixels, crown);
    if (crown.foot !== undefined) drawTrunksFoot(pixels, crown.foot);
  }
  for (const rock of rocks) drawRock(pixels, rock);
  for (const tussock of tussocks) drawTussock(pixels, tussock);
  const map = new DataTexture(pixels, size, size, RGBAFormat);
  map.magFilter = LinearFilter;
  map.minFilter = LinearFilter;
  map.needsUpdate = true;
  return map;
}

function drawCrown(pixels: Uint8Array, crown: Crown): void {
  const { litter, litterMost, plantsAtFoot, isALowRoof } = marks[crown.kind];
  const roof = Math.min(1, crown.reach / A_WHOLE_ROOF_REACHES);
  const middle: Place = [crown.x, crown.z];
  forDotsNear(middle, middle, crown.reach * CROWN_DRAWN_WITHIN, (dot, x, z) => {
    const reachesOut = lengthOfSides(x - crown.x, z - crown.z) / crown.reach;
    raiseTo(pixels, dot + LITTER, litterMost * fallingFrom(litter, reachesOut));
    if (plantsAtFoot !== null) {
      raiseTo(pixels, dot + NEAR_A_SHRUBS_FOOT, fallingFrom(plantsAtFoot, reachesOut));
    }
    if (isALowRoof) {
      raiseTo(pixels, dot + UNDER_A_ROOF, roof * fallingFrom(UNDER_A_LOW_ROOF, reachesOut));
    }
    const shade = fallingFrom(CROWNS_SHADE, reachesOut);
    pixels[dot + DEEP_SHADE] = Math.min(
      255,
      pixels[dot + DEEP_SHADE] + Math.round((255 * shade) / CROWNS_FOR_DEEP_SHADE),
    );
  });
}

function drawTrunksFoot(pixels: Uint8Array, foot: NonNullable<Crown['foot']>): void {
  const middle: Place = [foot.x, foot.z];
  forDotsNear(middle, middle, foot.radius + LITTER_AT_A_TRUNKS_FOOT[1], (dot, x, z) => {
    const fromBark = lengthOfSides(x - foot.x, z - foot.z) - foot.radius;
    raiseTo(pixels, dot + LITTER, fallingFrom(LITTER_AT_A_TRUNKS_FOOT, fromBark));
  });
}

function drawRock(pixels: Uint8Array, { from, to, halfThick }: LyingThing): void {
  const { shade, goneBy } = BESIDE_A_ROCK;
  const reach = halfThick + goneBy;
  const shaded = [halfThick, reach] as const;
  const alongX = to[0] - from[0];
  const alongZ = to[1] - from[1];
  const lengthSquared = alongX * alongX + alongZ * alongZ || 1;
  forDotsNear(from, to, reach, (dot, x, z) => {
    // (how far the dot is from the nearest point of the rock's length)
    const along = Math.min(
      1,
      Math.max(0, ((x - from[0]) * alongX + (z - from[1]) * alongZ) / lengthSquared),
    );
    const out = lengthOfSides(x - from[0] - alongX * along, z - from[1] - alongZ * along);
    raiseTo(pixels, dot + UNDER_A_ROOF, shade * fallingFrom(shaded, out));
  });
}

function drawTussock(pixels: Uint8Array, tussock: TussockStands): void {
  const middle: Place = [tussock.x, tussock.z];
  const reach = tussock.reach * UNDER_A_TUSSOCK.goneBy;
  const shaded = [0, reach] as const;
  forDotsNear(middle, middle, reach, (dot, x, z) => {
    const out = lengthOfSides(x - tussock.x, z - tussock.z);
    raiseTo(pixels, dot + UNDER_A_ROOF, UNDER_A_TUSSOCK.shade * fallingFrom(shaded, out));
  });
}

/**
 * Calls `mark` for every dot of the map in the rectangle between two places and so many metres round
 * it, with where the dot's four bytes begin and where on the ground its middle lies.
 */
function forDotsNear(
  from: Place,
  to: Place,
  reach: number,
  mark: (dot: number, x: number, z: number) => void,
): void {
  const dotsAcross = (fromCentre: number) => (fromCentre / span + 0.5) * size;
  const firstColumn = Math.max(0, Math.floor(dotsAcross(Math.min(from[0], to[0]) - reach)));
  const lastColumn = Math.min(size - 1, Math.ceil(dotsAcross(Math.max(from[0], to[0]) + reach)));
  const firstRow = Math.max(0, Math.floor(dotsAcross(Math.min(from[1], to[1]) - reach)));
  const lastRow = Math.min(size - 1, Math.ceil(dotsAcross(Math.max(from[1], to[1]) + reach)));
  for (let row = firstRow; row <= lastRow; row++) {
    const z = ((row + 0.5) / size - 0.5) * span;
    for (let column = firstColumn; column <= lastColumn; column++) {
      mark((row * size + column) * 4, ((column + 0.5) / size - 0.5) * span, z);
    }
  }
}

/** 1 up to the first of two distances, 0 from the second. */
function fallingFrom(between: readonly [number, number], distance: number): number {
  return 1 - smoothstep(between[0], between[1], distance);
}

/** Marks are laid over one another: a spot keeps the strongest. */
function raiseTo(pixels: Uint8Array, byte: number, share: number): void {
  pixels[byte] = Math.max(pixels[byte], Math.round(255 * share));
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
        if (lengthOfSides(x - crown.x, z - crown.z) <= crown.reach)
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
