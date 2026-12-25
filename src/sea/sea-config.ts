// Distances are metres, times seconds, angles radians.

/** One family of swell lines shaded on the open sea, as rings round the island. */
export interface OpenSeaLines {
  /** Radians a second: the period is a full turn divided by this. */
  frequency: number;
  /** How many crests fit round the island; the sign is the way the pattern turns. */
  crests: number;
  phase: number;
  /** How strongly the lines show. */
  amplitude: number;
  /** How quickly the family swells and fades. */
  setPace: number;
  /** An offset that makes the lines differ from family to family. */
  variety: number;
}

/** One swell arriving from the open sea. */
export interface Swell {
  /** Seconds from one crest to the next. */
  period: number;
  /** The way it travels, as (x, z) of length 1: (0, -1) is northwards, from the south. */
  towards: readonly [number, number];
  /**
   * How high the waves of its biggest sets are on an ordinary day, trough to crest, in water 6 m
   * deep (metres). They grow by a quarter before they break. The side of the atoll that faces the
   * swell gets all of it, the lee about a third (`comesRoundTo` in wave-timing/timing.glsl).
   */
  size: number;
  /** An offset that gives the swell its own sets, and its waves their own peaks along the crest. */
  variety: number;
  /** How high its waves run up the beach, in metres for each metre of their size. */
  runUp: number;
  /** 1: its waves throw a lip where the floor rises abruptly. 0: they always crumble. */
  canPlunge: 0 | 1;
}

export const seaConfig = {
  /** Height of the still sea surface. */
  level: 0,

  /**
   * The swells the wave model draws. First the groundswell, from storms far to the south-west: a
   * wave every eleven seconds, in sets of four or five (wave-timing/timing.glsl). It comes in at a
   * slant to the reef off home, so that each wave breaks along its length and not all at once. Then
   * the windswell, which the wind here raises: shorter and quicker, from the south-east, never
   * throwing a lip. How big each is from one hour to the next is sea-state.ts's.
   */
  swells: [
    { period: 11, towards: [0.423, -0.906], size: 1.7, variety: 0.0, runUp: 0.26, canPlunge: 1 },
    { period: 6.2, towards: [-0.602, -0.799], size: 0.4, variety: 2.1, runUp: 0.42, canPlunge: 0 },
  ] satisfies Swell[],

  /**
   * How big the two swells are, as shares of their usual size (sea-state.ts).
   *
   * The groundswell goes through its spells, [how big, for how many seconds], whatever the wind
   * does: a swell comes in, stands for a while and dies away.
   *
   * The windswell follows the wind (0 to 1): as big as the wind is over the usual breeze, but never
   * less than `neverLess`, and slowly, for a sea takes time to get up and longer to lie down.
   */
  swellStrengths: {
    groundswell: {
      spells: [
        [1, 260],
        [1.3, 200],
        [0.9, 180],
        [0.65, 160],
        [1.1, 200],
      ] as [number, number][],
      secondsToChange: 150,
      secondsToChangeWhenChosen: 6,
      whenClockIsStopped: 1,
    },
    windswell: { neverLess: 0.25, secondsToChange: 60 },
  },

  /**
   * The chop: the waves the wind raises here (chop.ts). With only the ripples to rise with it, a wind
   * made the sea coarser and no rougher: it lay as flat in a gale as in a breeze.
   */
  chop: {
    /**
     * Its trains, the longest first: each one's `length` (m); how far off the wind's way it goes
     * (radians); how much of its height it has behind the reef, where the wind has little sea to
     * raise it on, and how much in the lagoon, where it has two hundred metres; and how near the
     * eye it must be to be drawn (m), which goes by how far apart the corners of the sea's mesh are
     * there (water-config.ts).
     */
    trains: [
      { length: 34, offWind: 0.16, sheltered: 0.2, inLagoon: 0, shownWithin: 800 },
      { length: 24.5, offWind: -0.44, sheltered: 0.3, inLagoon: 0, shownWithin: 600 },
      { length: 17.7, offWind: 0.58, sheltered: 0.45, inLagoon: 0, shownWithin: 320 },
      { length: 12.9, offWind: -0.14, sheltered: 0.65, inLagoon: 0, shownWithin: 220 },
      { length: 9.4, offWind: 0.79, sheltered: 0.8, inLagoon: 0, shownWithin: 130 },
      { length: 6.9, offWind: -0.72, sheltered: 1, inLagoon: 0.08, shownWithin: 60 },
      { length: 5.1, offWind: 0.31, sheltered: 1, inLagoon: 0.35, shownWithin: 40 },
      { length: 3.8, offWind: -0.98, sheltered: 1, inLagoon: 0.95, shownWithin: 28 },
    ],
    /** How steeply each train may rise (its height above the still sea, over its length by a full turn). */
    steepness: { inLightAir: 0.04, inFullWind: 0.12 },
    /** The length (m) past which a wind has not yet raised any: so much, and more by a power of the wind. */
    longest: { inACalm: 4, more: 30, byWind: 0.9 },
    /** In a calm there is none: it has come by this wind. */
    noneBelowWind: 0.15,
    /** Seconds in which it follows the wind from none to full. */
    secondsToChange: 45,
    /** No crest is straight: they are bent by so many metres, over so many (as angles to the metre). */
    bentBy: 5,
    bends: [0.031, 0.023] as const,
    bendsFrom: [0.4, 2.1] as const,
    /** A wave's crest is narrow and high and its trough broad and shallow: by this much of its second harmonic. */
    peaked: 0.25,
    /** And its front is steeper than its back: by this much of the same harmonic, a quarter of a wave on. */
    leans: 0.14,
    /**
     * Where crests meet the water heaps up higher than the sum of them, and where troughs meet it lies
     * flatter: by this share for each typical height it stands over the still sea, up to so many.
     */
    heapsUp: { by: 0.13, within: 3 },
    /** Its troughs take away at most this share of the water that the swell has left over the floor. */
    troughsTake: 0.35,
  },

  /**
   * The ground's height as a picture, which the water's shader can read in place of the island's
   * formula (floor-height-picture.ts): the square it covers, centred on the atoll and reaching past
   * the wave mesh on every side, and its dots across, half a metre each.
   */
  floorHeightPicture: { span: 1024, size: 2048 },

  /**
   * The shore in each direction from the centre, as a picture one dot high, which the water's
   * shader reads in place of the shore's formula (shore-round-picture.ts): its dots across, and
   * the radius its shoreline is measured from (about the atoll's own, so that the numbers kept
   * are small).
   */
  shoreRoundPicture: { size: 4096, radiusKeptFrom: 150 },

  /**
   * The ground's height with its steep places filled in, so that it nowhere falls faster than
   * `fallsNoFasterThan` (metres to the metre): made from the floor's height picture, over the
   * same ground, with `dotsOfFloorHeight` of that picture's dots to each of its own each way
   * (gentle-floor-picture.ts, which says what it is for). Ground higher than `noHigherThan` over
   * the still sea counts as that high: or every hill would cast its slope out over the sea. The
   * filling in is done in rounds, each reaching `jumps` dots from a dot to its eight neighbours:
   * together they reach as far as any ground can matter.
   */
  gentleFloorPicture: {
    dotsOfFloorHeight: 2,
    fallsNoFasterThan: 0.25,
    noHigherThan: 0.8,
    jumps: [8, 4, 2, 1],
  },

  /**
   * The sea floor as the waves know it: a picture of its depth, and of how long each swell takes to
   * reach every spot of it (sea-floor-pictures.ts).
   */
  floorPicture: {
    /** Metres across, centred on the atoll: it reaches past the wave mesh on every side. */
    span: 1024,
    /** Dots across: 2 m each. */
    size: 512,
    /**
     * The depth is averaged over this many dots each way, 10 m in all: a wave feels the floor over
     * some metres, not each spur and groove of the fore reef, which would break it raggedly.
     */
    smoothedOver: 2,
    /**
     * A reef's edge has points and bays, and over them a swell's crests bend: each wave breaks at the
     * points first and runs along the reef towards the bays. (Left straight, two hundred metres of
     * crest came down within a second.) In the middle of a bay the swell is `secondsLate`: it falls
     * behind as it comes in over the outer slope, from `outside[0]` metres outside the line its waves
     * break on to `outside[1]`, and stays as late from there on in. There are about so many bays
     * round the atoll, and they are `uneven`: drawn out here and drawn together there. Where they lie
     * (`turned`, radians: the bays, and their unevenness) was searched for, so that of the reef off
     * home the least comes down all at once. (How late says how slowly a break runs along its crest, and so how round
     * a heavy wave's tube is from its open end: at 2.4 s that was a long flat slit. Beyond 3.4 it gained nothing.)
     *
     * All that is for a reef that faces the swell. Where a swell runs along a reef or comes round into its lee, its
     * crests stand square to the edge as it is, and made late in one bay and not in the next they folded back on
     * themselves in deep water. `whereFacing`: how squarely the reef must face a swell for its bays to count at
     * all, and for them to count whole (1 is head on, 0 along the reef).
     */
    bays: {
      secondsLate: 3.4,
      outside: [95, 15],
      roundTheAtoll: 15,
      uneven: 1.4,
      turned: [2.62, 4.19],
      whereFacing: [0.1, 0.6],
    },
    /**
     * A crest is a smooth line: when a swell gets to a spot is averaged over so many metres each way for every
     * second of its period, so many `times` over (which weighs the near far more than the far).
     */
    crestsRounded: { metresASecond: 0.55, times: 3 },
    /** Times before and after a crossing are kept up to this many seconds. */
    longestKept: 30,
    /**
     * Beside a passage a broken wave's white water works its way along the crest into the wave there, which would not
     * break by itself: the seconds since it broke fall away by so many for each metre along the crest, from no more
     * than `from`. (Fewer, and white water ran on over the deep passage; more, and the wave had a step in it.)
     */
    whiteSpreads: { secondsAMetre: 0.35, from: 7 },
    /** Then the times since the crossings are averaged over so many dots each way, so many times over. */
    crossingsEvened: { dotsEachWay: 2, times: 2 },
  },

  /**
   * The picture of the ripples the wind raises (ripples-picture.ts). `crestsAcross`: the longest and
   * the shortest trains, in crests to the picture's width. `runWithWind`: how closely they keep to the
   * wind's way (0: as many against it as with it). `shorterAreLower`: a train's height falls with its
   * length by this power of it; 2 has every length as steep as the next, and more leaves the short
   * ones lower, for as steep as the long they stood like grain. `slopesHeld`: the steepest slope it
   * holds, against the typical one.
   */
  ripplesPicture: {
    size: 512,
    crestsAcross: [5, 90],
    runWithWind: 3,
    shorterAreLower: 2.2,
    slopesHeld: 2.8,
    mostAnisotropy: 4,
  },

  /**
   * On a wave all ripples are read so much further out for each metre the water stands higher. At one
   * they would be as long up an upright face as on the level; the less, the more they are drawn out
   * up it, as the water is.
   */
  ripplesClimb: 0.6,

  /**
   * The picture of the foam lying on the sea (foam-picture.ts): a strip that follows the ocean
   * beach. It holds a stretch of the shore `along` metres long (as measured about where the waves
   * break: `timesRound` such stretches make up the whole way round the atoll), from `upBeach`
   * metres up the beach, `across` metres outwards, at so many `dots`, along and across.
   */
  foamPicture: {
    dots: [768, 432],
    along: 512,
    timesRound: 4,
    across: 215,
    upBeach: 6,
    /** The longest a step may be, in seconds: after longer than that the foam starts afresh. */
    longestStep: 0.5,
    /**
     * It is a third as many dots as a phone's screen, each of them asked for the waves: so while none of it is in view it is
     * drawn again only after so many seconds, and where the nearest in view lies `beyond` so many metres, after so many.
     */
    drawnAgainAfter: { unseen: 0.1, farOff: { beyond: 42, seconds: 0.03 } },
  },

  /**
   * Shorter swell lines far out, beyond the wave mesh: shaded, not modelled (water-colour/swell-lines.glsl). They
   * give the open sea its variety of period and height.
   */
  openSeaLines: [
    { frequency: 1.21, crests: 5, phase: 0.0, amplitude: 0.46, setPace: 0.09, variety: 0.0 },
    { frequency: 1.61, crests: -7, phase: 2.1, amplitude: 0.13, setPace: 0.117, variety: 2.1 },
    { frequency: 0.885, crests: 3, phase: 4.2, amplitude: 0.3, setPace: 0.144, variety: 4.2 },
  ] satisfies OpenSeaLines[],

  /**
   * About where the swell breaks, on the upper fore reef: metres off the beach, along the reef
   * (island-shape/shore.glsl). The spray looks for breaking waves round it.
   * (Where a wave really breaks is the sea floor's to say: sea-floor-pictures.ts.)
   */
  reefBreak: 150,

  /**
   * About where what is left of it breaks again, on the sand: metres off the beach. Where a wave
   * really does is by its own height (wave-timing/wave-shape.glsl).
   */
  shoreBreak: 8,

  /** Out at sea a longer, slower swell that the reef's wave model does not carry: its height. */
  longSwell: 0.5,

  /**
   * The wake of someone wading or swimming (wake.ts; its shape is shaders/shared/wake-shape.glsl).
   * A step is counted at every `stride` metres he moves through water, give or take
   * `strideUneven` of it (the newest takes the oldest's place among `steps`), in water deeper than
   * the first of `fromDepth` and at its full strength from the second (m); and at its full
   * strength from `fullAtSpeed` metres a second. He never goes quite straight: each step's
   * heading is off by up to `headingUneven` radians.
   */
  wake: {
    steps: 6,
    stride: 0.9,
    strideUneven: 0.3,
    fromDepth: [0.05, 0.4],
    fullAtSpeed: 1.4,
    headingUneven: 0.05,
    /** Nothing is left to be seen of a step after so many seconds: no less than WAKE_LASTS in wake-shape.glsl. */
    goneAfter: 2,
  },

  /** How far the eye can see in air, as the fog's near and far distances. */
  fogInAir: [220, 2600],

  /**
   * The picture of what is under the sea, which the sea's surface reads (under-water-picture.ts).
   */
  underWaterPicture: {
    /**
     * Its size as a share of the screen's, each way. Larger is sharper under shallow water (the
     * net of light most of all) and dearer: every dot of it is a dot of the scene coloured again.
     */
    shareOfScreen: 0.5,
    /**
     * How many samples each of its dots gathers, for the edges of what is drawn into it. With one,
     * a coral or a fish smaller than a dot was there in one frame and gone in the next. With two they
     * blink no more than with four, by count (tools/look/blinks.ts).
     */
    samples: 2,
    /**
     * How many smaller copies of it are ever read, each half as large as the last: the smallest is the one next softer than
     * MOST_SMEARED_OVER dots by SMEAR_COPYS_DOT asks for (water-colour/what-is-behind.glsl).
     */
    copiesRead: 3,
    /**
     * A thing whose lowest point is this far above the still sea (m) is never drawn into it: no
     * wave stands so high where anything stands. Within the island's outer shore, where the land
     * and the lagoon lie, it is the second, for a thing that stands on the ground (a palm, a
     * bush, a stone): the swash runs less than that up the ocean beaches and the lagoon's chop
     * stands lower. (Until that was told apart, every square of palms and bushes with one foot lower
     * than a man's chest was drawn into the picture whole: a fifth of a frame's triangles,
     * looking inland from a beach. The ground itself is another matter: all of it near the
     * sea is drawn into the picture, however high, since the surface, reading the picture a
     * little to one side of itself, must find there that the beach beside it is out of the
     * sea. With the beach left out, it found the deep, and drew a dark band along the shore.)
     */
    clearOfTheSea: { offshore: 3.2, withinOuterShore: 0.5 },
    /**
     * And what lies this far under the still sea (m) is drawn into it alone, while the eye is
     * above the sea: the sea's surface is never so low, so on the screen the surface always hides
     * it, and drawing it there too was work thrown away (the ground's colouring most of all,
     * worked out for every dot of the screen the water then covered). The lowest troughs, by
     * the program's wave model over a minute of the largest swell in a full wind, are 0.35 m in the
     * lagoon (at the inlet), 0.98 m behind the reef's crest and 1.78 m outside it.
     */
    alwaysUnderSea: { inLagoon: 0.45, behindReef: 1.05, outsideReef: 2.1 },
    /**
     * Under all of that, this far under the still sea (m), lies a level sheet as wide as this
     * each way from the eye (m), on which the screen shows the picture itself: the sea's sheets
     * do not everywhere quite meet, and through a crack between two of them a hair's breadth
     * wide the floor used to show, drawn straight. With the floor left out, the sky showed
     * through instead, as a dark thread across the far water. (It reaches less far than the far
     * sea's own sheet does, water-config.ts: past the sea's edge it showed as a dark line along
     * the horizon.)
     */
    backing: { under: 2.2, reach: 2500 },
  },
} as const;
