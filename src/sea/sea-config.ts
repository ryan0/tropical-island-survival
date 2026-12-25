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

/** One of the breaker's strips (`seaConfig.breaker.strips`). */
export interface BreakerStrip {
  columnsApart: number;
  reachFromLine: number;
  levels: readonly { everyColumn: number; everyRow: number | readonly number[]; within: number }[];
  cloudLevels: readonly { everyCluster: number; within: number }[];
}

/** How the crest is looked for about one of the lines the waves break on (`seaConfig.crestPicture.breaks`). */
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
   * The picture of the breaking wave's front in cross-section, for the breaker's own mesh
   * (breaker-shapes.ts): dots across, one for each place along the front from its foot to its
   * back, and dots down, one for each stage of its breaking from `firstStage` to `lastStage`
   * (wave-timing/timing.glsl says what a stage is).
   */
  breakerShapes: {
    places: 64,
    stages: 96,
    firstStage: -1.4,
    lastStage: 3.8,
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

  /** The breaker's own mesh (breaker.ts). */
  breaker: {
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
   * Shorter swell lines far out, beyond the wave mesh: shaded, not modelled (water.frag.glsl). They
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
     * MOST_SMEARED_OVER dots by SMEAR_COPYS_DOT asks for (water.frag.glsl).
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
  underWater: {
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
