import type { Rgb } from '../../core/maths';

// The kinds of coral and what each is like. Sizes are metres; a model is about a metre across at
// size 1. Colours are red, green, blue from 0 to 1, as they are before the water dims them. The
// tints are what photographs taken in daylight under water measure (reference-photos/coral): tan,
// mustard, olive and brown, half as light as sand. As pale pastels the corals were "lumps in pastel".

/**
 * Every kind, in the order its meshes are made. The two small kinds are the simple shapes of knob
 * and lobed coral, for the many small ones that carpet the heads and the slopes.
 */
export const CORAL_KINDS = [
  'head',
  'rubble',
  'brain',
  'bush',
  'stag',
  'table',
  'knob',
  'smallKnob',
  'smallBrain',
  'clam',
] as const;

export type CoralKind = (typeof CORAL_KINDS)[number];
/** Those that grow into great colonies, on the heads and over the reef; the others lie between them. */
export type GreatCoralKind = 'brain' | 'bush' | 'stag' | 'table' | 'knob';

export interface CoralKindConfig {
  /** How many different models there are of it; each one placed is one of them at random. */
  shapes: number;
  /** How tall one of size 1 stands. */
  tall: number;
  /**
   * How far (radians) it leans from upright, at most, with the slope of what it grows on. A mound
   * grows out from a wall; a table spreads level under the light wherever its stalk stands.
   */
  leansTo: number;
  /** Each one is tinted with one of these, at random. */
  tints: readonly Rgb[];
  /** It is drawn with a simpler model from this distance on, if at all. */
  simplerBeyond?: number;
  /** And with a finer one within this distance, if at all. */
  closeUpWithin?: number;
  /** It is chosen by squares so wide (m), where that is not the usual for corals near the eye (`drawing.nearSide`). */
  nearSide?: number;
}

export const coralKinds: Record<CoralKind, CoralKindConfig> = {
  /**
   * A coral head: a great boulder coral grown up to the surface, its sides alive and its flat
   * top dead rock on which the others stand.
   */
  head: {
    shapes: 3,
    tall: 1,
    leansTo: 0,
    tints: [
      [0.54, 0.5, 0.41],
      [0.46, 0.45, 0.37],
      [0.59, 0.53, 0.43],
    ],
    simplerBeyond: 32,
    closeUpWithin: 7,
  },
  /** Lumps of dead coral round the foot of a head. */
  rubble: {
    shapes: 3,
    tall: 0.4,
    leansTo: 1.2,
    tints: [
      [0.49, 0.45, 0.38],
      [0.58, 0.55, 0.47],
      [0.42, 0.41, 0.35],
      [0.58, 0.48, 0.44],
    ],
    closeUpWithin: 1.5,
  },
  /** Lobed coral (Porites): a mound of smooth rounded lobes. */
  brain: {
    shapes: 3,
    tall: 0.4,
    leansTo: 1.15,
    tints: [
      [0.58, 0.51, 0.37],
      [0.43, 0.45, 0.33],
      [0.65, 0.58, 0.45],
      [0.6, 0.54, 0.36],
      [0.44, 0.5, 0.43],
    ],
    closeUpWithin: 4,
  },
  /** Bushy coral (Acropora): a dome of many short fine branches, paler at the tips. */
  bush: {
    shapes: 3,
    tall: 0.5,
    leansTo: 1,
    tints: [
      [0.59, 0.48, 0.39],
      [0.49, 0.39, 0.29],
      [0.62, 0.57, 0.45],
      [0.53, 0.41, 0.39],
      [0.54, 0.47, 0.35],
    ],
    closeUpWithin: 2,
  },
  /** Staghorn coral: a thicket of forking branches, pale at the tips. */
  stag: {
    shapes: 2,
    tall: 0.85,
    leansTo: 0.5,
    simplerBeyond: 3,
    tints: [
      [0.5, 0.39, 0.28],
      [0.46, 0.54, 0.59],
      [0.64, 0.59, 0.47],
    ],
  },
  /** Table coral: a wide thin plate on a flaring stalk; the later models have smaller plates above it. */
  table: {
    shapes: 3,
    tall: 0.6,
    leansTo: 0.25,
    tints: [
      [0.54, 0.47, 0.35],
      [0.6, 0.58, 0.44],
      [0.5, 0.4, 0.3],
      // (one in five or so an accent: the reef's orange)
      [0.68, 0.45, 0.25],
    ],
    closeUpWithin: 1.8,
    // (its branchlets are a dot or two wide from a few metres: only the tables in reach have them)
    nearSide: 3,
  },
  /** Cauliflower coral: a dome of winding blades, pale along their rims. */
  knob: {
    shapes: 2,
    tall: 0.45,
    leansTo: 1,
    tints: [
      [0.61, 0.54, 0.4],
      [0.64, 0.47, 0.49],
      [0.45, 0.46, 0.35],
    ],
    closeUpWithin: 4,
  },
  smallKnob: {
    shapes: 2,
    tall: 0.45,
    leansTo: 1.15,
    tints: [
      [0.61, 0.54, 0.4],
      [0.64, 0.47, 0.49],
      [0.45, 0.46, 0.35],
    ],
    closeUpWithin: 3,
  },
  smallBrain: {
    shapes: 2,
    tall: 0.4,
    leansTo: 1.15,
    tints: [
      [0.58, 0.51, 0.37],
      [0.43, 0.45, 0.33],
      [0.65, 0.58, 0.45],
      [0.44, 0.5, 0.43],
    ],
    closeUpWithin: 1.8,
  },
  /** Giant clam, sunk in the rock to its lips (giant-clam-shape.ts). */
  clam: { shapes: 3, tall: 0.4, leansTo: 0.9, tints: [[0.74, 0.7, 0.62]], closeUpWithin: 2.6 },
};

/**
 * The colour of the mantle of each of the clam's models: dark blues and browns, as the photographs
 * have them. (Vivid all over they were a smear of paint on a stone.)
 */
export const CLAM_MANTLES: readonly Rgb[] = [
  [0.07, 0.17, 0.42],
  [0.09, 0.25, 0.27],
  [0.24, 0.19, 0.13],
];

/** Something for each kind. */
export function ofEachKind<Thing>(make: (kind: CoralKind) => Thing): Record<CoralKind, Thing> {
  return Object.fromEntries(CORAL_KINDS.map((kind) => [kind, make(kind)])) as Record<
    CoralKind,
    Thing
  >;
}
