// Distances are metres. Heights are measured from still sea level. Colours are red, green,
// blue from 0 to 1. The home islet is the wide southern one; +z is south, out to the ocean.

export const worldConfig = {
  /** Decides where rocks, plants and animals end up: the same seed is the same island. */
  seed: 1,
  /**
   * The castaway's camp (lean-to, driftwood seats, firewood, the campfire and its ring of stones)
   * is built but left out of the scene for now: the player is to make or mend such things. (Its fire is
   * a lamp at a point, which no Lambert shader here takes any more: core/light-on-corners.ts.)
   */
  hasCamp: false as boolean,

  // Everything placed by hand sits on the home islet and is measured from its ocean beach.
  /** The last high tides leave wrack, shells, coral, sticks and nuts on ocean sand between these heights. */
  tidesLine: [0.72, 1.02],
  landmarks: {
    homeX: 0,
    /** The beach is taken to be where the ground, coming in from the sea, reaches this height. */
    beachHeight: 1.0,
    /** The middle of the islet lies about this far in from the beach. */
    homeInland: 32,
    hutX: -18,
    hutInland: 30,
    fireX: 5,
    fireInland: 5,
    pierX: -12,
    /** The pier leaves the beach a step behind where the ground reaches this height. */
    pierBeachHeight: 0.9,
    pierBehindBeach: 1,
    pierLength: 20,
    /** The lagoon path ends where the ground, going north, drops below this height. */
    lagoonPathEndsAt: 0.7,
    /** The two long stretches of path each go round by this much to one side (m): straight, they read from the air as a road. */
    pathsBendBy: 2.6,
    /** Plants are scattered thickly within the first distance of home, thinning to this share by the second. */
    nearHomeWithin: 70,
    farFromHomeBeyond: 170,
    shareFarFromHome: 0.2,
  },

  /**
   * Where a spot lies on the ring of land, for the plants (islet-zones.ts). The back of each
   * beach, where the plants begin, is where the ground first reaches these heights, looked for
   * from a little beyond the island's edge over this distance in. How hard the sea's salt beats on
   * a shore: where the trade wind blows straight onto the land, this share of what the swell's own
   * shore takes; and this much even in the lee. And the grove of tall trees in the home islet's
   * middle: between these directions from the atoll's centre (degrees: home is at 90, due south,
   * and the grove east of it), at least so far behind each beach, its edge soft over so many
   * metres and wandering in and out by so many.
   */
  isletZones: {
    oceanBeachBack: 1.6,
    lagoonBeachBack: 1.25,
    searchedFromBeyond: 6,
    searchedOver: 130,
    exposureToTheWind: 0.8,
    exposureInTheLee: 0.25,
    grove: {
      fromDirection: 43,
      toDirection: 75,
      behindOceanBeach: 15,
      behindLagoonBeach: 6,
      edge: 3,
      edgeWanders: 2.5,
    },
    /**
     * The stands of palms along the shore and the gaps between them (`palmStand`): so many metres
     * from one stand to the next, broken by patches so far apart; where round the ring they
     * begin (radians); and where the two waves together make a gap and where a full stand.
     */
    palmStands: {
      alongAStand: 43,
      alongAPatch: 17,
      turned: 0.8,
      gapBelow: -0.2,
      standAbove: 0.3,
    },
  },

  /**
   * The picture of noise that the ground's patterns are read from (ground-noise.ts): how many
   * cells of the noise it holds across before it repeats, and how many dots it gives each cell.
   * A pattern read at 0.2 cells a metre repeats every 320 m.
   */
  groundNoise: { period: 64, dotsACell: 8 },

  /**
   * What covers the reef's floor, as a picture the ground's colouring reads in place of the
   * island's formulas (reef-cover-picture.ts): the side of the square it covers, in metres, centred
   * on the atoll (it reaches past the drop-off on every side), and its dots across: a metre each,
   * where the smallest thing in it, a lump of the reef, is some 4 m across. (At half a metre a dot
   * no view was any different to the eye, for four times the memory.)
   */
  reefCoverPicture: { span: 1024, size: 1024 },

  /**
   * The turf's broad patterns as a picture the ground's colouring reads in place of turf.glsl's
   * formulas (turf-picture.ts): the side of the square it covers, in metres,
   * centred on the atoll (all the land lies inside it); its dots across (under a metre each, where
   * the shortest of the patterns' waves is 13 m); and how far either way, in metres, it can keep
   * the wander of the layers' edges (the formula's two waves add up to 0.75).
   */
  turfPicture: { span: 400, size: 512, wanderKept: 1 },

  /**
   * The map of what stands over the ground (tree-cover-map.ts): the side of the square it covers,
   * in metres, centred on the atoll, and its dots across: under a metre each, where the smallest
   * crown it marks is some 3 m across.
   */
  // (a dot is two fifths of a metre: at twice that, a trunk's foot was too small to mark)
  treeCoverMap: { span: 400, size: 1024 },

  /**
   * The pictures of what lies on the ground (ground-tiles/): the share of each its things cover
   * when all of them show, which the ground's colouring goes by where a picture has blurred with
   * distance and it can no longer tell one thing from the next.
   */
  groundTiles: { fullCover: { gravel: 0.66, litter: 0.64, wrack: 0.95, lowPlants: 0.74 } },

  /**
   * The ripples in the sand of a shallow sea floor (sand-ripples.ts): how many metres of floor
   * their picture covers; how many ridges cross it (so they lie span / ridges apart: a hand's
   * breadth, as in the photographs of rippled sand); and how much narrower a crest is than a
   * trough (1 is a plain wave).
   */
  sandRipples: {
    span: 2.4,
    ridges: 27,
    crestSharpness: 1.25,
    /**
     * The ridges' slow wander: of how many waves it is the sum; the most turns one makes across
     * the picture and down it; and how far it carries a ridge from straight, in ridge spacings.
     */
    wander: { waves: 7, mostTurns: [4, 2], farthest: 1.1 },
    /**
     * The extra lengths of ridge let in, each ending in a fork at both ends: how many; how long,
     * as a share of the picture (it must stay under a third: sand-ripples.ts); and how near its
     * end a ridge runs down into the sand, likewise.
     */
    extraRidges: { count: 18, length: [0.08, 0.3], sinksWithin: 0.022 },
  },

  terrain: {
    /** The square of ground drawn, and the squares along each side of it. */
    size: 960,
    squares: 480,
    /**
     * A square is cut into four where the ground bends too sharply for it: where a corner stands
     * more than this above or below the middle of its neighbours (metres). That is the walls of
     * the reef's grooves and channels, the edges of its notches and of the pass, the foot of its
     * walls. A lower number cuts more squares, each for six more triangles.
     */
    cutInFourWhereBendsOver: 0.5,
    /**
     * The ground is drawn in square tiles this many metres across, each left out when it is out of
     * view: drawn whole, two thirds and more of its triangles were worked out every frame for
     * nothing. Smaller tiles leave out more, at one more draw for each tile in view.
     */
    tileSide: 80,
    /**
     * Ground so far above the still sea (m) is dry land, with a shader of its own (terrain-materials.ts): no lower than
     * WETTED_TO in terrain-colour.glsl, above which nothing wets the sand.
     */
    dryLandAbove: 1,
    /** A tile whose nearest point is further than this from the eye (m) is one draw, for all its kinds of ground. */
    oneDrawBeyond: 60,
    /**
     * In the picture of what is under the sea, a tile whose nearest point is further than this
     * from the eye (m) is drawn in its coarser triangles (terrain-tiles.ts).
     */
    coarserBeyond: 90,
    /** There, squares are drawn as one where none of their corners is further than this out of one sheet (m). */
    flatFromAfarWithin: 0.3,
    /** The sea floor beyond the reef: the lowest the island's shape goes. */
    seaFloor: -30.49,
    /** Dots along each side of the grit picture, and how many times it repeats across the ground. */
    gritSize: 256,
    gritRepeats: 150,
    /** Scattered larger specks in the grit: mostly dark grains, some bright shell chips. */
    gritSpecks: 260,
    shareOfDarkSpecks: 0.6,
  },
} as const;
