// Distances are metres, times seconds, angles radians. A pair is a range: lowest, highest.
// Ground heights are measured from still sea level, so a negative one is a depth of water.

export const lifeConfig = {
  fireflies: {
    count: 44,
    /** This many gather round the hut, within this far of it; the rest are over high ground. */
    roundTheHut: 16,
    reachFromHut: 8,
    lowestGround: 1.7,
    reachFromHome: 50,
    tries: 2000,
    heightAboveGround: [0.4, 2],
    /** Each is a point so wide, with a glare so far round it (m), each with its brightness and its colour. */
    light: {
      heart: 0.0026,
      /** It is drawn no narrower than this (dots of the screen), and fainter by as much, once this many times too bright to show it. */
      narrowestHeart: 0.72,
      heartsStrength: 20,
      heartsColour: [1, 1, 0.74],
      glare: 0.02,
      glaresStrength: 0.75,
      glaresColour: [0.66, 0.9, 0.28],
    },
    /** Each flashes once in so many seconds: the light comes up in the first of these and dies away in the second (s). */
    flashesEvery: [2.4, 5.6],
    flash: { comesUp: 0.1, diesAway: 0.6 },
    /** Between its flashes it glows by this share of one. */
    glowsBetween: 0.015,
    /** They show only when it is at least this much night (0 day, 1 night). */
    outAboveNight: 0.01,
  },

  dolphins: {
    /** Left out of the scene for now, at Ryan's word (20 November 2026): they are built when this is true. */
    areOut: false as boolean,
    colour: 0x6f8796,
    count: 2,
    /** The first leaps this often, and each one after it that much less often and that much later. */
    secondsBetweenLeaps: 9,
    secondsMoreForEach: 2.5,
    secondsLaterForEach: 4.3,
    leapSeconds: 2.2,
    leapHeight: 3.2,
    leapLength: 8,
    /** How far the body sits under the surface at each end of a leap. */
    startsBelowSurface: 1,
    /** They leap off the south side: the direction from the atoll's centre, and its spread. */
    direction: 1.45,
    directionApart: 0.22,
    directionSpread: 0.55,
    /** Outside the reef: this far beyond the outer shoreline, give or take. */
    beyondTheShore: 64,
    beyondTheShoreSpread: 7,
  },
} as const;
