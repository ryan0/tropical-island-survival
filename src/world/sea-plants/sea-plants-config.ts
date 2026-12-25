import type { Triple } from '../../core/maths';
import type { Range } from '../../core/random';

export const SEA_PLANT_KINDS = ['seagrass', 'halimeda', 'seaGrapes', 'brownWeed'] as const;
export type SeaPlantKind = (typeof SEA_PLANT_KINDS)[number];

/** Patches: how far from one to the next (m), and where in their pattern (0 to 1) a kind starts and is thickest. */
export interface Patches {
  /** It grows where the floor lies between these (m). */
  depths: Range;
  across: number;
  grows: Range;
}

export interface SeaPlantConfig {
  /** In the turtle grass's beds (grass-beds.ts), or on rock and rubble by the corals in patches of its own. */
  ground: 'beds' | { byCorals: Patches };
  /** How many stand in a square metre where it is thickest. */
  thickest: number;
  sizes: Range;
  tints: readonly Triple[];
  /** It is drawn as far off as this (m), and as its simpler shape from `simplerBeyond` on. */
  shownWithin: number;
  simplerBeyond: number | null;
  /** Seen from over the sea it is drawn to this share of `shownWithin`. */
  shareFromAboveSea: number;
  /** It is drawn in squares this wide (m). */
  drawnInSquares: number;
}

export const seaPlantsConfig = {
  /** Spots are tried square by square of the map, this wide (m), out to so far from the atoll's middle. */
  square: 5,
  reach: 260,
  /** None within this of a rock (m), nor nearer a coral head's middle than this share of its radius. */
  clearOfRocks: 0.3,
  clearOfHeads: 1.12,
  /** By a head's foot is within so much of its radius. */
  byAHead: 1.5,

  /**
   * The swell pushes everything to and fro together, and slowly: a plant goes as its neighbours
   * do, the taller the further. (A thing that waves by itself among others that do not, or
   * quicker than the water would push it, is what turns a stomach.)
   */
  sway: {
    /** Seconds from one push to the next, and metres from one plant to the next one pushed alike. */
    period: 7.5,
    length: 46,
    /** A tip a metre up would go this far (m); half as high goes a quarter of the way. */
    reach: 1.15,
  },

  /** The turtle grass's beds: dense inside, ragged at the edge, and thinning out over the last metre to bare sand. */
  beds: {
    depths: [-4.6, -0.85],
    patches: { broad: 13, ragged: 3.4, fine: 1.1 },
    grows: [0.575, 0.63],
    /** Each tuft stands up to so far (m) from where the bed's pattern would have it, so that an edge thins out tuft by tuft. */
    frayedBy: 1.3,
    /** And they are smaller, the last of them by so much. */
    smallestAtEdge: 0.62,
  },

  kinds: {
    /** Thalassia hemprichii: strap leaves by threes to sixes from one foot, in beds of its own (`beds`). */
    seagrass: {
      ground: 'beds',
      thickest: 7.5,
      sizes: [0.8, 1.2],
      tints: [
        [1, 1, 1],
        [1.08, 1, 0.94],
        [0.9, 0.96, 1],
      ],
      // (from here on its leaf, drawn as wide as it is, is finer than two dots: the ground has the
      // bed's shade from there, terrain-colour.glsl)
      shownWithin: 17,
      shareFromAboveSea: 0.45,
      simplerBeyond: 4.5,
      drawnInSquares: 6,
    },
    /** Halimeda: chalky green chains of little plates, in cushions, in the pockets between corals. */
    halimeda: {
      ground: { byCorals: { depths: [-9, -0.9], across: 5, grows: [0.5, 0.72] } },
      thickest: 0.9,
      sizes: [0.7, 1.35],
      tints: [
        [1, 1, 1],
        [0.88, 1, 0.84],
        [1.12, 1.08, 1],
      ],
      shownWithin: 17,
      simplerBeyond: null,
      shareFromAboveSea: 0.8,
      drawnInSquares: 12,
    },
    /** Caulerpa racemosa, sea grapes: bunches of beads that stand up from runners over the rubble. */
    seaGrapes: {
      ground: { byCorals: { depths: [-4, -0.9], across: 4, grows: [0.6, 0.74] } },
      thickest: 1.3,
      sizes: [0.8, 1.3],
      tints: [
        [1, 1, 1],
        [0.86, 0.96, 0.9],
      ],
      shownWithin: 15,
      simplerBeyond: null,
      shareFromAboveSea: 0.8,
      drawnInSquares: 12,
    },
    /** Turbinaria and its kin: stiff golden-brown weeds of the reef's shallow rock, where the waves run over it. */
    brownWeed: {
      ground: { byCorals: { depths: [-2.8, -1.25], across: 9, grows: [0.5, 0.74] } },
      thickest: 0.8,
      sizes: [0.7, 1.3],
      tints: [
        [1, 1, 1],
        [0.86, 0.84, 0.8],
        [1.14, 1.05, 0.9],
      ],
      shownWithin: 20,
      simplerBeyond: null,
      shareFromAboveSea: 0.8,
      drawnInSquares: 12,
    },
  } satisfies Record<SeaPlantKind, SeaPlantConfig>,
} as const;
