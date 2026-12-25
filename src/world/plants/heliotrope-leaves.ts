import type { BufferGeometry } from 'three';
import { type Triple, GOLDEN_ANGLE } from '../../core/maths';
import type { Random } from '../../core/random';
import { addBerry } from './rosette-flowers';
import { createRosette } from './leaf-rosettes';
import { plainSpotOf } from './plain-patch';
import type { Gathered } from './rosette-leaf';
import { withItsMidribAndMargin, type LeafsLines } from './leaf-outline';
import type { RosetteLeaf } from './rosette-leaf';
import { withItsBroadTonesEvened } from './photographs';

// Tree heliotrope's leaf and its rosette (leaf-rosettes.ts builds them), with its buds: at every
// twig's end a whorl of soft, pale, spoon-shaped leaves a hand long, silky with fine down, and in
// the middle of many a tight ball of green-white buds.

const HELIOTROPE_LEAF: RosetteLeaf = {
  name: 'a rosette of tree heliotrope',
  // The leaf in the picture (pictures/heliotrope-leaf.webp, 512 by 256): the outer two fifths
  // of one leaf's face, which is all of it that its neighbours leave clear in the photograph,
  // laid along the whole of ours. The half below its midrib is read (the other has a brown
  // blemish that every leaf would wear).
  picture: { width: 512, height: 256, stalk: [20, 117], tip: [440, 62], readsOtherHalf: true },
  // (two and a half times as long as wide, widest two thirds of the way along, its tip blunt)
  outline: [
    [0.12, 0.04],
    [0.3, 0.1],
    [0.5, 0.168],
    [0.66, 0.205],
    [0.8, 0.19],
    [0.9, 0.14],
    [0.96, 0.08],
    [1, 0],
  ],
  readInside: { edge: 0.8, fromStalk: 0.04 },
  leaves: 14,
  // (an open whorl: the outer leaves stand out nearly level and droop at the tip)
  rises: [1.3, 0.5],
  lengths: [0.45, 1],
  bendsBack: [0.05, 0.55],
  curlsUnder: 0.5,
  shades: [1.12, 0.94],
  laidOpen: { rises: [0.5, 0.1], bendsBack: 0.25, narrower: 0.74, shades: [1.3, 0.72] },
  fold: 0.22,
  claspsItsShoot: { down: 0.035, out: [0.006, 0.012] },
  facesAcross: { atMidrib: -0.08, atEdge: 0.3 },
  differs: { sways: 0.08, rolls: 0.35, waves: 0.12 },
  // (few: a twentieth of the crown's dots were bright yellow, and the photographs have next to none)
  yellowed: { share: 0.015, tint: [1.18, 1.02, 0.68] },
};

// (the down stands out silver along its edge, and its midrib is broad and pale)
const LINES: LeafsLines = {
  midrib: { wideAtStalk: 11, wideAtTip: 3, colour: 'rgba(196, 208, 150, 0.42)' },
  margin: { wide: 6, colour: 'rgba(222, 230, 196, 0.42)' },
};
/** The part of its picture that is all leaf (dots), and how far the broad tones in it are evened out. */
const ALL_LEAF = { from: [30, 112], to: [330, 230], evened: 0.85 } as const;

/**
 * The leaf's picture as it is drawn, its broad tones evened: two fifths of one leaf laid along the
 * whole of ours, the yellow between its veins was patches as broad as a finger, and near the eye
 * the crown was tie-dyed.
 */
export function asAHeliotropesLeaf(picture: HTMLCanvasElement): HTMLCanvasElement {
  return withItsMidribAndMargin(withItsBroadTonesEvened(picture, ALL_LEAF), HELIOTROPE_LEAF, LINES);
}

const PLAIN = plainSpotOf(HELIOTROPE_LEAF.picture);
/** Two shapes of rosette in four hold a ball of buds in the middle. */
const IN_BUD: readonly number[] = [0, 2];
// (lengths as shares of the longest leaf's: so many buds, each so large, on a ball so large,
// standing so far up out of the rosette's middle)
const BUDS = {
  count: 14,
  radius: 0.042,
  ball: 0.1,
  // (clear of the young leaves that stand up round it: lower, it was hidden among them)
  up: 0.46,
  // (a pale green: nearer white, each bud was a white square in its rosette's picture)
  colour: [0.8, 0.88, 0.55] as Triple,
};

/** What a rosette of tree heliotrope bears beside its leaves: on some, a ball of buds. */
function adorn(gathered: Gathered, which: number, random: Random): void {
  if (!IN_BUD.includes(which)) return;
  for (let bud = 0; bud < BUDS.count; bud++) {
    const round = bud * GOLDEN_ANGLE + random() * 0.5;
    // (evenly from the ball's top to a little under its middle: the rest is hidden by them)
    const height = 1 - (1.4 * (bud + 0.5)) / BUDS.count;
    const level = Math.sqrt(1 - height * height);
    addBerry(
      gathered,
      [
        Math.cos(round) * level * BUDS.ball,
        BUDS.up + height * BUDS.ball,
        Math.sin(round) * level * BUDS.ball,
      ],
      BUDS.radius,
      BUDS.colour,
      PLAIN,
      true,
    );
  }
}

/** One of tree heliotrope's four shapes of rosette; `isLaidOpen` for its picture on a card. */
export function createHeliotropeRosette(which: number, isLaidOpen = false): BufferGeometry {
  return createRosette(HELIOTROPE_LEAF, which, isLaidOpen, adorn);
}
