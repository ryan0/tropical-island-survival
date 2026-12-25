// Distances are metres, times seconds, angles radians. A pair is a range: lowest, highest.
// Ground heights are measured from still sea level, so a negative one is a depth of water.

export const turtleConfig = {
  /** It swims a ring round the lagoon: where the ground first drops this low, looking outward. */
  ringGround: -3,
  ringFrom: 40,
  ringTo: 120,
  /** Radians a second round the ring, and where on it the turtle starts. */
  pace: 0.012,
  startsAt: 1.2,
  /** Its depth below the water's surface, which no flipper breaks: up into the light and down again, once in so many seconds. */
  depth: { from: 0.72, to: 1.7, takes: 74 },
  /** Beyond this (m) it is a dot under the sea's glitter, and not drawn. */
  shownWithin: 55,
  /** It keeps so far from the eye (m). */
  partsRound: 1.5,
  /** Its stroke, in radians a second; how far behind its shoulder the tip of a flipper is; and how it glides between. */
  stroke: { pace: 1.7, tipLags: 0.85, glides: { pace: 0.23, effort: 0.25 } },
} as const;
