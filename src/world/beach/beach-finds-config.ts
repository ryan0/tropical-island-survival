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
    count: 40,
    size: [0.8, 1.4],
    hue: [0.0, 0.08],
    saturation: 0.85,
    lightness: [0.4, 0.55],
  },
  shells: {
    count: 120,
    size: [0.6, 1.3],
    hue: [0.06, 0.12],
    saturation: [0.1, 0.4],
    lightness: [0.75, 0.92],
  },
  pebbles: {
    // (fewer, of more sides each: the same triangles)
    count: 150,
    size: [0.4, 1.3],
    /**
     * Worn bits of coral, pale and a little warm: an atoll has no other stone. (Dark grey, they
     * were a river's pebbles on white sand.)
     */
    brightness: [0.56, 0.8],
  },
} as const;
