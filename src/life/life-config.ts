// Distances are metres, times seconds, angles radians. A pair is a range: lowest, highest.
// Ground heights are measured from still sea level, so a negative one is a depth of water.
// Hues, saturations and lightnesses run from 0 to 1.

export const lifeConfig = {
  gulls: {
    count: 7,
    /** Each flies a figure of eight. Where its middle lies, from the middle of the home islet. */
    centreX: [-25, 25],
    centreZ: [-20, 30],
    /** How far the figure reaches to each side of its middle. */
    reachX: [14, 32],
    reachZ: [14, 28],
    /** Radians a second round the figure. Every other gull flies it the other way. */
    pace: [0.1, 0.2],
    height: [14, 38],
    /** How far it drifts above and below that height. */
    drift: 2,
    /** Radians a second of the wing beat. */
    wingPace: [6, 9],
    /** 1 is pure white. */
    whiteness: [0.85, 1],
    /** The most it leans into a turn. */
    steepestBank: 0.6,
  },

  /**
   * How far off a fish is drawn for an eye above the sea: this far, and so much further for each
   * metre the eye is up. (A fish is a hand long and the reef's are a finger: from the island's
   * middle, all those within `shownWithin` were some 40 thousand triangles to a frame, each less
   * than a dot and under a surface that at that slant shows the sky.)
   */
  fishSeenFromAbove: { within: 20, furtherForEachMetreUp: 10 },

  fish: {
    /** How tall the body is for its length; the reef fish are other shapes of the same model. */
    bodyDepth: 0.5,
    length: [0.25, 0.4],
    /** Three kinds, by hue. Most of a school are one kind and the rest the next. */
    hues: [0.08, 0.5, 0.12],
    hueSpread: [-0.03, 0.03],
    shareOfMainKind: 0.7,
    saturation: 0.9,
    lightness: 0.55,
    /** Radians a second round its place in the school; half of them circle the other way. */
    circlingPace: [0.25, 0.55],
    /** Each fish's own multiple of that pace. */
    paceVariation: [0.7, 1.3],
    /** A fish swims between this far above the ground and this far below the surface. */
    clearOfGround: 0.2,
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
    /** The fish of a head are drawn only when the head is within this distance of the camera. */
    shownWithin: 70,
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
    /** How far its scuttle bobs it. */
    bob: 0.003,
  },

  turtle: {
    shell: 0x6b5a33,
    flippers: 0x7f8f55,
    /** It swims a ring round the lagoon: where the ground first drops this low, looking outward. */
    ringGround: -3,
    ringFrom: 40,
    ringTo: 120,
    /** Radians a second round the ring, and where on it the turtle starts. */
    pace: 0.012,
    startsAt: 1.2,
    /** The shell's depth below the water's surface, and how far it rises and falls. */
    depth: 0.5,
    drift: 0.12,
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
    /** It flies between this far above the ground and that much higher again. */
    lowestFlight: 0.5,
    climb: [0.3, 1.4],
    /** Radians a second of the wing beat. */
    wingPace: [22, 32],
    /** They are out only while there is this much daylight (0 night, 1 full day). */
    outAboveDaylight: 0.3,
  },

  fireflies: {
    count: 80,
    /** This many gather round the hut, within this far of it; the rest are over high ground. */
    roundTheHut: 30,
    reachFromHut: 8,
    lowestGround: 1.7,
    reachFromHome: 50,
    tries: 2000,
    heightAboveGround: [0.4, 2],
    size: 0.14,
    colour: 0xd8ff70,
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
