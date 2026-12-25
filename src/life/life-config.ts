// Distances are metres, times seconds, angles radians. A pair is a range: lowest, highest.
// Ground heights are measured from still sea level, so a negative one is a depth of water.
// Hues, saturations and lightnesses run from 0 to 1.

export const lifeConfig = {
  /** The white terns and black noddies that fly over the home islet and the water by it. */
  seaBirds: {
    /** White terns go two and two; noddies each by itself. */
    pairsOfTerns: 2,
    noddies: 4,
    size: [0.94, 1.08],
    /** Each flies a figure of eight. Where its middle lies, from the middle of the home islet (m). */
    centreX: [-30, 30],
    centreZ: [18, 52],
    /** How far the figure reaches to each side of its middle, and how far it is pulled out of true (m). */
    reachX: [30, 48],
    reachZ: [11, 20],
    bulge: [-12, 12],
    /** How fast it flies (m/s), and how high over the sea where no tree stands in its way (m). */
    speed: [6, 8],
    height: [5.5, 14],
    /** How far it wanders above and below that height. */
    drift: 1.6,
    /** It passes so far over the highest leaves, and climbs to that and comes down again so steeply (metres a metre). */
    clearOfTrees: 3,
    climbs: 0.28,
    /** The other of a pair: how far behind it round the figure (radians), beside it and above it (m). */
    mate: { behind: 0.035, beside: 1.1, above: 0.7 },
    /** It leans so much more into a turn than balances it, and no further than this (radians). */
    leansBy: 1.5,
    steepestBank: 0.85,
    /** Radians a second of its wing beat. */
    wingPace: [15, 20],
    /**
     * How it holds its wings (radians): the arm's angle over level, the hand's over the arm's, and
     * how far back the hand is swept. Beating, they swing so far to each side of their middle, the
     * hand after the arm; the body rises as they go down (m).
     */
    wings: {
      glide: { arm: 0.16, hand: -0.24, sweep: 0.15 },
      beat: {
        arm: 0.62,
        armMiddle: 0.16,
        hand: 0.5,
        handMiddle: -0.12,
        handLags: 1.3,
        sweep: 0.4,
        bodyRises: 0.03,
      },
    },
    /**
     * The night, which it spends by the heart of a palm that stands so far from a point of its figure (m, level)
     * and whose heart is at least so high (m).
     */
    roost: {
      fromFigure: [13, 34],
      lowestHeart: 7,
      /** Turning right about to get there counts as so many metres more. */
      turningCounts: 9,
      /** Its perch: so far from the middle of the heart, and over it (m). */
      besideHeart: 0.28,
      aboveHeart: 0.2,
      /** Each goes home as the daylight falls below its own share of these, and out again as it comes back. */
      belowDaylight: [0.06, 0.45],
      /** How fast it covers the ground on its way in; its way out takes so much longer. */
      metresASecond: 4.2,
      longerOut: 1.15,
      /** How fast it still goes as it lands, and as it leaps (m/s). */
      landsAt: 0.7,
      leapsAt: 1.5,
      /** How steeply a bird would climb that beats its wings as one does over its perch. */
      beatsAtPerch: 0.4,
      /** Nose up as it lands, and on its perch (radians). */
      flare: 0.7,
      sits: 0.32,
      /** For how long, to or from its perch, it is so; how long its wings take to fold; how long the lean of its figure's turn lasts (s). */
      flaresFor: 0.9,
      foldsIn: 0.5,
      /** So long after it has landed it has turned to face the way it will leave (s). */
      turnedAfter: 3,
      levelsIn: 1.2,
    },
    /** How much of the light on one side of a wing shows on the other. */
    lightThroughWings: [0.64, 0.72, 0.86],
    /** Its shadow on the land: none by a lamp lower than so (the up part of the way to it), nor on ground so near the sea. */
    shadow: {
      cardAcross: 1.3,
      aboveGround: 0.012,
      lowestLamp: 0.2,
      lowestGround: 0.35,
      /** Where it is first looked for: about as high as the beach (m). */
      beachHeight: 1.2,
      /** How wide the sun is, or the moon (radians). */
      sunAcross: 0.0093,
    },
  },

  /**
   * How far off a fish is drawn for an eye above the sea: this far, and so much further for each
   * metre the eye is up. (A fish is a hand long and the reef's are a finger: from the island's
   * middle, all those within `shownWithin` were some 40 thousand triangles to a frame, each less
   * than a dot and under a surface that at that slant shows the sky.)
   */
  fishSeenFromAbove: { within: 20, furtherForEachMetreUp: 10 },

  fish: {
    /** Under water they are drawn within this of the eye: the blue has nearly all of a fish by then. */
    shownWithin: 45,
    length: [0.25, 0.4],
    /** Radians a second round its place in the school; half of them circle the other way. */
    circlingPace: [0.25, 0.55],
    /** Each fish's own multiple of that pace. */
    paceVariation: [0.7, 1.3],
    /** A fish swims between this far above the ground and this far below the surface. */
    clearOfGround: 0.2,
    /** The eye keeps so much water round it, however it swims at them (m). */
    partsRound: 0.6,
    belowSurface: -0.25,
    /** Ground higher than this is too shallow to swim over. */
    shallowestGround: -0.7,

    /** Schools that mill about one spot. The first is by the pier. */
    homeSchools: {
      count: 3,
      fishInEach: 30,
      /** How far from the middle of the home islet a school may settle. */
      reachFromHome: 70,
      /** How far the school wanders from its spot, and how fast (radians a second). */
      wander: 2.5,
      wanderPaceX: 0.15,
      wanderPaceZ: 0.11,
      /** How far from the middle of the school a fish circles. */
      circle: [0.8, 4],
      deepestGround: -3,
    },
    /** Small parties that travel wide loops through the lagoon, so fish pass almost anywhere. */
    roamingParties: {
      count: 10,
      fishInEach: 8,
      reachFromHome: 130,
      /** The widest loop tried; each one that leaves the water is followed by a narrower. */
      widestLoop: 42,
      narrowestLoop: 4,
      narrowingStep: 0.8,
      /** A loop's two half-widths, as shares of the width being tried. */
      loopShare: [0.7, 1],
      /** Metres a second round the loop. */
      speed: [0.5, 0.9],
      /** The pace across the loop as a share of the pace along it, so the loop never repeats. */
      crossPaceShare: [0.6, 0.9],
      /** The ground all the way round a loop must lie between these. */
      loopGround: [-6, -0.9],
      circle: [0.4, 1.6],
      deepestGround: -7,
    },
    /** Where the school by the pier may settle: to each side of it, and past its far end. */
    byThePier: {
      toEachSide: 7,
      fromShareOfLength: 0.6,
      pastTheEnd: 8,
      ground: [-2.6, -1.0],
      tries: 3000,
    },
    /** Ground a school or a party may settle over. */
    settlingGround: [-2.6, -1.2],
    settlingTries: 5000,
  },

  reefFish: {
    /** Only a head wider than this has fish of its own. */
    smallestHead: 1.7,
    /** No fish swims higher than this, so none breaks the surface over a head. */
    highest: -0.15,
    /** The eye keeps so much water round it, however it and a butterflyfish swim at one another (m). */
    partsRound: 0.8,
    /** The fish of a head are drawn only when the head is within this distance of the camera. */
    shownWithin: 70,
    /** A cloud of chromis: small fish that hang over a great coral, and draw down into it when they are frightened. */
    cloud: {
      /** So many over the smallest head that has fish, and so many more for each metre it is wider, to at most. */
      fish: { least: 18, forEachMetre: 22, most: 84 },
      /** Over a thicket of staghorn or a stand of tables: so many. */
      overThicket: [14, 28],
      /** How far off a cloud is drawn from under water, and from over the sea, whose ripples hide what is so small. */
      shownWithin: 28,
      shownFromAboveWithin: 13,
      /** No more than this many are drawn at once in each of their two shapes. */
      mostShown: 700,
      /** Within this it is drawn with every fin; a fish as long as a finger is a few dots across from there on. */
      finelyWithin: 4.5,
      length: [0.075, 0.125],
      /** How far out from the coral's middle a fish keeps, as a share of the coral itself; most hang well over it. */
      keepsOut: [1.12, 1.35],
      /** They hang in knots of about so many, each about so wide to a side (m). */
      inAKnot: 30,
      knotReach: 1.05,
      /** No lower over the floor than this, and no nearer the height no fish goes above (m). */
      overTheFloor: 0.35,
      underTheSurface: 0.2,
      /** How far it strays from its own place (m), and how slowly: radians a second. */
      strays: 0.2,
      strayPace: [0.35, 0.95],
      /** What sets through the water there (m/s, along x and z), which they head into; and how far the swell carries them to and fro. */
      current: [-0.16, 0.1],
      /** How much of its own straying shows in the way a fish heads: they go sideways and backwards, too, on their side fins. */
      turnsTo: 0.45,
      surge: 0.13,
      /** One nearer than this to the eye slips back to its coral, wholly at the nearer figure (m): so far (m), and no nearer the coral than this. */
      shyFrom: 1.7,
      shyWithin: 0.6,
      hidesAt: 1.04,
      shyReach: 0.45,
      /** The eye keeps so much water round it, however it swims at them (m). */
      partsRound: 0.42,
    },
  },

  crabs: {
    count: 8,
    /** They live on the sand just above the water, this far at most from the middle of home. */
    reachFromHome: 75,
    startingGround: [0.15, 0.9],
    walkableGround: [0.1, 0.95],
    startingTries: 20000,
    /** What its paint is multiplied by: some are greyer than others, and some darker. */
    hue: [0.07, 0.12],
    saturation: [0.05, 0.22],
    lightness: [0.72, 0.98],
    /** A body no wider than a child's palm: beyond this it is a dot or two of a phone's screen. */
    seenWithin: 40,
    /** Within this it is drawn with every joint and finger; from there on it is a dozen dots across. */
    finelyWithin: 6,
    /** A crab runs from the player inside this distance. */
    fleeWithin: 4,
    fleeSpeed: 2.4,
    scuttleSpeed: 0.7,
    /** It scuttles for a while, rests for a while, and rests again when it meets water or grass. */
    scuttleSeconds: [0.3, 0.9],
    restSeconds: [0.8, 3],
    restWhenBlockedSeconds: [0.5, 1.5],
    firstRestSeconds: [0, 2],
    /** How fast it comes to its pace and to rest, and turns to the way it goes (shares a second). */
    quickens: 14,
    turns: 9,
    /**
     * Its step: how far a foot swings to each side of where it rests, how high it is lifted and
     * how far the body rises and falls (m); and how many steps a second it takes, standing start
     * and for each metre a second.
     */
    step: { swing: 0.021, lift: 0.016, sway: 0.0022, rate: 4, ratePerSpeed: 2.6 },
  },

  turtle: {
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
  },

  butterflies: {
    count: 14,
    lowestGround: 1.9,
    reachFromHome: 50,
    tries: 3000,
    /** Which kinds, by number (butterfly-picture.ts): the blue moon most often, as on most atolls. */
    kinds: [0, 1, 2, 0, 3],
    /** How far one wing of each kind reaches (m). */
    wing: [0.048, 0.056, 0.032, 0.021],
    /** Each one's own multiple of the pace it wanders at. */
    paceVariation: [0.6, 1.2],
    /** It flies over scrub from so far beside it (m): what has leaves lower than this over the ground. */
    roundScrub: 0.6,
    scrubBeginsBelow: 1.2,
    /** It flies between this far above the ground, or the scrub, and that much higher again. */
    lowestFlight: 0.5,
    climb: [0.3, 1.4],
    /** Radians a second of the wing beat. */
    wingPace: [22, 32],
    /** One after another they go down into the scrub for the night as the daylight falls to between these (0 night, 1 full day), */
    downAtDaylight: [0.12, 0.42],
    /** each while so much more of it goes; and they come up so in the morning. */
    goesDownOver: 0.16,
  },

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
