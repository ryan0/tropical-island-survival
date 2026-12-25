// Distances are metres, times seconds, angles radians. A pair is a range: lowest, highest.
// Ground heights are measured from still sea level, so a negative one is a depth of water.

/** The white terns and black noddies that fly over the home islet and the water by it. */
export const seaBirdsConfig = {
  /** White terns go two and two; noddies each by itself. */
  pairsOfTerns: 2,
  noddies: 4,
  size: [0.94, 1.08],
  /** Each flies a figure of eight. Where its middle lies, from the middle of the home islet (m). */
  centreX: [-30, 30],
  centreZ: [18, 52],
  /** How far the figure reaches to each side of its middle, and how far it is pulled out of true (m). */
  reachX: [30, 48],
  reachZ: [11, 20],
  bulge: [-12, 12],
  /** How fast it flies (m/s), and how high over the sea where no tree stands in its way (m). */
  speed: [6, 8],
  height: [5.5, 14],
  /** How far it wanders above and below that height. */
  drift: 1.6,
  /** It passes so far over the highest leaves, and climbs to that and comes down again so steeply (metres a metre). */
  clearOfTrees: 3,
  climbs: 0.28,
  /** The other of a pair: how far behind it round the figure (radians), beside it and above it (m). */
  mate: { behind: 0.035, beside: 1.1, above: 0.7 },
  /** It leans so much more into a turn than balances it, and no further than this (radians). */
  leansBy: 1.5,
  steepestBank: 0.85,
  /** Radians a second of its wing beat. */
  wingPace: [15, 20],
  /**
   * How it holds its wings (radians): the arm's angle over level, the hand's over the arm's, and
   * how far back the hand is swept. Beating, they swing so far to each side of their middle, the
   * hand after the arm; the body rises as they go down (m).
   */
  wings: {
    glide: { arm: 0.16, hand: -0.24, sweep: 0.15 },
    beat: {
      arm: 0.62,
      armMiddle: 0.16,
      hand: 0.5,
      handMiddle: -0.12,
      handLags: 1.3,
      sweep: 0.4,
      bodyRises: 0.03,
    },
  },
  /**
   * The night, which it spends by the heart of a palm that stands so far from a point of its figure (m, level)
   * and whose heart is at least so high (m).
   */
  roost: {
    fromFigure: [13, 34],
    lowestHeart: 7,
    /** Turning right about to get there counts as so many metres more. */
    turningCounts: 9,
    /** Its perch: so far from the middle of the heart, and over it (m). */
    besideHeart: 0.28,
    aboveHeart: 0.2,
    /** Each goes home as the daylight falls below its own share of these, and out again as it comes back. */
    belowDaylight: [0.06, 0.45],
    /** How fast it covers the ground on its way in; its way out takes so much longer. */
    metresASecond: 4.2,
    longerOut: 1.15,
    /** How fast it still goes as it lands, and as it leaps (m/s). */
    landsAt: 0.7,
    leapsAt: 1.5,
    /** How steeply a bird would climb that beats its wings as one does over its perch. */
    beatsAtPerch: 0.4,
    /** Nose up as it lands, and on its perch (radians). */
    flare: 0.7,
    sits: 0.32,
    /** For how long, to or from its perch, it is so; how long its wings take to fold; how long the lean of its figure's turn lasts (s). */
    flaresFor: 0.9,
    foldsIn: 0.5,
    /** So long after it has landed it has turned to face the way it will leave (s). */
    turnedAfter: 3,
    levelsIn: 1.2,
  },
  /** How much of the light on one side of a wing shows on the other. */
  lightThroughWings: [0.64, 0.72, 0.86],
  /** Its shadow on the land: none by a lamp lower than so (the up part of the way to it), nor on ground so near the sea. */
  shadow: {
    cardAcross: 1.3,
    aboveGround: 0.012,
    lowestLamp: 0.2,
    lowestGround: 0.35,
    /** Where it is first looked for: about as high as the beach (m). */
    beachHeight: 1.2,
    /** How wide the sun is, or the moon (radians). */
    sunAcross: 0.0093,
  },
} as const;
