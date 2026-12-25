// The breaking wave: its mesh, the cloud over it, and the pictures they read. (Its shapes, from soft to
// heavy, are breaker-shapes-config.ts's.) Distances are metres, times seconds, angles radians.

/** One of the breaker's strips (`breakerConfig.mesh.strips`). */
export interface BreakerStrip {
  columnsApart: number;
  reachFromLine: number;
  levels: readonly { everyColumn: number; everyRow: number | readonly number[]; within: number }[];
  cloudLevels: readonly { everyCluster: number; within: number }[];
}

/** How the crest is looked for about one of the lines the waves break on (`breakerConfig.crestPicture.breaks`). */
export interface CrestsOfBreak {
  moments: number;
  secondsBefore: number;
  secondsAfter: number;
  steadyFor: number;
  lookedFor: { from: number; to: number };
}

// The rows of the breaker's strip that its coarser cuts keep. Its two ends are kept whole, the water ahead of the
// foot (up to 10) and that behind the top (from 48): thinned there, a roller lost its lobes and white dashes
// stood before its foot. Between them, on the face and the lip, two rows in three can go and nobody sees it.
const ROWS_ENDS_WHOLE = [
  ...[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
  ...[14, 19, 24, 29, 33, 35, 37, 42],
  ...[48, 49, 50, 51, 52, 53, 54, 55, 56, 57, 58, 59, 60],
];
const ROWS_FAR_OFF = [0, 2, 4, 6, 8, 9, 10, 17, 24, 33, 35, 38, 48, 50, 52, 54, 56, 58, 60];
const ROWS_OF_A_LOW_WAVE_FAR_OFF = [0, 5, 8, 10, 24, 35, 48, 51, 55, 60];

export const breakerConfig = {
  /** Its mesh (breaker.ts). */
  mesh: {
    /** It is cut into pieces of this many columns; a piece out of view is not drawn. */
    columnsInAPiece: 64,
    /**
     * Where so many neighbours in a row are all far enough off to be at their coarsest, they are drawn as one. (Looking back
     * at the island a frame had a hundred draws more for them, most of them of the beach on its far side.)
     */
    piecesJoinedFarOff: 8,
    /** Rows across the strip, from ahead of the wave to behind it. */
    rows: 61,
    /**
     * The cloud over its white water (surf-cloud.vert.glsl): a cluster of puffs at every so many of
     * its columns, so many that lie on the roller and so many that the landing lip throws up; and
     * further off at every so many of those.
     */
    cloud: { everyColumns: 3, rollers: 7, bursts: 7 },
    /**
     * There is a strip of it for each of the two lines the waves break on, with columns so far
     * `columnsApart` along the crest (metres), which is never further than `reachFromLine` from the
     * line.
     *
     * Each piece exists at several `levels` of detail, the finest first, shown while the eye is
     * within so many metres of it: every so many of its columns, and every so many of its rows or
     * those named. (The finest follows puffs of white water a stride across; with columns twice as
     * far apart they were peaks with straight sides. But no triangle should be smaller than a few
     * dots of the screen, for the card colours at least four dots for each.) Beyond the last of the
     * `cloudLevels` there is no cloud: over a wave as high as a knee it is less than a dot tall there.
     */
    strips: {
      reef: {
        columnsApart: 0.4,
        reachFromLine: 75,
        levels: [
          { everyColumn: 1, everyRow: 1, within: 12 },
          { everyColumn: 1, everyRow: ROWS_ENDS_WHOLE, within: 25 },
          { everyColumn: 2, everyRow: ROWS_ENDS_WHOLE, within: 55 },
          { everyColumn: 4, everyRow: ROWS_FAR_OFF, within: 130 },
          { everyColumn: 8, everyRow: ROWS_FAR_OFF, within: Infinity },
        ],
        cloudLevels: [
          { everyCluster: 1, within: 45 },
          { everyCluster: 2, within: 80 },
          { everyCluster: 4, within: 200 },
          { everyCluster: 8, within: Infinity },
        ],
      },
      shore: {
        columnsApart: 0.2,
        reachFromLine: 30,
        levels: [
          { everyColumn: 1, everyRow: ROWS_ENDS_WHOLE, within: 7 },
          { everyColumn: 2, everyRow: ROWS_ENDS_WHOLE, within: 20 },
          { everyColumn: 4, everyRow: ROWS_FAR_OFF, within: 60 },
          { everyColumn: 16, everyRow: ROWS_OF_A_LOW_WAVE_FAR_OFF, within: Infinity },
        ],
        cloudLevels: [
          { everyCluster: 1, within: 20 },
          { everyCluster: 2, within: 40 },
          { everyCluster: 4, within: 100 },
        ],
      },
    } satisfies Record<string, BreakerStrip>,
  },

  /**
   * The picture of where the main swell's crest lies, for the breaker's own mesh (crest-picture.ts).
   */
  crestPicture: {
    /** Dots across, one for each direction round the atoll: about a metre apart on the reef's edge. */
    directions: 2048,
    /**
     * For each of the two lines the waves break on, the reef's and the shore's (crest-place.glsl):
     *
     * Dots down, one for each of its `moments` from `secondsBefore` the swell crosses the line to
     * `secondsAfter`. On the reef it must hold a wave for one and a half of the main swell's periods
     * after that: the breaker's mesh follows it for the first half, and the cloud of its white water
     * the rest of the way in.
     *
     * A direction in which the swell does not come steadily in, for `steadyFor` seconds after it
     * crosses the line, has no crest the breaker's mesh could follow.
     *
     * The crest is looked for `from` so far outside the line `to` so far inside it (metres).
     */
    breaks: {
      reef: {
        moments: 280,
        secondsBefore: 7,
        secondsAfter: 17.5,
        steadyFor: 7,
        lookedFor: { from: 60, to: 110 },
      },
      shore: {
        moments: 92,
        secondsBefore: 4.2,
        secondsAfter: 5,
        steadyFor: 3.2,
        lookedFor: { from: 40, to: 20 },
      },
    },
    /**
     * The breaker's mesh lets go of a crest on the way to a direction in which there is none to
     * follow: from so many radians off it is not held at all, to so many, where it is held whole.
     */
    followedFrom: [0.04, 0.12],
    /** The crest is looked for at steps this long (metres). */
    lookedForEvery: 0.5,
  },

  /** How the wave stands all along its crest, for the breaker's mesh and its cloud (crest-state-picture.ts). */
  crestStatePicture: {
    /** Dots across, one for each direction. */
    directions: 1024,
    /**
     * How much closer together they lie abreast of the eye than behind the atoll: 0 for evenly. By this
     * they are 0.4 m apart along the reef there, a metre at a hundred metres and three on the far side.
     */
    gathers: 134,
    /**
     * It is drawn a frame ahead, for a time and an eye that the frame may turn out not to have: it still serves one no further
     * off than this. (A frame lost at 60 a second is one of 0.017 s, in which a lip falls a few centimetres.)
     */
    servesWithin: { seconds: 0.02, metres: 1.5 },
  },

  /**
   * The picture of white water's billows (billows-picture.ts), `size` dots a side: its layers of
   * lumps, the largest first, each with so many cells `across` the picture (along the wave) and
   * `down` it, so much `weight` in the heap, and creases so dark; how far the whole is folded over
   * on itself, as a share of its width; and the steepest slope it can hold, in heights for one
   * width of the picture.
   */
  billowsPicture: {
    size: 512,
    layers: [
      { across: 5, down: 4, weight: 0.46, crease: 0.34 },
      { across: 11, down: 9, weight: 0.25, crease: 0.34 },
      { across: 25, down: 19, weight: 0.15, crease: 0.3 },
      { across: 53, down: 41, weight: 0.09, crease: 0.26 },
      { across: 113, down: 89, weight: 0.05, crease: 0.22 },
    ],
    folds: { cells: 6, by: 0.06 },
    steepest: 28,
  },
} as const;
