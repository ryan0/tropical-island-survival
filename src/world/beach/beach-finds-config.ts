// Distances are metres. A pair is a range: lowest, highest. Ground heights are measured from
// still sea level. Hues, saturations and lightnesses run from 0 to 1.

export const beachFindsConfig = {
  /** All lie on the sand between these heights, this far at most from the middle of home. */
  ground: [0.05, 1.2],
  reachFromHome: 75,
  clearOfRocks: 0.1,
  triesEach: 600,
  /** The largest reaches this far from its middle; beyond so many metres none is over three dots of a phone's screen. */
  reach: 0.2,
  shownWithin: 32,
  /** They are drawn by squares of ground this many metres a side, each only while it is near enough and in view. */
  cellSize: 16,

  starfish: {
    // (forty of them, all a bright orange, were a picture book's beach: one cast up fades to tan)
    count: 14,
    size: [0.8, 1.4],
    hue: [0.035, 0.09],
    saturation: [0.2, 0.5],
    lightness: [0.42, 0.62],
  },
  shells: {
    cockles: {
      count: 70,
      size: [0.55, 1.25],
      /** How far its middle is above the sand, for one of size one (m). */
      lift: -0.002,
      hue: [0.03, 0.11],
      saturation: [0.12, 0.45],
      lightness: [0.72, 0.88],
    },
    spired: {
      count: 50,
      size: [0.5, 1.2],
      lift: 0.007,
      hue: [0.06, 0.1],
      saturation: [0.15, 0.4],
      lightness: [0.56, 0.8],
    },
  },
  pebbles: {
    count: 150,
    size: [0.4, 1.3],
    /**
     * Worn bits of coral, pale and a little warm: an atoll has no other stone. (Dark grey, they
     * were a river's pebbles on white sand.)
     */
    brightness: [0.56, 0.8],
  },
} as const;
