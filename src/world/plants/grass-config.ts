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

/** One of the scanned tufts laid into a tussock's picture (grass-pictures.ts has what each part is). */
export interface TuftLaid {
  tuft: number;
  middle: number;
  across: number;
  tall: number;
  flipped?: boolean;
  dried?: boolean;
  light?: number;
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
  /** Dead stems that stand grey in its middle. */
  deadStems: number;
  /** Short dead blades packed in its middle at every angle, old and dark: its heart of thatch. */
  heart: number;
  /** It is drawn for so many of the kind at most, the nearest the eye. */
  drawnFor: number;
  /** How far across its foot is, as a share of its cards' width: its blades rise from all of it. */
  footAcross: number;
  /** How far from upright its furthest blades lie, in radians: at a right angle they lie on the sand. */
  liesOut: number;
  /** The share of its blades that are kinked: bent aside and down where they have broken. */
  kinked: number;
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
    /**
     * How far its colour is brought from the ground's turf towards a grey as light: of the
     * turf's own green, the tufts were "vivid emerald stars" beside the beach's sage.
     */
    greyed: 0.5,
    /**
     * Its cards' picture, of scanned tufts (the first behind): a low dense tussock, two fifths
     * of it dead, the dead under and outside the green.
     */
    madeOf: [
      { tuft: 3, middle: 0.5, across: 1, tall: 0.6, dried: true },
      { tuft: 1, middle: 0.5, across: 0.92, tall: 0.78, dried: true, light: 0.92 },
      { tuft: 0, middle: 0.5, across: 0.9, tall: 0.86 },
      { tuft: 1, middle: 0.5, across: 0.74, tall: 1, flipped: true },
    ] as TuftLaid[],
    // (Its cards alone, a tuft at the feet was "the same dark star" every time, cut off straight
    // along its foot: the nearest have blades of their own, as the taller grasses do.)
    tussock: {
      // (its tufts stand thick under the trees: forty are those within three paces)
      drawnFor: 40,
      blades: 100,
      stalks: 0,
      // (finer, at a hundredth of its width, its tufts were "sparse dark wires")
      bladeWidth: 0.016,
      seedHead: 0,
      bendsOver: 1.1,
      // (two fifths: at a third, in shade, its tufts had "no dead in them at all")
      deadShare: 0.42,
      thatch: 30,
      deadStems: 3,
      heart: 40,
      footAcross: 0.22,
      liesOut: 1.2,
      kinked: 0.2,
      // (greyed: of the turf's own green its tufts were "vivid emerald stars")
      green: [0.98, 0.96, 0.92],
      straw: [1.2, 1.1, 0.84],
    },
  },

  /** Taller grass with seed heads, among the turf. */
  seedHeads: {
    // (it is `most` that says how many there are: more points are offered than either kind takes)
    most: 900,
    // (lower than they are wide, and one tuft in ten: a metre tall and one in five, they were
    // "tall yellow sheaves" that "match nothing in the photographs")
    cards: { count: 3, width: 1.1, height: 0.78 },
    sway: 0.063,
    /** A tuft of turf is this instead when its pick falls between these: 8% of them. */
    pickedAbove: 0.82,
    pickedUpTo: 0.9,
    size: { least: 0.55, spread: 0.45 },
    /** Paler than the turf round it: this share of the turf's colour, with this added. */
    turfShare: 0.75,
    paler: [0.15, 0.15, 0.07],
    /** Its cards' picture: an upright tussock, half dead, with seed heads over it (`seedHeadsAt`: across, up, tilt). */
    madeOf: [
      { tuft: 4, middle: 0.5, across: 0.95, tall: 0.8, dried: true },
      { tuft: 0, middle: 0.5, across: 0.8, tall: 0.82, dried: true, light: 0.92 },
      { tuft: 4, middle: 0.5, across: 0.85, tall: 0.9, flipped: true },
      { tuft: 2, middle: 0.52, across: 0.6, tall: 0.86 },
    ] as TuftLaid[],
    seedHeadsAt: [
      [0.3, 0.86, -0.25],
      [0.41, 0.93, -0.1],
      [0.5, 0.95, 0.05],
      [0.58, 0.9, 0.15],
      [0.69, 0.84, 0.3],
    ],
    seedHeadsColour: [243, 222, 165],
    // (Its blades half as wide as they were and its seed heads thin spikes: broad, they were
    // "ribbons" with "cattails" over them.)
    tussock: {
      drawnFor: 10,
      blades: 150,
      stalks: 5,
      bladeWidth: 0.015,
      // (a thin spike: a tussock is drawn two and three times its shape's size, and its heads
      // with it, which were "cattail clubs")
      seedHead: 0.008,
      bendsOver: 0.9,
      deadShare: 0.5,
      thatch: 50,
      deadStems: 5,
      heart: 60,
      footAcross: 0.2,
      liesOut: 1.1,
      kinked: 0.2,
      green: [0.9, 0.96, 0.78],
      straw: [1.15, 1.05, 0.82],
    },
  },

  /** Dune grass, here and there on the sand below the turf's edge. */
  dune: {
    most: 1300,
    // (low and wide, and three of them: a tussock is a dome twice as wide as it is tall, the
    // same from every side)
    cards: { count: 3, width: 1.45, height: 0.66 },
    sway: 0.072,
    lowestGround: 1,
    /** How far below the turf's edge it grows, measured as `land.turfEdge` is. */
    lowestEdge: 1.12,
    /**
     * The share of the points offered there that grow it: in a patch of it, and outside one.
     * It grows in patches with bare sand between, a mother and her daughters: a patch is where
     * the ground's pattern of bare soil, read a long way off from where the turf reads it, is
     * over `patchAbove`. (One in nine of the points anywhere, the tussocks stood "about a metre
     * apart across the whole back of the beach".)
     */
    share: 0.24,
    shareOutsideAPatch: 0.02,
    patchAbove: 0.52,
    /**
     * A patch is a mother and her daughters: this share of the tussocks are grown ones, of
     * `size`'s upper half, and the rest young, of this share of it. (All within a half of one
     * size, a dozen to a patch, they were "the same star at nearly the same size".)
     */
    grownShare: 0.3,
    youngAreSmaller: 0.55,
    size: { least: 0.5, spread: 0.45 },
    // (a grey that hardly tints: the tussock's green is its green blades' own, and its straw
    // its dead ones'. As a sage that multiplied both, a tussock half dead was "green from foot
    // to tip".)
    colour: [0.78, 0.78, 0.74],
    shade: { least: 0.9, spread: 0.2 },
    /** This share of the tussocks are dry: nearly all straw, and greyer. What their colour is multiplied by. */
    dryShare: 0.25,
    // (a dry tussock's straw was "saturated orange-gold" where the real one's is "pale buff-grey")
    dry: [1.04, 1, 0.94],
    /**
     * Its cards' picture: a low dome wider than it is tall, half of it dead: a skirt of straw
     * lying out wide and a dead heart, under a spray of green.
     */
    madeOf: [
      { tuft: 3, middle: 0.5, across: 1, tall: 0.62, dried: true },
      { tuft: 0, middle: 0.5, across: 0.8, tall: 0.72, dried: true, light: 0.9 },
      { tuft: 3, middle: 0.48, across: 0.94, tall: 0.82, flipped: true },
      { tuft: 4, middle: 0.52, across: 0.7, tall: 1 },
    ] as TuftLaid[],
    // Bunchgrass (docs/ISLET.md): half its blades dead, as Midway's and Laysan's are; fine wiry
    // blades that arch over all round, out of a foot of dead thatch. (Fifty blades as wide as a
    // thumb, all from one point, were "a yucca".)
    tussock: {
      drawnFor: 18,
      // (a blade a centimetre wide and two hundred of them: the nearest tussocks stand without
      // their cards, and a hundred blades of two thirds the width were wisps)
      blades: 280,
      stalks: 0,
      bladeWidth: 0.018,
      seedHead: 0,
      bendsOver: 1.25,
      // (two fifths: with over half of them dead and its thatch besides, a tussock without
      // its cards was all straw)
      deadShare: 0.4,
      thatch: 90,
      deadStems: 9,
      heart: 190,
      footAcross: 0.24,
      liesOut: 1.35,
      kinked: 0.25,
      // (a grey-green, dark against the sand; and straw that is a tan. Lighter and bluer, it was
      // a mint in the sun; yellower, its straw was orange)
      // (and then greyer both: its green was "more saturated and darker than the photographs'
      // grey blue-green", its straw "orange-yellow" where real straw is "pale grey-tan")
      green: [0.56, 0.64, 0.56],
      // (and greyer again with all of a dry tussock straw, "pale buff-grey"; paler than this,
      // a dead blade was "cream-white paper")
      straw: [0.86, 0.8, 0.7],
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
    /** Nor within this of wood (a trunk, a log), for a tuft of size 1 (m). */
    keepsFromWood: 0.4,
    /** How far a tuft can reach from its foot. */
    reach: 2.5,
    /** Grass further off than this is not drawn. */
    shownWithin: 110,
    /**
     * A kind's tussock of blades is drawn for the tufts within this far of the eye (for so many
     * of the kind at most, the nearest: its `drawnFor`).
     */
    tussocksWithin: 6,
    /** A tussock rises out of its cards as the eye comes near: it is full grown within this far. */
    tussocksGrownWithin: 4.5,
    /**
     * And nearer than that its cards give way to it: they are gone within this far. A card is a
     * flat picture: looked down on it was "five or six thick fuzzy arms" with "a hard spine
     * line", and at arm's length "a blur... with no blade in focus". (Where tufts stand thick the
     * pool holds only the nearest of them, and all these distances are so much the less: the
     * cards must be gone by well inside what it holds.)
     */
    cardsGoneWithin: 3.6,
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
