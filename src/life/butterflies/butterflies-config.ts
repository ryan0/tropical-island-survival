// Distances are metres, times seconds, angles radians. A pair is a range: lowest, highest.

export const butterfliesConfig = {
  count: 14,
  lowestGround: 1.9,
  reachFromHome: 50,
  tries: 3000,
  /** Which kinds, by number (butterfly-picture.ts): the blue moon most often, as on most atolls. */
  kinds: [0, 1, 2, 0, 3],
  /** How far one wing of each kind reaches (m). */
  wing: [0.048, 0.056, 0.032, 0.021],
  /** Each one's own multiple of the pace it wanders at. */
  paceVariation: [0.6, 1.2],
  /** It flies over scrub from so far beside it (m): what has leaves lower than this over the ground. */
  roundScrub: 0.6,
  scrubBeginsBelow: 1.2,
  /** It flies between this far above the ground, or the scrub, and that much higher again. */
  lowestFlight: 0.5,
  climb: [0.3, 1.4],
  /** Radians a second of the wing beat. */
  wingPace: [22, 32],
  /** One after another they go down into the scrub for the night as the daylight falls to between these (0 night, 1 full day), */
  downAtDaylight: [0.12, 0.42],
  /** each while so much more of it goes; and they come up so in the morning. */
  goesDownOver: 0.16,
} as const;
