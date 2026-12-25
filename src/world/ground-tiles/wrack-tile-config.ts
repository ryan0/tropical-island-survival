import type { Range } from '../../core/random';

type Rgb = readonly [red: number, green: number, blue: number];

/**
 * What the last tides left along the beach: dead turtle grass, weed, sticks and splinters of wood in
 * a mass of crumbs, from a photograph of such a line on coral sand seen from above
 * (reference-photos/islet-plants/drift-line-twigs-and-debris). Sizes are metres on the ground;
 * colours are on the scale where clean dry coral sand is (0.72, 0.715, 0.70).
 * A rank runs from 0 (at the bottom of a deep heap) to 1 (lies alone on the sand beside it).
 */
export const wrackTileConfig = {
  /** Metres of ground one repeat covers: a dot is 2 mm. */
  span: 2,

  colours: {
    /** Turtle grass: dark while it is damp, brown as it dries, straw where the sun has had it for weeks. */
    grass: [
      [0.24, 0.2, 0.16],
      [0.34, 0.28, 0.21],
      [0.42, 0.35, 0.26],
      [0.5, 0.43, 0.32],
      [0.62, 0.57, 0.46],
    ] satisfies Rgb[],
    /** Brown weed off the reef. */
    weed: [
      [0.32, 0.22, 0.14],
      [0.24, 0.18, 0.13],
      [0.4, 0.29, 0.18],
    ] satisfies Rgb[],
    /** Sea-worn wood: tan, brown, some of it grey. */
    wood: [
      [0.57, 0.49, 0.38],
      [0.48, 0.4, 0.31],
      [0.62, 0.57, 0.5],
      [0.4, 0.33, 0.26],
      [0.55, 0.53, 0.49],
    ] satisfies Rgb[],
    /** Crumbs of all of them. */
    crumb: [
      [0.27, 0.22, 0.17],
      [0.36, 0.3, 0.23],
      [0.45, 0.38, 0.29],
      [0.54, 0.47, 0.37],
    ] satisfies Rgb[],
    /** And now and then one of white coral. */
    coral: [[0.74, 0.725, 0.69]] satisfies Rgb[],
    background: [0.34, 0.29, 0.22] satisfies Rgb,
  },
  /** What lies at the bottom of the heap is as light as this: little of the sky reaches it. */
  bottomOfHeap: 0.66,
  /** How dark a thing makes what it lies on beside it, and how far that reaches, in dots of the picture. */
  shadow: { darkness: 0.34, ofLongThings: 2.6, ofCrumbs: 1.3 },

  /** The crumbs too small to be painted one by one, that fill a heap (litter-painting.ts). */
  mat: {
    heights: [
      { dots: 16, share: 0.5 },
      { dots: 4, share: 0.5 },
    ],
    buried: 0.33,
    shareOfRanks: 0.7,
    darkest: 0.5,
    lightnessSpread: 0.5,
  },

  grass: {
    count: 1000,
    length: [0.03, 0.27] satisfies Range,
    width: [0.005, 0.0115] satisfies Range,
    /** How far a blade turns from one end to the other, at most (radians). */
    winds: 2.6,
    rank: [0.3, 0.93] satisfies Range,
  },
  weed: {
    count: 60,
    /** Strands to a tuft, each with side shoots. */
    strands: [3, 7] satisfies Range,
    length: [0.05, 0.16] satisfies Range,
    winds: 2.2,
    shootEvery: 0.013,
    shootLength: [0.006, 0.02] satisfies Range,
    rank: [0.4, 0.97] satisfies Range,
  },
  sticks: {
    count: 64,
    length: [0.08, 0.42] satisfies Range,
    thickness: [0.004, 0.013] satisfies Range,
    rank: [0.55, 1] satisfies Range,
  },
  splinters: {
    count: 1100,
    length: [0.012, 0.075] satisfies Range,
    /** Thickness as a share of the length. */
    thickness: [0.1, 0.26] satisfies Range,
    rank: [0.2, 1] satisfies Range,
  },
  crumbs: {
    count: 3600,
    size: [0.003, 0.014] satisfies Range,
    /** The higher, the more of them are small. */
    smallBias: 1.8,
    shareCoral: 0.05,
    /** Most lie in drifts this far across (m); the rest anywhere. */
    drifts: 110,
    driftReach: 0.09,
    shareLoose: 0.45,
  },
};
