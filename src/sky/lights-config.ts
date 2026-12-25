// Distances are metres. Colours are 0xRRGGBB, or red, green, blue from 0 to 1 where they may go past 1.

export const lightsConfig = {
  shadows: {
    /** Dots along each side of the shadow map. */
    mapSize: 2048,
    bias: -0.0004,
    /** Half the box's width at each size, smallest first. */
    boxHalfWidths: [48, 72, 108, 162, 243],
    /** On foot the box is the smallest; every metre of camera height adds this much to the half-width wanted. */
    halfWidthAtGround: 48,
    halfWidthPerMetreOfHeight: 0.9,
    /** The camera's height may pass a boundary by this much before the box changes size, so it does not flip back and forth. */
    sizeSlack: 6,
    /** The box sits ahead of the camera, no further than this share of its half-width. */
    furthestAheadShare: 0.6,
    /** Looking up to this far below the horizon, the view never meets the ground. */
    lookDownLimit: -0.02,
    /** How far ahead when the view never meets the ground. */
    skyReach: 1e9,
    /** Looking straight up or down has no direction along the ground. */
    flatLookLimit: 1e-4,
    /** The box moves in steps of this many dots, so shadows never shimmer. */
    stepInDots: 109,
    /** The shadow camera sits this far behind the box's middle: a multiple of the half-width, plus a distance. */
    reachPerHalfWidth: 1.3,
    reachExtra: 160,
    /** Lifts a surface by this many dots, enough to stop it shading itself. */
    normalBiasInDots: 2.5,
    /** The sun straight overhead has no sideways direction; this is used instead. */
    overheadRight: [1, 0, 0],
    overheadLimit: 1e-6,
    /** The map is redrawn when the box has moved further than this (squared). */
    moveThresholdSquared: 1e-4,
    /**
     * And when the sun has turned this far (radians): a third of a degree, over which the shadows go by
     * degrees from the drawing before to the new one (creeping-shadows.ts). (It was a twelfth of a degree,
     * `turnsBetweenOnceWas`, which a ten-minute day's sun turns through four to seven times a second:
     * and each redrawing draws every palm and bush near by again, half as much again as a whole
     * frame draws. On Ryan's phone the frame rate "almost cycled" between 50 and 60 in the water,
     * where a frame has least to spare. The old figure is kept for the debug panel's switch, to
     * compare the two.)
     */
    turnsBetween: 0.00583,
    turnsBetweenOnceWas: 0.00141,
    /** A lamp found so many times that far from where the shadows were drawn for has leapt, and they leap with it. */
    leapsAfterTurns: 4,
    /** When the box must move, the shadows go what is left of the way to the latest drawing in at most so many frames. */
    hurriedInFrames: 14,
    /** The box is placed afresh when the sun has turned this far since it was (radians): its dots are laid for the sun as it was then. */
    leansNoFurther: 0.06,
    /** How high most of the ground stands that shadows fall on. */
    groundLevel: 1.2,
    /** A sun lower than this (radians) is taken to shine on ground tipped towards it until its rays meet it so steeply. */
    raysMeetGroundAt: 0.14,
  },

  hemisphere: {
    /** Light from the sky, red, green, blue, with the sun low and by day. */
    skyInLowSun: [0.68, 0.7, 0.8],
    skyByDay: [0.78, 0.9, 1.06],
    /** Light bounced up off the sand, with the sun low and by day. */
    groundInLowSun: [0.6, 0.5, 0.4],
    groundByDay: [0.86, 0.78, 0.6],
    /**
     * And at night, from the sky and off the sand: both cold. (With the low sun's colours kept on
     * through the night, the undersides of leaves and the grass glowed warm in the dark.)
     */
    skyAtNight: [0.62, 0.76, 1.25],
    groundAtNight: [0.34, 0.42, 0.7],
    base: 0.15,
    dayShare: 0.36,
    nightDimming: 0.85,
    dayFloor: 0.6,
    dayRange: 0.4,
    /** The glow of the whole evening sky. */
    eveningGlow: 0.22,
    /** A cloud across the sun dims it by up to this much. */
    cloudFloor: 0.84,
    cloudRange: 0.16,
  },

  sun: {
    base: 0.5,
    dayRange: 0.8,
    /** A low sun strikes flat ground at a shallow angle, so it is made stronger, as an eye adapts. */
    lowSunBoost: 1.2,
    /** The boost is gone by the time the sun is this high (radians), and full at the lower one. */
    boostFullElevation: 0.08,
    boostGoneElevation: 0.55,
    /** The sun fades in over the first part of its climb. */
    fadeInSlope: 6,
    fadeInOffset: 0.6,
    /** A cloud across the sun leaves at least this much. */
    cloudFloor: 0.22,
    cloudRange: 0.78,
    /** Below this strength the lamp throws no shadow worth redrawing. */
    shadowsAbove: 0.02,
  },

  moon: {
    colour: 0x8fa8ff,
    /** Its strength at full night, high in the sky. */
    strengthAtNight: 0.5,
    /** It begins to shine when night is this far come (0 day, 1 night): the sun's light has gone by then. */
    shinesFromNight: 0.5,
    /** It is at full strength from this high up (its direction's height, 0 at the horizon to 1 overhead). */
    fullStrengthAbove: 0.25,
  },
} as const;
