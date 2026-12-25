// Distances are metres, times seconds, angles radians. A pair is a range: lowest, highest.
// Ground heights are measured from still sea level, so a negative one is a depth of water.
// Hues, saturations and lightnesses run from 0 to 1.

export const crabsConfig = {
  count: 8,
  /** They live on the sand just above the water, this far at most from the middle of home. */
  reachFromHome: 75,
  startingGround: [0.15, 0.9],
  walkableGround: [0.1, 0.95],
  startingTries: 20000,
  /** What its paint is multiplied by: some are greyer than others, and some darker. */
  hue: [0.07, 0.12],
  saturation: [0.05, 0.22],
  lightness: [0.72, 0.98],
  /** A body no wider than a child's palm: beyond this it is a dot or two of a phone's screen. */
  seenWithin: 40,
  /** Within this it is drawn with every joint and finger; from there on it is a dozen dots across. */
  finelyWithin: 6,
  /** A crab runs from the player inside this distance. */
  fleeWithin: 4,
  fleeSpeed: 2.4,
  scuttleSpeed: 0.7,
  /** It scuttles for a while, rests for a while, and rests again when it meets water or grass. */
  scuttleSeconds: [0.3, 0.9],
  restSeconds: [0.8, 3],
  restWhenBlockedSeconds: [0.5, 1.5],
  firstRestSeconds: [0, 2],
  /** How fast it comes to its pace and to rest, and turns to the way it goes (shares a second). */
  quickens: 14,
  turns: 9,
  /**
   * Its step: how far a foot swings to each side of where it rests, how high it is lifted and
   * how far the body rises and falls (m); and how many steps a second it takes, standing start
   * and for each metre a second.
   */
  step: { swing: 0.021, lift: 0.016, sway: 0.0022, rate: 4, ratePerSpeed: 2.6 },
} as const;
