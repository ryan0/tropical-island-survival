import type { BufferGeometry } from 'three';
import { FULL_TURN, type Triple } from '../../core/maths';
import type { Random } from '../../core/random';
import {
  addBead,
  addPlain,
  createRosette,
  plainSpotOf,
  type Gathered,
  type RosetteLeaf,
} from './leaf-rosettes';

// Naupaka's leaf and its rosette (leaf-rosettes.ts builds them), with its flowers and its fruit.

const NAUPAKA_LEAF: RosetteLeaf = {
  name: 'a rosette of naupaka',
  // The leaf in the picture (pictures/naupaka-leaf.webp, 512 by 256), measured on the
  // photograph: a broad spoon, widest seven tenths of the way along. Its upper half is read for
  // both halves of ours (the lower is turned from the camera, and narrow).
  picture: { width: 512, height: 256, stalk: [46.7, 118.7], tip: [330, 141.3] },
  // (The photograph's leaf is a nursery plant's, broad for its length: a beach leaf is two and a
  // half times as long as it is wide, a spoon with a wedge for a handle, and ours was "short
  // round paddles" until its edge was drawn in to that. Eight points, the last four round the
  // tip: with two there, a leaf at arm's length had a tip of three straight sides.)
  outline: [
    [0.14, 0.035],
    [0.36, 0.105],
    [0.58, 0.185],
    [0.78, 0.2],
    [0.87, 0.174],
    [0.93, 0.132],
    [0.975, 0.078],
    [1, 0],
  ],
  readInside: { edge: 0.82, fromStalk: 0.12 },
  leaves: 11,
  // (a rosette is a cup, a head like a lettuce's: its outer leaves too stand well up and only
  // their tips turn out. Lying nearly flat they were "plates on sticks".)
  rises: [1.38, 0.82],
  lengths: [0.5, 1],
  bendsBack: [0.04, 0.62],
  shades: [1.16, 0.92],
  laidOpen: { rises: [0.5, 0.1], bendsBack: 0.25 },
  fold: 0.16,
  facesAcross: { atMidrib: -0.06, atEdge: 0.42 },
  // (a clear yellow going brown, on one rosette in three: a pale yellow-green on every rosette
  // was "one glowing leaf each", and none at all is not the plant either)
  yellowed: { share: 0.05, tint: [1.34, 1.02, 0.56] },
};

// What marks the plant: white half-flowers, a fan of five petals to one side as if the other half
// had been torn away, and white berries the size of a pea, in the joints of the leaves. One shape
// of rosette in four is in flower and one in fruit.
const PLAIN = plainSpotOf(NAUPAKA_LEAF.picture);
const IN_FLOWER = 1;
const IN_FRUIT = 3;
// (lengths as shares of the longest leaf's; a flower stands so far out from the rosette's middle
// and so far up)
const FLOWER = {
  count: 4,
  petals: 5,
  long: 0.13,
  wide: 0.03,
  // (out among the outer leaves, where it is seen between them: in by the middle it was hidden
  // in the cup)
  out: [0.42, 0.62] as const,
  up: [0.3, 0.46] as const,
  fansOver: 2.5,
  petal: [1, 1, 0.96] as Triple,
  throat: [0.96, 0.93, 0.7] as Triple,
};
const BERRY = {
  count: 4,
  radius: 0.05,
  out: [0.3, 0.5] as const,
  up: [0.2, 0.36] as const,
  white: [0.95, 0.96, 0.93] as Triple,
};

const between = ([low, high]: readonly [number, number], share: number) =>
  low + (high - low) * share;

/** A half-flower in a leaf joint `round` the rosette: its petals fan out and up, away from the middle. */
function addFlower(gathered: Gathered, round: number, out: number, up: number): void {
  const centre: Triple = [Math.cos(round) * out, up, Math.sin(round) * out];
  // The fan's plane: level across the way it faces, and out-and-up along it.
  const across: Triple = [-Math.sin(round), 0, Math.cos(round)];
  const along: Triple = [Math.cos(round) * 0.8, 0.6, Math.sin(round) * 0.8];
  const normal: Triple = [-Math.cos(round) * 0.6, 0.8, -Math.sin(round) * 0.6];
  const reach = (angle: number, far: number, aside: number): Triple => {
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    return [
      centre[0] + (across[0] * c + along[0] * s) * far + (across[0] * -s + along[0] * c) * aside,
      centre[1] + (across[1] * c + along[1] * s) * far + (across[1] * -s + along[1] * c) * aside,
      centre[2] + (across[2] * c + along[2] * s) * far + (across[2] * -s + along[2] * c) * aside,
    ];
  };
  for (let petal = 0; petal < FLOWER.petals; petal++) {
    const angle = Math.PI / 2 + ((petal + 0.5) / FLOWER.petals - 0.5) * FLOWER.fansOver;
    const tip = reach(angle, FLOWER.long, 0);
    const left = reach(angle, FLOWER.long * 0.62, FLOWER.wide);
    const right = reach(angle, FLOWER.long * 0.62, -FLOWER.wide);
    addPlain(
      gathered,
      [
        [centre, FLOWER.throat],
        [left, FLOWER.petal],
        [tip, FLOWER.petal],
      ],
      normal,
      PLAIN,
    );
    addPlain(
      gathered,
      [
        [centre, FLOWER.throat],
        [tip, FLOWER.petal],
        [right, FLOWER.petal],
      ],
      normal,
      PLAIN,
    );
  }
}

/** What a rosette of naupaka bears beside its leaves: flowers on one shape, berries on another. */
function adorn(gathered: Gathered, which: number, random: Random): void {
  if (which === IN_FLOWER) {
    for (let flower = 0; flower < FLOWER.count; flower++) {
      addFlower(
        gathered,
        random() * FULL_TURN,
        between(FLOWER.out, random()),
        between(FLOWER.up, random()),
      );
    }
  }
  if (which === IN_FRUIT) {
    // (a cluster in one joint)
    const round = random() * FULL_TURN;
    for (let berry = 0; berry < BERRY.count; berry++) {
      const at = round + (random() - 0.5) * 0.7;
      const out = between(BERRY.out, random());
      addBead(
        gathered,
        [Math.cos(at) * out, between(BERRY.up, random()), Math.sin(at) * out],
        BERRY.radius,
        BERRY.white,
        PLAIN,
      );
    }
  }
}

/** One of naupaka's four shapes of rosette; `isLaidOpen` for its picture on a card. */
export function createNaupakaRosette(which: number, isLaidOpen = false): BufferGeometry {
  return createRosette(NAUPAKA_LEAF, which, isLaidOpen, adorn);
}
