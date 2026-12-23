import type { Triple } from '../../core/maths';
import type { Range } from '../../core/random';

export const SEA_PLANT_KINDS = ['seagrass', 'halimeda', 'seaGrapes', 'brownWeed'] as const;
export type SeaPlantKind = (typeof SEA_PLANT_KINDS)[number];

/** What a kind stands on: the open sand, or rock and rubble by the corals. */
type Ground = 'sand' | 'by corals';

export interface SeaPlantConfig {
  ground: Ground;
  /** It grows where the floor lies between these (m). */
  depths: Range;
  /** Its patches: how far from one to the next (m), and where in their pattern (0 to 1) it starts and is thickest. */
  patches: number;
  grows: Range;
  /** How many stand in a square metre where it is thickest. */
  thickest: number;
  sizes: Range;
  tints: readonly Triple[];
  /** It is drawn as far off as this (m), and as its simpler shape from `simplerBeyond` on. */
  shownWithin: number;
  simplerBeyond: number | null;
}

export const seaPlantsConfig = {
  /** Spots are tried square by square of the map, this wide (m), out to so far from the atoll's middle. */
  square: 5,
  reach: 260,
  /** They are drawn in squares this wide (m), and seen from over the sea to this share of `shownWithin`. */
  drawnInSquares: 12,
  shareFromAboveSea: 0.8,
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

  kinds: {
    /** Thalassia hemprichii: strap leaves by threes and fours from a runner under the sand. */
    seagrass: {
      ground: 'sand',
      depths: [-4.6, -0.85],
      patches: 15,
      grows: [0.55, 0.72],
      thickest: 2.8,
      sizes: [0.8, 1.25],
      tints: [
        [0.94, 1, 0.8],
        [1.06, 1, 0.9],
        [0.86, 0.94, 0.86],
      ],
      shownWithin: 40,
      simplerBeyond: 4,
    },
    /** Halimeda: chalky green chains of little plates, in cushions, in the pockets between corals. */
    halimeda: {
      ground: 'by corals',
      depths: [-9, -0.9],
      patches: 5,
      grows: [0.5, 0.72],
      thickest: 0.9,
      sizes: [0.7, 1.35],
      tints: [
        [1, 1, 1],
        [0.88, 1, 0.84],
        [1.12, 1.08, 1],
      ],
      shownWithin: 17,
      simplerBeyond: null,
    },
    /** Caulerpa racemosa, sea grapes: bunches of beads that stand up from runners over the rubble. */
    seaGrapes: {
      ground: 'by corals',
      depths: [-4, -0.9],
      patches: 4,
      grows: [0.6, 0.74],
      thickest: 3,
      sizes: [0.8, 1.3],
      tints: [
        [1, 1, 1],
        [0.86, 0.96, 0.9],
      ],
      shownWithin: 15,
      simplerBeyond: null,
    },
    /** Turbinaria and its kin: stiff golden-brown weeds of the reef's shallow rock, where the waves run over it. */
    brownWeed: {
      ground: 'by corals',
      depths: [-2.8, -1.25],
      patches: 9,
      grows: [0.5, 0.74],
      thickest: 0.8,
      sizes: [0.7, 1.3],
      tints: [
        [1, 1, 1],
        [0.86, 0.84, 0.8],
        [1.14, 1.05, 0.9],
      ],
      shownWithin: 20,
      simplerBeyond: null,
    },
  } satisfies Record<SeaPlantKind, SeaPlantConfig>,
};
