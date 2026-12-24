import type { BufferGeometry } from 'three';
import { FULL_TURN, type Triple } from '../../core/maths';
import type { Random } from '../../core/random';
import {
  addBerry,
  addPetals,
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
  // both halves of ours (the lower is turned from the camera, and narrow). The line from stalk to
  // tip lies along its midrib, which is pale and thick: until 24 December 2026 it crossed it, and
  // no leaf of the hedge had a midrib at all.
  picture: { width: 512, height: 256, stalk: [66, 146], tip: [412, 143], midribBows: 9.5 },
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
  // (the lower ones in the upper ones' shade: all of one tone, a hedge from twenty paces was a haze
  // with no leaf's edge in it)
  laidOpen: { rises: [0.5, 0.1], bendsBack: 0.25, shades: [1.32, 0.68] },
  fold: 0.16,
  facesAcross: { atMidrib: -0.06, atEdge: 0.42 },
  differs: { sways: 0.1, rolls: 0.34, waves: 0.14 },
  // (a clear yellow going brown, on one rosette in three: a pale yellow-green on every rosette
  // was "one glowing leaf each", and none at all is not the plant either)
  yellowed: { share: 0.05, tint: [1.22, 0.98, 0.6] },
};

/** Its midrib: so many dots wide at the stalk and at the tip, and so pale. */
const MIDRIB = { wideAtStalk: 8, wideAtTip: 2, pieces: 12, colour: 'rgba(190, 210, 140, 0.34)' };

/**
 * The leaf's picture with its midrib drawn along the line it is read along: thick and near white
 * on the plant, it is what tells the leaf's upper side from a smooth green paddle, and drawn at a
 * leaf's size on the screen the photograph's own was gone.
 */
export function withNaupakasMidrib(picture: HTMLCanvasElement): HTMLCanvasElement {
  const context = picture.getContext('2d');
  if (context === null) throw new Error("the naupaka's leaf cannot be drawn on");
  const { stalk, tip, midribBows = 0 } = NAUPAKA_LEAF.picture;
  const at = (share: number): readonly [number, number] => [
    stalk[0] + (tip[0] - stalk[0]) * share,
    stalk[1] + (tip[1] - stalk[1]) * share - midribBows * 4 * share * (1 - share),
  ];
  context.strokeStyle = MIDRIB.colour;
  for (let piece = 0; piece < MIDRIB.pieces; piece++) {
    const share = piece / MIDRIB.pieces;
    context.lineWidth = MIDRIB.wideAtStalk + (MIDRIB.wideAtTip - MIDRIB.wideAtStalk) * share;
    context.beginPath();
    context.moveTo(...at(share));
    context.lineTo(...at((piece + 1) / MIDRIB.pieces));
    context.stroke();
  }
  return picture;
}

// What marks the plant: white half-flowers, a fan of five petals to one side as if the other half
// had been torn away, and white berries the size of a pea, in the joints of the leaves. One shape
// of rosette in four is in flower and one in fruit.
const PLAIN = plainSpotOf(NAUPAKA_LEAF.picture);
const IN_FLOWER = 1;
const IN_FRUIT = 3;
// (lengths as shares of the longest leaf's; a flower stands so far out from the rosette's middle
// and so far up)
const FLOWER = {
  count: 5,
  petals: 5,
  // (as long as the last joint of a thumb: half as long again and square-ended, they were
  // "cream scraps with a serrated edge" among the leaves)
  long: 0.095,
  wide: 0.017,
  // (out among the outer leaves, where it is seen between them: in by the middle it was hidden
  // in the cup)
  out: [0.42, 0.62] as const,
  up: [0.3, 0.46] as const,
  fansOver: 2.9,
  // (round-ended: five petals each run to a point were "jagged pale star cut-outs" among the
  // leaves, for two rounds of critics)
  blunt: 0.45,
  flares: 0.3,
  petal: [1, 1, 0.96] as Triple,
  throat: [0.96, 0.93, 0.7] as Triple,
};
const BERRY = {
  count: 4,
  // (a pea's: twice this, it was a marble)
  radius: 0.026,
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
  addPetals(gathered, FLOWER, centre, across, along, normal, PLAIN);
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
      addBerry(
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
