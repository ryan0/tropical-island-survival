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
  /** It is chosen by squares so wide (m), where that is not the usual for corals near the eye (`drawing.nearSide`). */
  nearSide?: number;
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
      tints: [
        [0.49, 0.45, 0.38],
        [0.58, 0.55, 0.47],
        [0.42, 0.41, 0.35],
        [0.58, 0.48, 0.44],
      ],
      closeUpWithin: 1.5,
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
      closeUpWithin: 2,
    },
    /** Staghorn coral: a thicket of forking branches, pale at the tips. */
    stag: {
      shapes: 2,
      tall: 0.85,
      leansTo: 0.5,
      simplerBeyond: 3,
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
      tints: [
        [0.54, 0.47, 0.35],
        [0.6, 0.58, 0.44],
        [0.5, 0.4, 0.3],
        // (one in five or so an accent: the reef's orange)
        [0.68, 0.45, 0.25],
      ],
      closeUpWithin: 1.8,
      // (its branchlets are a dot or two wide from a few metres: only the tables in reach have them)
      nearSide: 3,
    },
    /** Cauliflower coral: a dome of winding blades, pale along their rims. */
    knob: {
      shapes: 2,
      tall: 0.45,
      leansTo: 1,
      tints: [
        [0.61, 0.54, 0.4],
        [0.64, 0.47, 0.49],
        [0.45, 0.46, 0.35],
      ],
      closeUpWithin: 4,
    },
    smallKnob: {
      shapes: 2,
      tall: 0.45,
      leansTo: 1.15,
      tints: [
        [0.61, 0.54, 0.4],
        [0.64, 0.47, 0.49],
        [0.45, 0.46, 0.35],
      ],
      closeUpWithin: 3,
    },
    smallBrain: {
      shapes: 2,
      tall: 0.4,
      leansTo: 1.15,
      tints: [
        [0.58, 0.51, 0.37],
        [0.43, 0.45, 0.33],
        [0.65, 0.58, 0.45],
        [0.44, 0.5, 0.43],
      ],
      closeUpWithin: 1.8,
    },
    /** Giant clam, sunk in the rock to its lips (giant-clam-shape.ts). */
    clam: { shapes: 3, tall: 0.4, leansTo: 0.9, tints: [[0.74, 0.7, 0.62]], closeUpWithin: 2.6 },
  } satisfies Record<CoralKind, CoralKindConfig>,

  /**
   * The colour of the mantle of each of the clam's models: dark blues and browns, as the photographs
   * have them. (Vivid all over they were a smear of paint on a stone.)
   */
  clamMantles: [
    [0.07, 0.17, 0.42],
    [0.09, 0.25, 0.27],
    [0.24, 0.19, 0.13],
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
  /** Coral heads are not drawn beyond this distance (m). */
  headsShownWithin: 140,
  /**
   * How every other coral is drawn: in squares so wide, each kind by its own models as far as
   * `nearWithin` metres, and from there on by a few low shapes for all the kinds together
   * (coral-from-afar.ts). Seen from over the sea, through its moving surface and in a picture of
   * half the screen's dots, they change places at that share of the distance. The small ones are
   * let go first, and beyond the last distance there is only what the ground is painted with
   * (reef-map.ts).
   */
  drawing: {
    side: 12,
    /** Near the eye each square is drawn in parts this wide, so that only what is really close has the finest shapes. */
    nearSide: 6,
    nearWithin: 12,
    /** A coral changes from one of its shapes to the next in so many seconds (instance-cells.ts). */
    changesShapeIn: 0.7,
    /** Over the sea the near shapes reach less far: its ripples hide the difference. */
    shareFromAboveSea: 0.9,
    shownWithin: 65,
    smallUnder: 0.75,
    smallShownWithin: 34,
  },

  /**
   * How far apart corals stand: no nearer than `crowding` of what the two are solid for, which is so much of a coral's
   * size (a staghorn is mostly water, and others grow in under a table); 0 asks for no room. A table's plate, from so
   * much of its height upwards, has nothing standing through it.
   */
  standsApart: {
    crowding: 0.64,
    sharesOfRadii: {
      head: 0,
      rubble: 0,
      brain: 0.5,
      bush: 0.46,
      stag: 0.3,
      table: 0.16,
      knob: 0.46,
      smallKnob: 0.46,
      smallBrain: 0.46,
      clam: 0.5,
    } satisfies Record<CoralKind, number>,
    platesFrom: 0.72,
  },

  /** The staghorns and tables that small fish hang over: the largest in each square so wide (m), if it is no smaller than this and has so much water over it. */
  thickets: { side: 18, smallest: 1.25, lowestWaterOver: 0.7 },

  /** Coral heads are looked for within this distance of home, to east and west and to north and south. */
  headsWithin: 150,
  /**
   * Beyond that square, all round the atoll (the heads off home were laid out first, and are left
   * as they were): heads in the gardens' deep basins. The search covers a square this far from the
   * atoll's centre each way; `tries` are places looked at, and `most` the most kept. (Few, by the
   * reef off home's measure: from a basin in the east the eye looks back at the whole islet,
   * which is the dearest view there is. A basin's heads carry `coverShare` of the corals a head
   * off home does.)
   */
  roundTheAtoll: {
    reach: 375,
    basinHeads: { tries: 50000, most: 14, coverShare: 0.5 },
  },
  /**
   * The cover of coral on the reef's high ground, all round the atoll (coral-cover.ts).
   */
  cover: {
    shallowest: -1.3,
    deepest: -15,
    /**
     * None of it reaches higher than this: the lowest troughs lie over it, so that it is drawn once,
     * into the picture of what is under the sea (sea/sea-reach.ts), and not onto the screen too.
     */
    highestTop: -1.03,
    /** No coral is squashed flatter than this to keep under that. */
    flattest: 0.4,
    /** It is laid square by square, so wide (m). */
    square: 6,
    /** The metres from one patch to the next: the broad ones, what makes their edges ragged, and the finest. */
    patches: { broad: 13, ragged: 4.6, fine: 1.7 },
    /** Where the patterns come to the first there is no coral, and at the second as much as there is anywhere. */
    grows: [0.36, 0.66],
    /** The same in the lagoon, where it stands in patches with sand between. */
    growsInLagoon: [0.58, 0.86],
    /** It begins on ground that is this much rock, and is all there at the second. */
    rockFrom: [0.25, 0.75],
    /** One kind, or one of its colours, leads over patches so wide; how much it leads; and the share that has the colour that leads. */
    kindsPatch: 11,
    kindsLead: 9,
    tintLeads: 0.7,
    /** Two corals stand no nearer than this share of their radii together: they touch and crowd. */
    crowding: 0.74,
    squash: [0.75, 1.15],
    /** Some tables stand up to so much (m) higher than others, one over another. */
    tablesRaised: 0.3,
    /** From the greatest colonies down: how many are tried for in a square metre of the richest ground, and their sizes. */
    layers: [
      { tries: 0.16, sizes: { table: [1.4, 2.4], brain: [1.3, 2.7], stag: [1.3, 2.1] } },
      {
        tries: 0.95,
        sizes: {
          table: [0.7, 1.7],
          brain: [0.6, 1.6],
          stag: [0.7, 1.4],
          bush: [0.6, 1.5],
          knob: [0.5, 1.2],
        },
      },
    ],
    /** The small ones between them and out beyond; and the share of those that are clams. */
    small: { tries: 0.55, sizes: [0.3, 0.8], beyond: 0.08, clams: 0.03 },
  },
  /**
   * The map of how high the heads stand, for the water and the ground: dots a side, and the metres
   * it covers about the atoll's centre, which is the whole reef to where coral stops. (It covered
   * a square about home while heads stood only there.) Wherever a head stands near the map's
   * edge, the rock painted round it must not be cut off in a straight line: `roundTheAtoll.reach`
   * keeps heads clear of it.
   */
  mapSize: 1024,
  mapSpan: 768,
} as const;
