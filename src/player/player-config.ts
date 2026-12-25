// Distances are metres, times seconds, angles radians. A pair is a range: lowest, highest.
// Ground heights are measured from still sea level, so a negative one is a depth of water.
// The view's yaw is 0 facing north (towards -z) and grows turning left; its pitch is up.

export const playerConfig = {
  start: {
    /** On the ocean beach in front of home: inlandOfBeach in from where it reaches beachHeight. */
    x: 3,
    beachHeight: 1.0,
    inlandOfBeach: 1.5,
    /** The eye starts here and settles to its height while the fly-in hides it. */
    eyeHeight: 3,
    /** Looking south-west, out to sea. */
    yaw: Math.PI - 0.75,
    pitch: -0.02,
  },

  /** The player cannot go further than this from the atoll's centre. */
  farthestFromCentre: 620,
  /** How quickly the eye follows the ground and the water: the larger, the more closely. */
  eyeFollowRate: 7,

  /** Flying, switched on in the debug panel: for looking at the scene from anywhere. */
  flying: {
    /** Metres a second close to the ground or the sea, and how much faster for each metre above it. */
    speed: 6,
    speedPerMetreOfHeight: 0.35,
    /** The eye comes no nearer the ground or the sea floor than this, and goes no higher than `highest`. */
    lowestAboveGround: 0.4,
    highest: 400,
    farthestFromCentre: 1200,
    /** How many times as fast it flies while Shift is held, or with the `fast` button on. */
    hurry: 4,
    /**
     * The mouse wheel sets the pace, for a close look or a long way to go: each notch of the wheel
     * multiplies it by `perWheelNotch`, between `slowest` and `fastest` times the usual speed.
     */
    pace: { perWheelNotch: 1.25, slowest: 0.1, fastest: 8 },
  },

  /**
   * The player's body, as far as anything yet shows of it: his shadow (body.ts). The top of his
   * head stands `headOverEye` over his eye. Afloat he lies nearly level, `afloatLong` from head
   * to foot, his feet trailing `feetUnder` deeper than his head.
   */
  body: { headOverEye: 0.12, afloatLong: 1.6, feetUnder: 0.35 },

  walking: {
    speed: 6.5,
    eyeHeight: 1.7,
    /**
     * How far the eye bobs with each step, and how fast: radians a second at the walking pace
     * (a slower pace takes slower steps of the same length).
     */
    bob: 0.035,
    stepRate: 9,
  },

  /**
   * The pace through water goes by the water's depth, by one rule from the beach to the deep, so
   * that it never jumps: the walking pace at the water's edge, `kneeDeepSpeed` where the water
   * is `kneeDeep`, the swimmer's pace where swimming begins, each joined to the next by a
   * straight line. (Ryan, 26 November 2026: moving through water in a full screen turned his
   * stomach, and a slower wade took most of that away; "the occasional sudden jump in speed
   * from walking/wading/swimming can be jarring".) And the water carries a wader: his step bobs
   * the eye less the deeper he stands, `bobChestDeep` of a walker's where swimming begins.
   */
  wading: { kneeDeep: 0.4, kneeDeepSpeed: 4.2, bobChestDeep: 0.5 },
  /**
   * No wave goes over the eye of a wader, or of a swimmer who has not dived: the water lifts him,
   * and he sees it coming. The eye makes for `over` metres above the water that is there now, or
   * will be in `seenComing` seconds (a breaking wave's lip is about that far ahead of its crest),
   * and is never nearer to it than `nearest`. (A wader's eye stood where it was: for half a second
   * each wave went through his head, as a torn sheet of water.)
   */
  liftedByWaves: { over: 0.2, seenComing: 0.35, nearest: 0.1 },
  /**
   * The player's pace follows that rule this slowly: the share of the way a second, at first.
   * Half a second sees a change of pace through.
   */
  paceFollows: 4,

  swimming: {
    /** Over ground lower than this the player swims. */
    below: -1.2,
    /**
     * The pace with the head up, which is a wader's at his deepest, and the pace dived, which is
     * quicker: the swimmer is dived once his eye is `divedBy` under the still sea.
     */
    speed: 2,
    divedSpeed: 3,
    divedBy: 0.3,
    /** The bob of the step keeps this slower time while swimming. */
    strokeRate: 4,
    /** Eye heights: at the surface, and the nearest a dive comes to the sea floor. */
    surfaceEyeHeight: 0.5,
    aboveSeaFloor: 0.55,
    /**
     * Over ground as high as the first of these there is no diving, and over ground as low as the
     * second a dive goes all the way down: between them by degrees. (With a dive to be had wherever
     * the player swims, one who looked down as he waded out sank to the water and was stood up
     * again at the next rise of the sand, half a metre down and up within a second.)
     */
    divesOverGround: { none: -1.25, whole: -1.6 },
    /**
     * The waves carry the eye while it is higher than this. It follows the water's height under
     * it `rideFollows` of the way a second, so that a chop does not jolt it.
     */
    ridesWavesAbove: 0.2,
    rideFollows: 3,
    /**
     * The eye rises and falls, floatRate radians a second: by float near the surface, by
     * floatDived once lower than floatsAbove. (Small on purpose: a slow rise and fall of the
     * whole view, a quarter of a time a second, is of all movements the one that most turns a
     * stomach: docs/research/seeing-through-water-from-a-low-eye.md.)
     */
    floatRate: 1.6,
    float: 0.02,
    floatDived: 0.02,
    floatsAbove: 0.3,
    hint: { title: 'Swimming', subtitle: 'look down and push forward to dive', seconds: 5 },
  },

  look: {
    /** Radians the view turns for each pixel the picture is dragged. */
    perPixel: 0.0055,
    /** The furthest the view tips up or down. */
    steepest: 1.2,
    /** Radians a second the left and right arrow keys turn the view. */
    arrowTurnRate: 1.6,
  },

  /** The opening fly-in: from high over the sea down to the player's eye. */
  intro: {
    seconds: 9,
    /** Any press hurries it on, this many times as fast. */
    hurriedPace: 5,
    /** It starts this far west of the player, this high, this far south, looking at lookingAt. */
    fromWest: 150,
    fromHeight: 205,
    fromSouth: 225,
    lookingAt: [0, 0, 25],
    /** It swings up above the straight way down by this much at the middle. */
    lift: 5,
    /** The title fades once this share of the way is done. */
    titleFadesAt: 0.5,
  },

  placeNames: {
    seconds: 4.5,
    campfire: { title: 'Campfire', subtitle: 'warmer after dark', within: 3.2 },
    shelter: { title: 'Shelter', subtitle: 'a roof of fronds', within: 6.5 },
    sandbank: {
      title: 'The Sandbank',
      subtitle: 'you swam all this way',
      within: 19,
      /** Only once out of the water. */
      groundAbove: 0.3,
    },
    /** Swimming at least this far inside the ring of land. */
    lagoon: { title: 'The Lagoon', subtitle: 'still water inside the ring', insideTheLand: 8 },
    /** Swimming at least this far beyond the outer shore. */
    openWater: {
      title: 'Open Water',
      subtitle: 'the atoll looks small from here',
      beyondTheShore: 75,
    },
  },
} as const;
