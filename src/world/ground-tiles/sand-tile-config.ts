import type { Range } from '../../core/random';

// The sizes are metres of real sand, as they lie on a beach nobody rakes: from the photographs of
// coral sand in reference-photos/ground-and-shore.
export const sandTileConfig = {
  /** The steepest slope the picture can hold, as rise over run: loose sand rests at about 0.6. */
  steepest: 1,

  /** The sand's own lie: low swells down to a hand's breadth, as slope-making heights. */
  swells: { broadest: 1, finest: 0.12, amplitude: 0.011, falloff: 0.52 },
  /** Coarse coral sand is never smooth: grains and small clumps, in dots of the picture, and how high (m). */
  grains: [
    { dots: 1, height: 0.00055 },
    { dots: 2, height: 0.0007 },
    { dots: 4, height: 0.0011 },
    { dots: 8, height: 0.0016 },
  ],

  /** Old shallow dents, their edges long gone. */
  dents: {
    count: 46,
    radius: [0.05, 0.19] satisfies Range,
    /** Depth as a share of the radius. */
    depth: [0.05, 0.13] satisfies Range,
    /** How long one is against its width, at most. */
    longest: 2.2,
  },

  /** Scuffs and prints: a hollow with a wall that still stands on one side and has slid on another. */
  scuffs: {
    count: 24,
    halfWidth: [0.03, 0.062] satisfies Range,
    /** Length against width. */
    longer: [1.3, 2.9] satisfies Range,
    depth: [0.01, 0.028] satisfies Range,
    /** The wall's width as a share of the half width: a fresh one's, and an old one's. */
    wall: [0.3, 1.1] satisfies Range,
    /** The sand pushed up outside it, as a share of its depth, and how far out it reaches. */
    pushedUp: 0.5,
    rimReach: 0.75,
    /** How far its outline is pushed about, as a share of its size. */
    ragged: 0.34,
    /** Clods broken off a fresh one's edge. */
    clods: [3, 13] satisfies Range,
    clodRadius: [0.004, 0.014] satisfies Range,
  },

  /** Small clods of crusted sand, in clusters. */
  clods: {
    clusters: 26,
    each: [3, 14] satisfies Range,
    spread: [0.05, 0.22] satisfies Range,
    radius: [0.003, 0.011] satisfies Range,
  },

  /** A crab's walk: two rows of pin pricks, wandering. */
  crabTracks: {
    count: 3,
    length: [1.2, 3] satisfies Range,
    turning: 1.6,
    step: 0.045,
    halfGauge: 0.035,
    prick: 0.0065,
    depth: 0.004,
  },

  /**
   * Bits of coral and shell that stand out of the sand. Each has a rank: the higher the
   * threshold, the fewer show, and what does not show is a lump of sand.
   */
  bits: {
    count: 1000,
    /** Most lie in drifts, as the sea sorted them, and the rest anywhere: how many drifts, and how far one reaches. */
    drifts: 34,
    driftReach: 0.26,
    shareLoose: 0.3,
    /** Mostly small: the higher `smallBias`, the more so. */
    radius: [0.0025, 0.017] satisfies Range,
    smallBias: 1.7,
    longer: [1, 1.9] satisfies Range,
    /** Now and then one is a broken finger of coral. */
    sticks: 0.13,
    stickLonger: [2.6, 5] satisfies Range,
    /** How high a bit stands, as a share of its radius. */
    height: [0.35, 0.8] satisfies Range,
    ragged: 0.6,
  },

  /**
   * A spot lower than the sand within this far of it sees less of the sky (m); and how many metres
   * lower is half as low as the picture can say.
   */
  sky: { within: 0.055, halfAt: 0.011 },
} as const;
