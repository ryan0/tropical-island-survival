import type { BufferGeometry } from 'three';
import { FULL_TURN, type Triple } from '../../core/maths';
import type { Random } from '../../core/random';
import {
  addPetals,
  createRosette,
  plainSpotOf,
  type Gathered,
  type Petals,
  type RosetteLeaf,
} from './leaf-rosettes';

// Cordia's leaf and the spray it grows in (leaf-rosettes.ts builds them), with its flowers: at a
// shoot's end the leaves stand out one by one on long stalks, broad and heart-based, held flat;
// and at the very tip, above the last leaves, a few orange trumpets, a colour no other plant on
// the islet has.

const CORDIA_LEAF: RosetteLeaf = {
  name: 'a spray of cordia',
  // The leaf in the picture (pictures/cordia-leaf.webp, 512 by 256): the notch at its base at
  // the left, its tip at the right, its midrib low in the picture. The half above it is read.
  picture: { width: 512, height: 256, stalk: [72, 200], tip: [484, 230] },
  // (a fifth of its length is stalk; then a blade half as long again as it is wide, round or
  // a little heart-shaped at its base, widest two fifths of the way along it and drawn out to
  // a point. As wide as long, it was a sea grape's coin.)
  stalk: 0.2,
  outline: [
    [0.04, 0.012],
    [0.2, 0.014],
    [0.23, 0.13],
    [0.32, 0.235],
    [0.46, 0.27],
    [0.6, 0.245],
    [0.74, 0.18],
    [0.87, 0.095],
    [0.95, 0.04],
    [1, 0],
  ],
  readInside: { edge: 0.9, fromStalk: 0.02 },
  leaves: 10,
  // (the young ones stand, the rest hang at every angle below the shoot: held out level all
  // round it, they were a parasol)
  rises: [0.95, -0.35],
  lengths: [0.66, 1],
  bendsBack: [0.15, 0.8],
  shades: [1.1, 0.95],
  laidOpen: { rises: [0.45, 0.05], bendsBack: 0.25 },
  fold: 0.12,
  facesAcross: { atMidrib: -0.05, atEdge: 0.2 },
  yellowed: { share: 0.04, tint: [1.3, 1.05, 0.5] },
};

const PLAIN = plainSpotOf(CORDIA_LEAF.picture);
/** One shape of spray in four is in flower. */
const IN_FLOWER = 2;
// (lengths as shares of the longest leaf's, stalk and all: a flower is a third of a leaf's blade
// across; so many to a spray, standing so far out from its middle and so far up, above the
// last leaves' stalks)
const FLOWER: Petals & {
  count: number;
  out: readonly [number, number];
  up: readonly [number, number];
} = {
  count: 3,
  petals: 6,
  long: 0.19,
  wide: 0.1,
  fansOver: FULL_TURN,
  // (brighter than a leaf is lit: a flower in the crown's shade was the brown of a dead leaf)
  petal: [1.7, 0.72, 0.1],
  throat: [1.7, 1.05, 0.25],
  out: [0.06, 0.2],
  up: [0.3, 0.42],
};

/** What a spray of Cordia bears beside its leaves: on one shape in four, its orange flowers. */
function adorn(gathered: Gathered, which: number, random: Random): void {
  if (which !== IN_FLOWER) return;
  for (let flower = 0; flower < FLOWER.count; flower++) {
    const round = random() * FULL_TURN;
    const out = FLOWER.out[0] + (FLOWER.out[1] - FLOWER.out[0]) * random();
    const up = FLOWER.up[0] + (FLOWER.up[1] - FLOWER.up[0]) * random();
    const centre: Triple = [Math.cos(round) * out, up, Math.sin(round) * out];
    // A trumpet looked into from above: its face nearly level, tipped a little outwards.
    const across: Triple = [-Math.sin(round), 0, Math.cos(round)];
    const along: Triple = [Math.cos(round) * 0.97, -0.24, Math.sin(round) * 0.97];
    const normal: Triple = [Math.cos(round) * 0.24, 0.97, Math.sin(round) * 0.24];
    addPetals(gathered, FLOWER, centre, across, along, normal, PLAIN);
  }
}

/** One of Cordia's four shapes of spray; `isLaidOpen` for its picture on a card. */
export function createCordiaSpray(which: number, isLaidOpen = false): BufferGeometry {
  return createRosette(CORDIA_LEAF, which, isLaidOpen, adorn);
}
