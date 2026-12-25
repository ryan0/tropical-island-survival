// Distances are metres. The wave mesh's rows are measured off the ocean beach, along the reef
// (negative up the beach); the lagoon shore band's on the land side of the water's
// edge (negative out into the lagoon).

/** Rows `spacing` apart, from where the stretch before ended down to `to`. */
export interface RowStretch {
  to: number;
  spacing: number;
}

export const waterConfig = {
  /**
   * Where each sheet stands in the order things are drawn (three.js's renderOrder): the sea is solid and
   * comes before the land, the plants and the sky, so that the card colours none of what it hides. (Drawn
   * after them, as it was until 23 December 2026, all the ground under the waves was coloured first
   * and then covered: a tenth to a fifth of a frame at the shore.) The wave mesh covers the edges of the far
   * sea and the lagoon, and the breaker's the edge of the hole the wave mesh leaves for it.
   */
  drawnBeforeLand: { breaker: -4, waveMesh: -3, farSea: -2, lagoon: -2, lagoonShoreBand: -1 },
  /**
   * The colour the screen is cleared to before a frame, as a share of the sky's at the horizon: between the sky's and
   * the sea's (core/onto-the-screen.ts says where it can show). The water has it too wherever the land is sure to cover it.
   */
  clearedToOfHorizon: 0.65,
  /**
   * But where plants stand before the eye they hide the sea, and it comes after them all (sea-drawn-when.ts):
   * so much later in that order, which is after the ground and before the sky. Plants are looked for so many metres
   * ahead, along the middle of the view and out towards its edges (as shares of half its width); and so great a share
   * of those spots is enough.
   */
  seaDrawnWhen: {
    afterLandBy: 8,
    plantsLookedFor: {
      metresAhead: [4, 10, 25, 60, 100],
      acrossTheView: [-0.7, 0, 0.7],
      enough: 0.25,
    },
  },
  /**
   * Which part of the view any of the sea shows in past the land (sea-in-view.ts): asked only while the
   * sea is drawn after the land.
   */
  seaInView: {
    // So many sectors to a full turn: a phone held upright sees about five of them, a desktop's screen twelve.
    sectors: 48,
    // How far over the still sea the sheet lies that the card is asked about (m), and how far out it goes.
    sheetOverSea: 0.4,
    reach: 2500,
    // The highest a wave stands over the still sea, and how near to a planted shore one does (m).
    highestWave: { height: 3, noNearerThan: 60 },
    // The eye must stand so far over the still sea (m), well over the sheet; look no more steeply than
    // that its view's top and bottom rows go this far over the ground for a metre along the way it
    // looks; and not lean its head by more than this (of a metre to its right, so much is up).
    eyeAtLeast: 1.5,
    steepest: 0.35,
    leansAtMost: 0.02,
    // After the plants, and before the sea as it is drawn after them.
    drawnInTurn: 3,
    // So many answers running that none of a sector shows, and it counts as hidden; one that some does,
    // and it no longer does. An answer holds for so many frames.
    unseenTimesRunning: 8,
    answersHoldFor: 10,
    // An eye that goes further than this in one frame (m, radians) is somewhere else, and all is asked
    // afresh; and one that turns by less than this stands still.
    leapsOver: { metres: 1.5, turning: 0.35 },
    standsStillUnder: 0.0005,
    // A phone's card is a frame or two behind the program: so many askings may wait at once.
    askingsAtMost: 96,
    // The sea is drawn this much further to either side than it shows, as a share of the view's width.
    toSpare: 0.03,
    // The sheet's colour where it stands in the sea's place, as shares of the sky's at the horizon.
    seaBesideSky: [0.35, 0.62, 0.72],
  },

  /**
   * What of the sea the land itself hides from a low eye (behind-land.ts).
   */
  behindLand: {
    // The walls the land counts as: how far over the ring of land each stands, as shares of the way from the ocean's
    // beach to the lagoon's. (Its highest ground lies between these two nearly everywhere.)
    wallsStandAt: [0.4, 0.6],
    // Each in so many stretches round the atoll, along which the ground is asked its height every so many metres.
    stretches: 240,
    groundAskedEvery: 0.8,
    // The ground's triangles may lie this much below its formula (m).
    groundMayLieLower: 0.35,
    // So many parts to a turn round the eye.
    directions: 512,
    // The highest anything of the sea's stands over the still sea (m): the lagoon's water, the ocean's with its waves,
    // and the cloud a breaking one throws up.
    standsUpTo: { lagoon: 0.8, ocean: 3, cloud: 6 },
  },

  /**
   * From this wind (0 to 1) small waves stand up on the lagoon's beaches, in a mesh of their own
   * (`lagoonShoreBand`).
   */
  highWindFrom: 0.705,
  /**
   * White horses begin at this wind, and from it on the sea's shader is built with them, and on a
   * plain day without the night, a calm and a wake. (No lower than GLASSY_BELOW_WIND in
   * water-colour/mirrored-sun-and-moon.glsl, or the sun's image on glassy water would go at once.)
   */
  whiteHorsesFromWind: 0.55,

  /**
   * Foam is drawn round so many of the biggest things standing in the surf (surf-obstacles.ts), and beyond a
   * thing's edge it reaches so many metres, and so much more for each metre of its radius.
   */
  surfObstacles: { drawnRound: 16, foamReach: 0.5, foamReachByRadius: 0.35 },

  /**
   * The far sea, whose mesh no wave moves (far-sea.ts): out to the horizon, a disc that reaches nearly as
   * far as the camera sees (stage.ts), with an edge of so many sides. (It was a square, and from
   * high up the horizon had a corner in it.)
   */
  farSea: {
    /** Columns round the atoll. */
    columns: 320,
    /** It goes on this far under the wave mesh's outer edge, so that nothing shows between (m). */
    underWaveMesh: 4,
    /** Out to the horizon: from anywhere round the atoll it ends inside the sky's dome (sky-dome.ts). */
    radius: 6400,
    /** Its rows, so many metres out from the wave mesh, that no triangle near the eye is a sliver. */
    rowsBeyondWaveMesh: [1200, 260, 60],
  },

  /** The lagoon, moved by the wind's chop (lagoon-mesh.ts). Its columns are the wave mesh's. */
  lagoonMesh: {
    /** Ground this far above the sea hides it from every side (m): it is looked for every so many metres, from the ocean's side. */
    hiddenByGroundAbove: 0.6,
    lookedForEvery: 1,
    goesOnUnderShore: 1.5,
    /**
     * Its rows lie in three rings, each a tile of its own in every sector: from and to such shares of the way out to its
     * edge, so many rows, and the levels of detail. (The columns draw together towards the middle, so further in
     * fewer of them are kept. The innermost row lies under the sandbank.)
     */
    rings: [
      {
        from: 1,
        to: 0.68,
        rows: 64,
        detail: [
          { columns: 1, rows: 1 },
          { columns: 2, rows: 2 },
          { columns: 4, rows: 4 },
        ],
      },
      {
        from: 0.68,
        to: 0.36,
        rows: 64,
        detail: [
          { columns: 2, rows: 1 },
          { columns: 4, rows: 2 },
          { columns: 8, rows: 4 },
        ],
      },
      {
        from: 0.36,
        to: 0.04,
        rows: 32,
        detail: [
          { columns: 4, rows: 1 },
          { columns: 8, rows: 2 },
          { columns: 8, rows: 4 },
        ],
      },
    ],
    /** As for the wave mesh, below. */
    finestDetailWithin: 30,
    middleDetailWithin: 90,
    probesAtMostApart: 30,
    probeRadius: 24,
  },

  waveMesh: {
    /** The ring is cut round the atoll into this many sectors... */
    sectors: 16,
    /** Columns round the ring: a multiple of four times the sectors, for the coarse levels. */
    columns: 640,
    /**
     * The columns are closer together to the south, where the swell is biggest: up to 1 + `extra`
     * times as close, rising between directions that face `from` and `to` south (the sine of the
     * direction: 1 due south, -1 due north).
     */
    southernColumns: { extra: 1.6, from: -0.4, to: 0.8 },

    /**
     * The rows, from the open sea inwards, by distance along the reef: metres off the ocean beach
     * as the reef lies due south (island-shape/shore.glsl has its zones; round the north the same
     * rows lie closer together). They carry swell, the back of a breaking wave and lines of white
     * water; the breaking wave's front is not theirs but the breaker's own mesh's (breaker.ts), so
     * they need be no closer where the swell breaks than a wave's narrowed crest asks. They are
     * closest at the waterline. water.frag.glsl cuts the matching hole in the far sea and waves.glsl fades the swell
     * out over the last `swellFadesOver` metres before the outer edge.
     */
    rows: {
      outerEdge: 802,
      swellFadesOver: 260,
      /** The open sea, whose long swell needs few rows: so far apart, in as far as `to`. */
      farOut: { to: 262, spacing: 9 },
      /** From there each gap is the one before divided by `shrinkFactor`, down to the least... */
      openSea: { firstSpacing: 4.8, shrinkFactor: 1.1, leastSpacing: 0.8 },
      /** ...as far as here, where the stretches begin. */
      stretchesFrom: 168,
      stretches: [
        // where the waves stand up and break: the crest itself is the breaker's own mesh's
        { to: 118, spacing: 1 },
        // the gardens
        { to: 45, spacing: 1.1 },
        // the shallows
        { to: 13, spacing: 0.8 },
        // the shore, where what is left of the waves stands up again: their fronts are a foot long
        // (with the rows no closer than those, the crests had teeth)
        { to: 7, spacing: 0.6 },
        { to: -1.6, spacing: 0.4 },
        // up the sand, where there is only the last of a wave
        { to: -4, spacing: 0.4 },
        { to: -9, spacing: 1 },
      ] satisfies RowStretch[],
      innerEdge: -9,
    },

    /**
     * ...and each sector across into tiles, at these distances along the reef, from the open sea
     * inwards: the open sea; the reef's crest and its slope; the gardens; the shallows and the beach. A tile out of
     * view is not drawn, and each is drawn as finely as its own distance from the eye calls for:
     * from the beach the break, 150 m off, is not drawn at its finest, and from the reef the
     * waterline is not. (The mesh's vertex shader is the dearest thing in the scene: on the phone,
     * whole sectors at their finest cost ten frames a second of sixty.)
     */
    cutAcrossAt: [262, 118, 45],
    /**
     * Each tile exists at three levels of detail: every so many of its columns, and of its rows.
     * The open sea's tiles, the first, need few of either: the swell there is 70 to 120 m long.
     */
    detail: [
      { columns: 1, rows: 1 },
      { columns: 2, rows: 2 },
      { columns: 4, rows: 4 },
    ],
    detailFarOut: [
      { columns: 2, rows: 1 },
      { columns: 4, rows: 1 },
      { columns: 4, rows: 2 },
    ],
    /**
     * A tile shows the finest while the nearest of its probe points is this near the camera (60 m until the breaking
     * waves, on the reef and on the shore, had strips of their own)...
     */
    finestDetailWithin: 35,
    /** ...and the next this near. */
    middleDetailWithin: 220,

    /** A tile's probe points lie over it no further apart than this, along the reef. */
    probesAtMostApart: 50,
    /** It is drawn only if a ball this big round one of them is in view. */
    probeRadius: 32,
  },

  lagoonShoreBand: {
    /**
     * A piece is drawn only while the eye is within this distance of its bounds. water-colour/lagoon.glsl
     * leaves the gap for the band in the flat sea within the same distance: change them together.
     */
    shownWithin: 150,
    /**
     * The rows: closest near the edge, where the waves stand up and break. water-colour/lagoon.glsl and
     * lagoon-shore-band.vert.glsl expect the band to reach from 2.5 m up the beach to 13 m out.
     */
    rows: {
      first: 2.5,
      stretches: [
        { to: -6.2, spacing: 0.4 },
        { to: -13.3, spacing: 0.7 },
      ] satisfies RowStretch[],
      last: -13.3,
    },
    /** Columns about this far apart along the shore... */
    columnSpacing: 1.3,
    /** ...and round the sandbank, along a circle this far from its middle (about halfway out). */
    sandbankColumnsAt: 25,
    /** The band is cut into pieces of this many columns, each drawn or left out on its own. */
    columnsPerPiece: 24,
  },
} as const;
