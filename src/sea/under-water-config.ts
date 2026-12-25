// What an eye meets on its way through the sea's surface, and under it. Distances are metres, times
// seconds.

export const underWaterConfig = {
  /**
   * The eye's passage through the sea's surface (under-water.ts). The camera draws nothing nearer
   * than a certain distance, and a surface nearer than that is cut away: so while the eye was
   * within a hand's breadth of the surface a hard line lay across the screen, with the floor drawn
   * dry on one side of it going down, and flat colour coming up, for three frames each way.
   *
   * `drawsFrom`: the nearest the camera draws at, for an eye within so many metres of the surface,
   * above it or below: nearer than its usual 0.2 m from within 0.6 m (a swimmer's eye, looking
   * steeply down), and from within a hand's breadth so near that the line is on the screen for a
   * frame at most. (Not so near all the time: the nearer it draws, the worse it tells apart what
   * lies far off.)
   *
   * `wash`: the water closing over the eyes, and running off them: the water's own colour laid
   * over the whole view, at its strongest (`most`) as the eye meets the surface, gone by `above`
   * metres over it and `below` metres under it.
   */
  crossing: {
    drawsFrom: [
      { within: 0.035, from: 0.008 },
      { within: 0.14, from: 0.03 },
      { within: 0.6, from: 0.12 },
    ],
    wash: { above: 0.09, below: 0.3, most: 0.92 },
  },

  /**
   * The water's own colour to an eye under it, looking level: what everything fades into with
   * distance (shaders/shared/through-water.glsl has how fast). Red, green, blue from 0 to 1, as
   * photographs taken under water measure them (docs/LOOK.md, "Under water").
   */
  water: {
    /** Over pale sand a few metres down the water is lit from below as well: a bright turquoise. */
    colourOverSand: [0.23, 0.55, 0.635],
    /** Over deep water it is a darker, purer blue. */
    colourOverDeep: [0.0, 0.42, 0.615],
    /** The floor's depth under the eye at which the one begins to give way to the other, and has. */
    sandLightsItTo: 2.5,
    deepFrom: 14,
    /** How much of its light it keeps with the sun on the horizon, and how much it loses at night. */
    lightAtSunset: 0.5,
    nightDimming: 0.55,
    /** Under a cloud across the sun it keeps this much. */
    lightUnderCloud: 0.8,
  },

  /**
   * Shafts of sunlight hanging in the water, seen from under it (light-shafts.ts): ripples on the
   * surface gather the sun's light into them. Each hangs from a spot of its own in a square of a
   * grid on the surface, and the grid repeats over the whole sea. The copy of it round the eye is
   * drawn, and a shaft has faded out before it reaches that copy's edge, so none ever pops in.
   */
  lightShafts: {
    /** How much of the light gathered over a shaft's spot is its own, so that neighbours are not alike. */
    ownShare: 0.4,
    /** How far a shaft leans from the light's own way as a ripple tilts over it (a slope). */
    sway: 0.05,
    /** Its light comes in over this far below the surface. */
    comesInOver: 0.25,
    /** The sun's colour is tinted this way, towards the water's. */
    tint: [0.75, 1.0, 0.95],
    /**
     * Full from this height of the sun (the upward part of the unit vector towards it): there are
     * none with the sun at the horizon.
     */
    fullWithSunAbove: 0.35,

    /**
     * Two kinds, as the photographs have them (docs/LOOK.md, "Under water"). For each:
     * - squareSize, squaresAcross: the grid's squares, metres on a side, and how many on a side (so
     *   many shafts in all, their square). The grid reaches half its width either side of the eye:
     *   past that none shows, whatever `far` says.
     * - width, length: each shaft's lie between these; most are nearer the thin end.
     * - showsFrom: a shaft shows from this much light gathered over its spot by the ripples
     *   passing (0 to 1, a half on average) and is at its brightest by the second.
     * - fadesAMetre: the share of its light it loses with each metre down.
     * - near: gone this near the eye and whole from the second distance, so that the eye is never
     *   inside a bright sheet. far: whole as far as the first distance, gone by the second.
     * - brightest: the most it adds to the picture looking across it, as a share of white.
     * - acrossTheLight: how strongly it shows looking across the light, where looking towards
     *   the sun is 1.
     * - mostThrough: looking nearly along a shaft the eye sees through more of it: at most so
     *   many times as bright.
     */
    kinds: {
      /** Broad soft shafts: from the side, slanting bands of light. As thin lines they read as scratches. */
      broad: {
        squareSize: 1.25,
        squaresAcross: 20,
        width: [0.2, 1.0],
        length: [7, 14],
        showsFrom: [0.42, 0.9],
        fadesAMetre: 0.17,
        near: [0.5, 1.4],
        far: [6, 14],
        brightest: 0.2,
        acrossTheLight: 0.2,
        mostThrough: 3,
      },
      /**
       * Fine rays close round the line from the eye to the sun: looking up, the burst of streaks
       * about the sun. From the side they do not show.
       */
      fine: {
        squareSize: 0.42,
        squaresAcross: 22,
        width: [0.03, 0.13],
        length: [5, 10],
        showsFrom: [0.38, 0.8],
        fadesAMetre: 0.2,
        near: [0.3, 0.9],
        far: [3, 4.6],
        brightest: 0.2,
        acrossTheLight: 0.03,
        mostThrough: 7,
      },
    },
  },

  /**
   * Fine pale specks hanging in the water round the camera while it is under: marine snow
   * (under-water-specks.ts). They drift slowly with the water and stream past as the eye moves
   * through it, which shows that the water has depth.
   */
  specks: {
    count: 900,
    /**
     * Each has a home in a box this many metres across and deep, which repeats through the water;
     * it is drawn in the copy of the box round the camera.
     */
    box: { across: 12, deep: 6 },
    /**
     * A speck fades as it nears the box's sides, top or bottom, over this share of the way out
     * from the middle, so that it is gone before it leaves one side for the other.
     */
    edgeFade: 0.25,
    /** The water's slow drift, which carries all of them: metres a second, (x, y, z). With the wind. */
    drift: [-0.03, 0, 0.012],
    /**
     * Each wanders this far (metres) about its drifting place, taking between these numbers of
     * seconds to sway once.
     */
    wander: 0.08,
    wanderSeconds: [12, 24],
    /** The fastest any sinks, metres a second; most sink more slowly. */
    sinking: 0.005,
    /**
     * How big each is across, smallest and largest (metres): about 1.5 to 5 pixels at a metre away
     * in a picture 560 pixels high that spans 60 degrees. Most are small.
     */
    size: [0.004, 0.012],
    /** Nearer than this (metres) a speck grows no bigger, so that one passing the eye is not a blob. */
    sizedNoNearerThan: 0.5,
    /** A speck fades as it comes nearer than the second distance, and is gone at the first. */
    fadesNear: [0.25, 0.6],
    /** A speck fades as it goes further than the first distance, and is gone at the second. */
    fadesFar: [3, 9],
    /**
     * None is drawn within the first distance (metres) of the surface over the camera; one fades in
     * over the second below that.
     */
    clearOfSurface: 0.1,
    fadesUnderSurface: 0.2,
    /** The most opaque any is; most are much fainter. */
    opacity: 0.65,
    /** Their colour in full day: pale, a little blue-green. */
    colour: [0.78, 0.9, 0.86],
    /** The share of their brightness in full day that they keep with the sun just down, and at night. */
    lightAtSunset: 0.5,
    lightAtNight: 0.15,
  },
} as const;
