import type { Rgb } from '../../core/maths';

// Sizes are metres; a model is about a metre across at size 1. Colours are red, green, blue
// from 0 to 1, as they are before the water dims them. The corals' tints are what photographs
// taken in daylight under water measure (reference-photos/coral): tan, mustard, olive and
// brown, half as light as sand. As pale pastels the corals were "lumps in pastel".

/**
 * Every kind, in the order its meshes are made. The two small kinds are the simple shapes of knob
 * and lobed coral, for the many small ones that carpet the heads and the slopes.
 */
export const CORAL_KINDS = [
  'head',
  'rubble',
  'brain',
  'bush',
  'stag',
  'table',
  'knob',
  'smallKnob',
  'smallBrain',
  'clam',
] as const;

export type CoralKind = (typeof CORAL_KINDS)[number];

export interface CoralKindConfig {
  /** How many different models there are of it; each one placed is one of them at random. */
  shapes: number;
  /** How tall one of size 1 stands. */
  tall: number;
  /**
   * How far (radians) it leans from upright, at most, with the slope of what it grows on. A mound
   * grows out from a wall; a table spreads level under the light wherever its stalk stands.
   */
  leansTo: number;
  /** Each one is tinted with one of these, at random. */
  tints: readonly Rgb[];
  /** It is drawn with a simpler model from this distance on, if at all. */
  simplerBeyond?: number;
  /** And with a finer one within this distance, if at all. */
  closeUpWithin?: number;
}

export const reefConfig = {
  /**
   * Which roll of the dice lays the reef out. Another number is another reef of the same kind,
   * with its heads and patches elsewhere. This one puts several pale heads off the home beach.
   */
  layoutRoll: 1,

  kinds: {
    /**
     * A coral head: a great boulder coral grown up to the surface, its sides alive and its flat
     * top dead rock on which the others stand.
     */
    head: {
      shapes: 3,
      tall: 1,
      leansTo: 0,
      tints: [
        [0.54, 0.5, 0.41],
        [0.46, 0.45, 0.37],
        [0.59, 0.53, 0.43],
      ],
      simplerBeyond: 32,
      closeUpWithin: 7,
    },
    /** Lumps of dead coral round the foot of a head. */
    rubble: {
      shapes: 3,
      tall: 0.4,
      leansTo: 1.2,
      simplerBeyond: 8,
      tints: [
        [0.49, 0.45, 0.38],
        [0.58, 0.55, 0.47],
        [0.42, 0.41, 0.35],
        [0.58, 0.48, 0.44],
      ],
    },
    /** Lobed coral (Porites): a mound of smooth rounded lobes. */
    brain: {
      shapes: 3,
      tall: 0.4,
      leansTo: 1.15,
      tints: [
        [0.58, 0.51, 0.37],
        [0.43, 0.45, 0.33],
        [0.65, 0.58, 0.45],
        [0.6, 0.54, 0.36],
        [0.44, 0.5, 0.43],
      ],
      simplerBeyond: 15,
      closeUpWithin: 4,
    },
    /** Bushy coral (Acropora): a dome of many short fine branches, paler at the tips. */
    bush: {
      shapes: 3,
      tall: 0.5,
      leansTo: 1,
      tints: [
        [0.59, 0.48, 0.39],
        [0.49, 0.39, 0.29],
        [0.62, 0.57, 0.45],
        [0.53, 0.41, 0.39],
        [0.54, 0.47, 0.35],
      ],
      simplerBeyond: 10,
      closeUpWithin: 3,
    },
    /** Staghorn coral: a thicket of forking branches, pale at the tips. */
    stag: {
      shapes: 2,
      tall: 0.85,
      leansTo: 0.5,
      simplerBeyond: 9,
      tints: [
        [0.5, 0.39, 0.28],
        [0.46, 0.54, 0.59],
        [0.64, 0.59, 0.47],
      ],
    },
    /** Table coral: a wide thin plate on a flaring stalk; the later models have smaller plates above it. */
    table: {
      shapes: 3,
      tall: 0.6,
      leansTo: 0.25,
      simplerBeyond: 12,
      tints: [
        [0.54, 0.47, 0.35],
        [0.6, 0.58, 0.44],
        [0.5, 0.4, 0.3],
      ],
    },
    /** Cauliflower coral: a tight bunch of knobs. */
    knob: {
      shapes: 2,
      tall: 0.45,
      leansTo: 1,
      tints: [
        [0.61, 0.54, 0.4],
        [0.64, 0.47, 0.49],
        [0.45, 0.46, 0.35],
      ],
      simplerBeyond: 11,
      closeUpWithin: 2,
    },
    smallKnob: {
      shapes: 2,
      tall: 0.45,
      leansTo: 1.15,
      simplerBeyond: 7,
      tints: [
        [0.61, 0.54, 0.4],
        [0.64, 0.47, 0.49],
        [0.45, 0.46, 0.35],
      ],
    },
    smallBrain: {
      shapes: 2,
      tall: 0.4,
      leansTo: 1.15,
      simplerBeyond: 7,
      tints: [
        [0.58, 0.51, 0.37],
        [0.43, 0.45, 0.33],
        [0.65, 0.58, 0.45],
        [0.44, 0.5, 0.43],
      ],
    },
    /** Giant clam: two fat ribbed shells a little open, the fleshy lips between them vivid. */
    clam: { shapes: 3, tall: 0.4, leansTo: 0.9, simplerBeyond: 12, tints: [[0.74, 0.7, 0.62]] },
  } satisfies Record<CoralKind, CoralKindConfig>,

  /** The colour of the lips of each of the clam's models. */
  clamLips: [
    [0.15, 0.45, 1.3],
    [0.2, 1.0, 0.75],
    [0.75, 0.3, 1.2],
  ],

  /**
   * Every coral's tint is multiplied by this: what its colour is out of the water, where the tints
   * are its colour seen through two or three metres of it. It is a middle course, measured:
   * with it coral within three metres of an eye under water has the hues of close photographs of
   * coral (60 to 100 degrees); warmer, it goes orange; cooler, coral seen from above the water,
   * which is still 11 to 32 degrees greener than the photographs, goes greener.
   */
  outOfWater: [1.2, 1.05, 0.95],

  /**
   * Nothing may stand higher than this; what would is made smaller. Behind the reef's crest it is a
   * little under the still sea; from `wavesFrom[1]` metres along the reef outwards, where the swell
   * stands and breaks and draws the water down ahead of it, it is under the lowest troughs.
   */
  highestTop: { behindCrest: -0.2, amongWaves: -0.62, wavesFrom: [118, 138] },
  /** A coral made smaller than this to fit under the surface is left out. */
  smallestSize: 0.2,
  /** Coral heads are not drawn beyond the first distance, nor anything else beyond the second. */
  headsShownWithin: 140,
  coralsShownWithin: 65,

  /** Coral heads are looked for within this distance of home, to east and west and to north and south. */
  headsWithin: 150,
  /**
   * Beyond that square, all round the atoll (the reef off home was laid out first, and is left
   * as it was): heads in the gardens' deep basins, corals on the flat-topped heads behind the
   * crest, and corals on the reef's high ground. The search covers a square this far from the
   * atoll's centre each way; `tries` are places looked at, and `most` the most kept. (Few, by the
   * reef off home's measure: a head with its corals is some forty thousand triangles, and from
   * a basin in the east the eye looks back at the whole islet, which is the dearest view there
   * is. A basin's heads carry `coverShare` of the corals a head off home does.)
   */
  roundTheAtoll: {
    reach: 375,
    basinHeads: { tries: 50000, most: 14, coverShare: 0.5 },
    onStripHeads: { tries: 40000, most: 800 },
    onHighGround: { tries: 50000, most: 1000, shallowest: -1.5, deepest: -8 },
  },
  /**
   * Stands of coral on the reef's high ground, all round the atoll: how many are looked for and
   * kept, how wide, and how deep they grow.
   */
  stands: { tries: 60000, most: 1300, radii: [2, 6.5], shallowest: -1.4, deepest: -13 },
  /**
   * The map of how high the heads stand, for the water and the ground: dots a side, and the metres
   * it covers about the atoll's centre, which is the whole reef to where coral stops. (It covered
   * a square about home while heads stood only there.) Wherever a head stands near the map's
   * edge, the rock painted round it must not be cut off in a straight line: `roundTheAtoll.reach`
   * keeps heads clear of it.
   */
  mapSize: 512,
  mapSpan: 768,
} as const;
