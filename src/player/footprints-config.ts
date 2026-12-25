import type { Range } from '../core/random';

// Metres of real sand, and radians.
export const footprintsConfig = {
  /** The oldest print gives way to the newest, and the last of them go by degrees. */
  count: 90,
  fadesOver: 24,
  /** A print is left each time the player has gone this far. */
  stride: 0.72,
  /** In sand only: where the ground is between these heights. */
  sandyGround: [0.1, 1.7] satisfies Range,
  /** Each foot falls this far to its side of the way walked, its toes turned out, and neither is ever quite so. */
  footFromMiddle: 0.075,
  strays: 0.018,
  toesOut: 0.13,
  toesStray: 0.09,
  /** A print's size, as a share of the usual. */
  size: [0.95, 1.05] satisfies Range,

  /** The stretch of sand one print's picture covers, its rim and the sand it threw up with it. */
  covers: { across: 0.32, along: 0.48 },
  /** The picture: so many dots for one print, and so many prints in dry sand beside the one in wet. */
  picture: { across: 96, along: 192, dry: 3 },
  /** The steepest slope the picture can hold, as rise over run, and the deepest hollow (m). */
  steepest: 1.3,
  deepest: 0.045,

  /**
   * In dry sand: how deep the heel, the ball of the foot and the arch between them sink; how
   * steeply the sand then stands round them, which is as steep as dry sand can; how far beyond the
   * foot it has slid in; what is pushed up round the hollow, and how far out that reaches; and how
   * far the edge crumbles in and out, over a hand's breadth and over a finger's.
   */
  dry: {
    heel: 0.031,
    ball: 0.033,
    arch: 0.022,
    wall: 0.62,
    widerBy: 0.021,
    pushedUp: 0.0085,
    rimReach: 0.052,
    ragged: [0.013, 0.005],
    grains: 0.0011,
    clods: 26,
  },
  /** In wet sand, which holds the shape of the foot and takes less of it. */
  wet: {
    heel: 0.017,
    ball: 0.015,
    arch: 0.007,
    wall: 0.95,
    widerBy: 0.004,
    pushedUp: 0.0035,
    rimReach: 0.026,
    ragged: [0.002, 0.001],
    grains: 0.0003,
    clods: 0,
  },

  /** So many of the prints are looked at in turn each frame, for whether the water is over them. */
  lookedAtEachFrame: 12,
  /** Once a sheet of the swash is over a print it is gone in so many seconds. */
  washedAwayIn: 1.4,
  /** Lower than this the water laps over the sand all the time, on the lagoon's side too: in no wind, and in a full one. */
  waterLapsTo: [0.08, 0.34] satisfies Range,

  aboveGround: 0.004,
} as const;
