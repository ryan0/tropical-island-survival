import type { Range } from '../../core/random';
import type { CoralKind, GreatCoralKind } from './coral-kinds';

// How the reef is laid out and drawn; what each kind of coral is like is in coral-kinds.ts. Sizes
// are metres.

/** Kinds of coral, each with its share of all that grow where the sea is calm and where the swell beats hardest. */
export type SharesBySwell = readonly (readonly [
  kind: GreatCoralKind,
  inLee: number,
  inSwell: number,
])[];

export const reefConfig = {
  /**
   * Which roll of the dice lays the reef out. Another number is another reef of the same kind,
   * with its heads and patches elsewhere. This one puts several pale heads off the home beach.
   */
  layoutRoll: 1,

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
  /**
   * Coral heads are drawn within so far (m), and every other coral in squares so wide, each kind by its own models as far as
   * `nearWithin` metres, and from there on by a few low shapes for all the kinds together
   * (coral-from-afar.ts). Seen from over the sea, through its moving surface and in a picture of
   * half the screen's dots, they change places at that share of the distance. The small ones are
   * let go first, and beyond the last distance there is only what the ground is painted with
   * (reef-map.ts).
   */
  drawing: {
    headsShownWithin: 140,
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

  /** The reef is laid in the square of the map that reaches this far from the atoll's centre each way. */
  reach: 375,

  /** Coral heads: `tries` are places looked at, and `most` the most kept. */
  heads: {
    /** Off home, within so much of it to east and west and to north and south. */
    offHome: { tries: 60000, most: 70, within: 150 },
    /**
     * And beyond that square, in the gardens' deep basins. (Few, by the reef off home's measure:
     * from a basin in the east the eye looks back at the whole islet, which is the dearest view
     * there is. A basin's heads carry `coverShare` of the corals a head off home does.)
     */
    inBasins: { tries: 50000, most: 14, coverShare: 0.5 },
    /** The floor they stand on lies between these (m). */
    floors: { shallowest: -1.3, deepest: -7 },
    /** Most are narrow, a few wide: the least radius, and how much more the widest has. */
    radius: { least: 1.4, more: 5.5 },
    /** Each reaches to so far under the surface, the least and how much more, ... */
    underSurface: { least: 0.72, more: 0.3 },
    /** ... unless that would make it too tall for its width: so tall, and so much more for each metre of its radius. */
    tallest: { least: 1.2, byRadius: 0.6 },
    /** None lower than this is made. */
    lowest: 0.4,
    /** Neighbours may crowd each other, but no closer than this share of their radii. */
    crowding: 0.9,
  },

  /** What grows on a coral head. */
  onHeads: {
    sizes: {
      table: [0.7, 1.7],
      stag: [0.6, 1.1],
      brain: [0.6, 1.9],
      bush: [0.6, 1.3],
      knob: [0.6, 1.2],
    } satisfies Record<GreatCoralKind, Range>,
    /** Off home: on its flat top, and down its sides. */
    sharesOnTop: [
      ['bush', 0.36],
      ['table', 0.2],
      ['brain', 0.24],
      ['knob', 0.13],
      ['stag', 0.07],
    ],
    sharesOnSides: [
      ['brain', 0.5],
      ['bush', 0.25],
      ['knob', 0.25],
    ],
    /** In the basins: stout low corals where the sea beats hardest (docs/REEF.md). */
    sharesBySwell: [
      ['brain', 0.36, 0.2],
      ['stag', 0.22, 0.03],
      ['table', 0.24, 0.12],
      ['bush', 0.12, 0.4],
      ['knob', 0.06, 0.25],
    ] satisfies SharesBySwell,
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
    sharesBySwell: [
      ['brain', 0.34, 0.2],
      ['stag', 0.2, 0.05],
      ['table', 0.24, 0.17],
      ['bush', 0.14, 0.34],
      ['knob', 0.08, 0.24],
    ] satisfies SharesBySwell,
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
   * edge, the rock painted round it must not be cut off in a straight line: `reach` keeps heads clear
   * of it.
   */
  mapSize: 1024,
  mapSpan: 768,
} as const;
