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
    [0.04, 0.02],
    [0.2, 0.02],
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
  leaves: 7,
  // (one after another along the shoot's end, the young ones standing, the rest hanging at
  // every angle below it: held out level all round its tip, they were a parasol)
  rises: [0.55, -0.4],
  lengths: [0.62, 1],
  alongAShoot: { from: -0.55, to: 0.3, splay: 2.2, twig: [0.5, 0.5, 0.46] },
  bendsBack: [0.15, 0.8],
  shades: [1.1, 0.95],
  // (its crown's leaves all of one tone were folded paper: the older ones lie in the younger ones' shade)
  laidOpen: { rises: [0.3, 0.0], bendsBack: 0.25, narrower: 0.85, shades: [1.3, 0.55] },
  fold: 0.12,
  facesAcross: { atMidrib: -0.05, atEdge: 0.2 },
  yellowed: { share: 0.04, tint: [1.3, 1.05, 0.5] },
};

const PLAIN = plainSpotOf(CORDIA_LEAF.picture);
/** One shape of spray in four is in flower. */
const IN_FLOWER = 2;
// (lengths as shares of the longest leaf's, stalk and all: a flower is a quarter of a leaf
// across, a crinkled trumpet; a spray in flower has one, at its shoot's tip, standing so far
// above it)
const FLOWER: Petals & { count: number; up: readonly [number, number] } = {
  count: 1,
  petals: 6,
  long: 0.15,
  wide: 0.08,
  fansOver: FULL_TURN,
  flares: 0.7,
  // (no brighter than white: a spray's picture is drawn no lighter than its lightest corner,
  // and with petals lighter than that, every spray in flower was a dark one)
  // (apricot, not vermilion)
  petal: [1, 0.56, 0.16],
  throat: [1, 0.76, 0.3],
  up: [0.1, 0.2],
};

/** What a spray of Cordia bears beside its leaves: on one shape in four, its orange flowers at the shoot's tip. */
function adorn(gathered: Gathered, which: number, random: Random): void {
  if (which !== IN_FLOWER) return;
  const tip = CORDIA_LEAF.alongAShoot?.to ?? 0;
  for (let flower = 0; flower < FLOWER.count; flower++) {
    const round = random() * FULL_TURN;
    const up = FLOWER.up[0] + (FLOWER.up[1] - FLOWER.up[0]) * random();
    const centre: Triple = [tip + 0.1 * Math.cos(round), up, 0.14 * Math.sin(round)];
    // A trumpet looked into from above: its mouth tipped outwards, away from the shoot's tip.
    const across: Triple = [-Math.sin(round), 0, Math.cos(round)];
    const along: Triple = [Math.cos(round) * 0.9, -0.44, Math.sin(round) * 0.9];
    const normal: Triple = [Math.cos(round) * 0.44, 0.9, Math.sin(round) * 0.44];
    addPetals(gathered, FLOWER, centre, across, along, normal, PLAIN);
  }
}

/** One of Cordia's four shapes of spray; `isLaidOpen` for its picture on a card. */
export function createCordiaSpray(which: number, isLaidOpen = false): BufferGeometry {
  return createRosette(CORDIA_LEAF, which, isLaidOpen, adorn);
}
