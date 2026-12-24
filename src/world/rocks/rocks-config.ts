// Sizes are metres. Colours are red, green, blue from 0 to 1.

export type RockKind = 'boulder' | 'crag' | 'slab' | 'karst' | 'cobble';

/** How a kind's surface is drawn (rock-colour.glsl). */
export interface RockSurface {
  /** How many times the skin of coral rock (coral-rock-picture.ts) is laid along a metre: more is finer. */
  scale: number;
  /** How strongly the skin's lumps catch the light, 1 as scanned; how dark its hollows are; how much of its bare pale coral shows. */
  relief: number;
  pit: number;
  bare: number;
  /** How pale the tops go in the sun. */
  bleach: number;
  /** How much white crust the tide leaves. */
  barnacle: number;
  /** For rock that lies in beds: how thick each is (m), whose edges show where it is broken. */
  beds?: number;
}

/**
 * A rock's own colour, where it is not given one: a brightness from `darkest` up to `range`
 * more, and for each channel how much of a second random number, the rock's warmth, to add
 * (as a share of the brightness) or, with `fixed`, a set multiple of the brightness instead.
 */
export type RockTint =
  | { darkest: number; range: number; warmth: readonly [number, number, number] }
  | { darkest: number; range: number; fixed: readonly [number, number, number] };

export interface RockKindConfig {
  /** One stone for each seed (tools/rocks/stone-recipes.ts, rock-shapes.ts); a rock is one of them at random. */
  seeds: readonly number[];
  /** How far its middle sits above the ground, as a share of its size. */
  sitsAbove: number;
  /** Slabs and karst lie level; the others are tipped any way. */
  liesLevel: boolean;
  surface: RockSurface;
  /** Null for a kind that is always given its colour. */
  tint: RockTint | null;
}

export const rocksConfig = {
  kinds: {
    /** Blocks of reef thrown up by storms: grey, scooped and pitted by the sea, worn in at the foot. */
    boulder: {
      seeds: [11, 23, 37],
      // (its widest line under the sand, which laps up it: set higher, it perched)
      sitsAbove: -0.12,
      liesLevel: false,
      surface: { scale: 0.8, relief: 0.55, pit: 0.42, bare: 0.35, bleach: 0.38, barnacle: 0.6 },
      tint: { darkest: 0.34, range: 0.18, warmth: [0.04, 0.02, -0.03] },
    },
    /** Darker, jagged blocks of reef, undercut by the sea, standing in or at the water. */
    crag: {
      seeds: [5, 19],
      sitsAbove: 0.04,
      liesLevel: false,
      surface: { scale: 0.7, relief: 0.8, pit: 0.5, bare: 0.25, bleach: 0.35, barnacle: 0.5 },
      tint: { darkest: 0.38, range: 0.12, warmth: [0.04, 0.02, -0.04] },
    },
    /** Low ledges of beachrock: flat-topped, stepped at the edges, half buried along the waterline. */
    slab: {
      seeds: [3, 29],
      sitsAbove: 0.05,
      liesLevel: true,
      surface: {
        scale: 0.9,
        relief: 0.4,
        pit: 0.36,
        bare: 0.5,
        bleach: 0.45,
        barnacle: 0.3,
        beds: 0.065,
      },
      tint: null,
    },
    /** Old reef limestone: grey, pitted and spiky, at the back of the beach and on the horns. */
    karst: {
      seeds: [7, 31, 43],
      sitsAbove: -0.1,
      liesLevel: true,
      surface: { scale: 1.1, relief: 0.7, pit: 0.48, bare: 0.4, bleach: 0.45, barnacle: 0.2 },
      tint: { darkest: 0.38, range: 0.14, fixed: [1.005, 1, 0.98] },
    },
    /** Small stones scattered round the others, and the ring round the campfire. */
    cobble: {
      seeds: [2, 13],
      // (as far down as its widest line: higher, it lay on the sand as if set there)
      sitsAbove: -0.16,
      liesLevel: false,
      surface: { scale: 2.2, relief: 0.45, pit: 0.45, bare: 0.6, bleach: 0.4, barnacle: 0.4 },
      tint: { darkest: 0.52, range: 0.38, warmth: [0.04, 0.02, -0.04] },
    },
  } satisfies Record<RockKind, RockKindConfig>,

  /**
   * How rocky each stretch of the island is: [direction, half-width in radians, how rocky].
   * Three rocky reaches - the west side, the east point and a lesser one in the north-east -
   * and clean beach everywhere else.
   */
  reaches: [
    [2.7, 0.42, 1],
    [0.09, 0.36, 1],
    [5.32, 0.26, 0.55],
  ],
  /** Cobbles are too small to make out beyond this distance and are not drawn. */
  cobblesShownWithin: 70,
  /** A rock is drawn with its simpler shape beyond this distance. */
  simplerBeyond: 36,
} as const;
