// Distances are metres, times seconds, angles radians. A pair is a range: lowest, highest.
// Ground heights are measured from still sea level, so a negative one is a depth of water.

export const fishConfig = {
  /**
   * How far off a fish is drawn for an eye above the sea: this far, and so much further for each
   * metre the eye is up. (A fish is a hand long and the reef's are a finger: from the island's
   * middle, all those within `shownWithin` were some 40 thousand triangles to a frame, each less
   * than a dot and under a surface that at that slant shows the sky.)
   */
  seenFromAbove: { within: 20, furtherForEachMetreUp: 10 },

  /** Schools and parties over the lagoon's sand. */
  goatfish: {
    /** Under water they are drawn within this of the eye: the blue has nearly all of a fish by then. */
    shownWithin: 45,
    length: [0.25, 0.4],
    /** Radians a second round its place in the school; half of them circle the other way. */
    circlingPace: [0.25, 0.55],
    /** Each fish's own multiple of that pace. */
    paceVariation: [0.7, 1.3],
    /** A fish swims between this far above the ground and this far below the surface. */
    clearOfGround: 0.2,
    /** The eye keeps so much water round it, however it swims at them (m). */
    partsRound: 0.6,
    belowSurface: -0.25,
    /** Ground higher than this is too shallow to swim over. */
    shallowestGround: -0.7,

    /** Schools that mill about one spot. The first is by the pier. */
    homeSchools: {
      count: 3,
      fishInEach: 30,
      /** How far from the middle of the home islet a school may settle. */
      reachFromHome: 70,
      /** How far the school wanders from its spot, and how fast (radians a second). */
      wander: 2.5,
      wanderPaceX: 0.15,
      wanderPaceZ: 0.11,
      /** How far from the middle of the school a fish circles. */
      circle: [0.8, 4],
      deepestGround: -3,
    },
    /** Small parties that travel wide loops through the lagoon, so fish pass almost anywhere. */
    roamingParties: {
      count: 10,
      fishInEach: 8,
      reachFromHome: 130,
      /** The widest loop tried; each one that leaves the water is followed by a narrower. */
      widestLoop: 42,
      narrowestLoop: 4,
      narrowingStep: 0.8,
      /** A loop's two half-widths, as shares of the width being tried. */
      loopShare: [0.7, 1],
      /** Metres a second round the loop. */
      speed: [0.5, 0.9],
      /** The pace across the loop as a share of the pace along it, so the loop never repeats. */
      crossPaceShare: [0.6, 0.9],
      /** The ground all the way round a loop must lie between these. */
      loopGround: [-6, -0.9],
      circle: [0.4, 1.6],
      deepestGround: -7,
    },
    /** Where the school by the pier may settle: to each side of it, and past its far end. */
    byThePier: {
      toEachSide: 7,
      fromShareOfLength: 0.6,
      pastTheEnd: 8,
      ground: [-2.6, -1.0],
      tries: 3000,
    },
    /** Ground a school or a party may settle over. */
    settlingGround: [-2.6, -1.2],
    settlingTries: 5000,
  },

  /** Both kinds that live by the corals. */
  roundCorals: {
    /** Only a head wider than this has fish of its own. */
    smallestHead: 1.7,
    /** No fish swims higher than this, so none breaks the surface over a head. */
    highest: -0.15,
  },

  /** In ones and twos round the coral heads. */
  butterflyfish: {
    /** A head wider than this has a pair; of the others so great a share has one. */
    pairRoundHeadsOver: 3.2,
    shareOfHeadsWithOne: 0.5,
    /** How far out it circles, in head's widths: clear of the coral. And how far up the head, 0 to 1. */
    circle: [1.15, 1.45],
    upTheHead: [0.3, 0.8],
    /** Radians a second round a small head; a great one it goes round more slowly. */
    speed: [0.16, 0.36],
    length: [0.13, 0.17],
    /** The eye keeps so much water round it, however it and a butterflyfish swim at one another (m). */
    partsRound: 0.8,
    /** The fish of a head are drawn only when the head is within this distance of the camera. */
    shownWithin: 70,
  },

  /** A cloud of chromis: small fish that hang over a great coral, and draw down into it when they are frightened. */
  chromis: {
    /** So many over the smallest head that has fish, and so many more for each metre it is wider, to at most. */
    fish: { least: 18, forEachMetre: 22, most: 84 },
    /** Over a thicket of staghorn or a stand of tables: so many. */
    overThicket: [14, 28],
    /** How far off a cloud is drawn from under water, and from over the sea, whose ripples hide what is so small. */
    shownWithin: 28,
    shownFromAboveWithin: 13,
    /** No more than this many are drawn at once in each of their two shapes. */
    mostShown: 700,
    /** Within this it is drawn with every fin; a fish as long as a finger is a few dots across from there on. */
    finelyWithin: 4.5,
    length: [0.075, 0.125],
    /** How far out from the coral's middle a fish keeps, as a share of the coral itself; most hang well over it. */
    keepsOut: [1.12, 1.35],
    /** They hang in knots of about so many, each about so wide to a side (m). */
    inAKnot: 30,
    knotReach: 1.05,
    /** No lower over the floor than this, and no nearer the height no fish goes above (m). */
    overTheFloor: 0.35,
    underTheSurface: 0.2,
    /** How far it strays from its own place (m), and how slowly: radians a second. */
    strays: 0.2,
    strayPace: [0.35, 0.95],
    /** What sets through the water there (m/s, along x and z), which they head into; and how far the swell carries them to and fro. */
    current: [-0.16, 0.1],
    /** How much of its own straying shows in the way a fish heads: they go sideways and backwards, too, on their side fins. */
    turnsTo: 0.45,
    surge: 0.13,
    /** One nearer than this to the eye slips back to its coral, wholly at the nearer figure (m): so far (m), and no nearer the coral than this. */
    shyFrom: 1.7,
    shyWithin: 0.6,
    hidesAt: 1.04,
    shyReach: 0.45,
    /** The eye keeps so much water round it, however it swims at them (m). */
    partsRound: 0.42,
  },
} as const;
