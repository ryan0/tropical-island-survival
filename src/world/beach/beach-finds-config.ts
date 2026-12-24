// Distances are metres. A pair is a range: lowest, highest. Ground heights are measured from
// still sea level. Hues, saturations and lightnesses run from 0 to 1.

export const beachFindsConfig = {
  /** All lie on the sand between these heights, this far at most from the middle of home. */
  ground: [0.05, 1.2],
  reachFromHome: 75,
  clearOfRocks: 0.1,
  /** Of the finds that lie by themselves or begin a group, this share is on the last tide's line (world-config.ts). */
  onTheTidesLine: 0.6,
  triesEach: 600,
  /** The largest reaches this far from its middle; beyond so many metres none is over three dots of a phone's screen. */
  reach: 0.2,
  shownWithin: 32,
  /** The sand is this much of the usual dark where one touches it: in full, each stood in a black ring. */
  shareOfShade: 0.6,
  /** They are drawn by squares of ground this many metres a side, each only while it is near enough and in view. */
  cellSize: 16,

  starfish: {
    // (forty of them, all a bright orange, were a picture book's beach: one cast up fades to tan)
    count: 14,
    gathers: { groups: 11, within: 1.2 },
    size: [0.8, 1.4],
    hue: [0.035, 0.09],
    saturation: [0.2, 0.42],
    lightness: [0.4, 0.58],
  },
  shells: {
    cockles: {
      count: 70,
      gathers: { groups: 24, within: 0.9 },
      size: [0.55, 1.25],
      /** How far its middle is above the sand, for one of size one (m). */
      lift: -0.002,
      // (as pale as the sand it lies on, one could not be seen from a standing eye)
      hue: [0.02, 0.1],
      saturation: [0.2, 0.55],
      lightness: [0.6, 0.82],
    },
    spired: {
      count: 50,
      gathers: { groups: 20, within: 0.8 },
      size: [0.5, 1.2],
      lift: 0.007,
      hue: [0.06, 0.1],
      saturation: [0.15, 0.4],
      lightness: [0.56, 0.8],
    },
  },
  pebbles: {
    count: 150,
    gathers: { groups: 40, within: 1.1 },
    // (a stone's size, their few sides showed)
    size: [0.3, 0.95],
    /**
     * Worn bits of coral, pale and a little warm: an atoll has no other stone. (Dark grey, they
     * were a river's pebbles on white sand.)
     */
    brightness: [0.56, 0.8],
  },
} as const;
