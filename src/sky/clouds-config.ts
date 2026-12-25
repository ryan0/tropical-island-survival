// Distances are kilometres here, not metres: the clouds live on a far larger scale than the island.

export const cloudsConfig = {
  /** Width of a sky picture in dots, all the way round the horizon; it is an eighth as tall. */
  pictureWidth: 4096,
  /** A sky picture is redrawn in this many upright strips, one or a few a frame. */
  pictureStrips: 128,
  /** More of them in a wind that has the drift clock run faster than so much (`driftSpeed`). */
  pictureStripsEachFrame: {
    usual: 1,
    inWind: { strips: 2, driftAbove: 3.6 },
    inHighWind: { strips: 3, driftAbove: 4.6 },
    ofFirstPicture: 8,
  },
  /** The sky slides from one picture to the next in as long as that one took to draw, between these. */
  slideSeconds: { atFirst: 1.2, least: 0.4, most: 3 },

  /**
   * The trade wind, in km a second at the usual breeze: from the east, about 20 km/h. It brings
   * the field of cumulus that starts out east of the island over it, so cloud shadows come and go.
   */
  drift: [-0.0058, 0.0012],
  /**
   * Where on the weather map the island starts out. Found by a search: towers stand opposite
   * the sunset and to one side of it and none overhead, the first cloud shadows cross the island
   * after about eight minutes, and there is no long overcast spell at midday in the first hour.
   */
  startsAt: [12, 23],
  /** The height whose drift a sky picture is slid by between redraws. */
  slideHeight: 1.2,
  /** Cloud is kept thin along the bearings the sun sets and rises on (radians from +z to +x). */
  sunsetBearing: -0.85,
  sunriseBearing: 1.5,
  /** 1/(2R): the ground curves away as for a small earth, R = 1200 km, so far clouds sink. */
  earthCurve: 1 / 2400,
  /** How fast the clouds drift in a moderate wind, as a multiple of 20 km/h: none in a calm. */
  driftSpeed: 3.25,
  /** How fast they change shape: this in a calm, and that much more in a moderate wind. */
  boilSpeedInCalm: 0.25,
  boilSpeedFromWind: 0.75,
  /**
   * For each second of the boil clock the cloud shapes slide this far against the weather map
   * (km, x and z) and rise this share of their repeat, and their fine lumps rise faster.
   */
  shapeSlide: [0.0018, -0.0011],
  shapeRise: 0.0012,
  lumpsRise: 0.0063,

  /** The clouds' flat bases, km up. */
  cloudBase: 0.8,
  /**
   * The cloud shapes repeat every this many km across; a km upward counts as this much of one,
   * in a cumulus and in a tower.
   */
  shapeRepeat: 6,
  shapeStretch: [0.3, 0.75],
  /** How sharply a cloud's edge goes from clear air to full cloud. */
  edgeSharpness: 8,
  /**
   * How high the tops of fair-weather cumulus stand above their bases (km): the least, and how
   * much more where the weather map has them grow tallest. They are wider than they are tall.
   */
  cumulusTops: [0.35, 1.1],
  /**
   * And the great ones, which start to count as such between the two heights below. (At up to 6.4 km
   * they stood taller than wide: posts and blocks of flats along the horizon.)
   */
  towerTops: [2.0, 1.6],
  isTowerBetween: [1.9, 2.6],
  /** No cloud reaches higher than this (km): the walks through them end there. */
  highestTop: 4.5,
  /**
   * However clear it is overhead, a trade-wind sea has a row of small cumulus along its horizon:
   * from the first of these distances (km) to the second the field comes up to at least this cover.
   */
  horizonCover: 0.72,
  horizonRowFrom: [8, 17],
  /** How much a km of cloud dims the sunlight passing through it to the ground. */
  shadowDensity: 2.6,

  /** Noise that fills space: a cube this many dots a side, repeating in all three directions. */
  noiseSize: 64,
  /** The cube is stored as slices side by side, this many across and down one picture. */
  noiseSlicesAcross: 8,
  /** The weather map: this many dots a side, covering this many km, repeating. */
  weatherMapSize: 256,
  weatherMapSpan: 64,

  /** The map of the clouds' shadows: dots a side, and the km it covers with the island midmost. */
  shadeMapSize: 256,
  shadeMapSpan: 24,
  /** An eighth of the shade map is redrawn each frame. */
  shadeMapStrips: 8,
  /**
   * The clouds' shadows fade out as the sun sinks from the higher to the lower of these (its direction's
   * height): they would be many kilometres long, and from clouds that the map does not reach.
   */
  shadowsFadeBetween: [0.04, 0.16],
  /** The light follows the clouds' shade by this share of the difference a second. */
  shadeFollows: 3,
} as const;
