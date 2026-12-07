// Distances and heights are metres; ground heights are measured from still sea level, so a
// negative one is a depth of water. A tuft of size 1 is as big as its cards. Colours are red,
// green, blue from 0 to 1. A random amount is `least` plus up to `spread` more.

/** In the order they are made and built, which the grass's stream of random numbers depends on. */
export const TUFT_KINDS = ['turf', 'seedHeads', 'dune'] as const;

export type TuftKind = (typeof TUFT_KINDS)[number];

export interface RandomAmount {
  least: number;
  spread: number;
}

/** A tuft's shape: upright cards crossed at its middle, each bearing a picture of the tuft. */
export interface CrossedCards {
  count: number;
  width: number;
  height: number;
}

/**
 * A tuft as it is drawn within a few metres: a tussock of blades over its cards. Colours
 * are multiples of the tuft's own, as its cards' picture is.
 */
export interface Tussock {
  blades: number;
  /** Stalks that stand above the blades and end in a seed head. */
  stalks: number;
  /** A blade's width at its foot and a seed head's half width, in metres at the tuft's own size. */
  bladeWidth: number;
  seedHead: number;
  /** How far a blade bends over from foot to tip, in radians, for the usual blade. */
  bendsOver: number;
  /** The share of its blades that are dead, and the colour of straw. */
  deadShare: number;
  /** Short dead blades that lie out round its foot: the thatch a tussock stands in. */
  thatch: number;
  green: readonly [number, number, number];
  straw: readonly [number, number, number];
}

export const grassConfig = {
  /** Short turf: most of the grass. */
  turf: {
    most: 9000,
    cards: { count: 2, width: 1.25, height: 0.62 },
    /** How far its tips bend in the wind. */
    sway: 0.09,
    /** Bigger where the turf is lush: `least`, `withLushness` times how lush, and up to `spread`. */
    size: { least: 0.5, withLushness: 0.4, spread: 0.35 },
    /** Mostly short, the odd tall clump: this share is scaled by the first, the rest by the second. */
    tallClumps: 0.12,
    tallScale: 0.9,
    shortScale: 0.55,
    /** Each tuft a shade lighter or darker than the ground it grows from. */
    shade: { least: 0.92, spread: 0.24 },
    // (Its cards alone, a tuft at the feet was "the same dark star" every time, cut off straight
    // along its foot: the nearest have blades of their own, as the taller grasses do.)
    tussock: {
      blades: 52,
      stalks: 0,
      bladeWidth: 0.02,
      seedHead: 0,
      bendsOver: 1.0,
      deadShare: 0.14,
      thatch: 10,
      green: [0.98, 1.02, 0.9],
      straw: [1.2, 1.1, 0.84],
    },
  },

  /** Taller grass with seed heads, among the turf. */
  seedHeads: {
    most: 2100,
    cards: { count: 3, width: 0.9, height: 1 },
    sway: 0.063,
    /** A tuft of turf is this instead when its pick falls between these: 18% of them. */
    pickedAbove: 0.72,
    pickedUpTo: 0.9,
    size: { least: 0.55, spread: 0.45 },
    /** Paler than the turf round it: this share of the turf's colour, with this added. */
    turfShare: 0.75,
    paler: [0.15, 0.15, 0.07],
    // (Its blades half as wide as they were and its seed heads thin spikes: broad, they were
    // "ribbons" with "cattails" over them.)
    tussock: {
      blades: 60,
      stalks: 5,
      bladeWidth: 0.016,
      // (a thin spike: a tussock is drawn two and three times its shape's size, and its heads
      // with it, which were "cattail clubs")
      seedHead: 0.008,
      bendsOver: 0.8,
      deadShare: 0.42,
      thatch: 12,
      green: [0.9, 0.96, 0.78],
      straw: [1.15, 1.05, 0.82],
    },
  },

  /** Dune grass, here and there on the sand below the turf's edge. */
  dune: {
    most: 1300,
    cards: { count: 2, width: 1.1, height: 0.8 },
    sway: 0.072,
    lowestGround: 1,
    /** How far below the turf's edge it grows, measured as `land.turfEdge` is. */
    lowestEdge: 1.12,
    /** The share of the points offered there that grow it. */
    share: 0.11,
    size: { least: 0.5, spread: 0.45 },
    colour: [0.58, 0.62, 0.55],
    shade: { least: 0.9, spread: 0.2 },
    // Bunchgrass (docs/ISLET.md): half its blades dead, as Midway's and Laysan's are; fine wiry
    // blades that arch over all round, out of a foot of dead thatch. (Fifty blades as wide as a
    // thumb, all from one point, were "a yucca".)
    tussock: {
      blades: 84,
      stalks: 0,
      bladeWidth: 0.013,
      seedHead: 0,
      bendsOver: 1.25,
      deadShare: 0.45,
      thatch: 28,
      green: [0.93, 0.98, 0.94],
      straw: [1.18, 1.1, 0.92],
    },
  },

  /** Where grass grows on land. */
  land: {
    /** Points offered on the ring of land, fewer of them far from home; then round the sandbank. */
    pointsOnTheRing: 300000,
    pointsOnTheSandbank: 1500,
    sandbankReach: 17,
    /** Above the beach and below the bare rock of the highest ground. */
    lowestGround: 0.95,
    highestGround: 11.2,
    clearOfHut: 4.5,
    clearOfPaths: 1.25,
    /**
     * The turf begins where the ground's height, with a wobble, reaches this: where the ground
     * shows it (terrain-colour.glsl).
     */
    turfEdge: 1.8,
    /** None where the ground's pattern of bare gravel passes the first; most left out past the second. */
    bareSoil: 0.74,
    soilEdge: 0.6,
    leftOutAtSoilEdge: 0.7,
    /**
     * Tufts gather where the ground is lush: all of those offered where its lushness is over
     * the second number, and this share of them where it is under the first.
     */
    gathersWhereLush: [0.3, 0.62],
    leastOutsideAPatch: 0.18,
    /** The red and the blue of each tuft of turf or seed heads vary by this. */
    tint: { least: 0.95, spread: 0.1 },
  },

  /** Every tuft on land. */
  tufts: {
    /** Its height as a share of its width. */
    heightShare: { least: 0.8, spread: 0.5 },
    /** How far its foot is sunk into the ground. */
    sunk: 0.03,
    /** Its colour is multiplied by this. */
    colourScale: [0.92, 0.92, 0.86],
    /** None grows within this of a rock. */
    clearOfRocks: 0.1,
    /** How far a tuft can reach from its foot. */
    reach: 2.5,
    /** Grass further off than this is not drawn. */
    shownWithin: 110,
    /**
     * A kind with a tussock has it drawn, over its cards, for the tufts within this far of the
     * eye: for so many of each kind at most, the nearest.
     */
    tussocksWithin: 9,
    tussocksAtMost: 44,
    /** A tussock rises out of its cards as the eye comes near: it is full grown within this far. */
    tussocksGrownWithin: 5,
  },

  /** Beds of short blades on the sandy floor of the lagoon, 1-4 m down. */
  seaGrass: {
    most: 1500,
    tries: 90000,
    /** Spots are tried within this far of home, along x and along z. */
    reachFromHome: 130,
    shallowestFloor: -1,
    deepestFloor: -4.2,
    /** A bed's pattern must pass a threshold drawn from this, so that it thins towards its edge. */
    bedThreshold: { least: 0.15, spread: 0.35 },
    clearOfRocks: 0.3,
    cards: { count: 3, width: 0.55, height: 1.5 },
    sway: 0.03,
    size: { least: 0.1, spread: 0.08 },
    /** Short and wide: from above a bed reads as a mottling of the sand, not as things standing on it. */
    widthShare: 4.5,
    heightShare: { least: 0.7, spread: 0.6 },
    sunk: 0.04,
    colour: { least: [0.7, 0.68, 0.48], spread: [0.14, 0.12, 0.1] },
    /** How quickly the water takes out its red, green and blue with depth. */
    dimming: [0.2, 0.06, 0.04],
    reach: 3,
    shownWithin: 60,
  },
} as const;
