import type { BufferGeometry } from 'three';
import { createRosette, type RosetteLeaf } from './leaf-rosettes';

// Pisonia's leaf and the spray it grows in (leaf-rosettes.ts builds them): at a twig's end a
// loose whorl of large, soft, light-green leaves, each a broad pointed oval on a short stalk,
// hanging more than standing.

const PISONIA_LEAF: RosetteLeaf = {
  name: 'a spray of pisonia',
  // The leaf in the picture (pictures/pisonia-leaf.webp, 512 by 256), stalk at the left and tip
  // at the right. The half below its midrib is read: a small curled leaf lies against the other.
  picture: { width: 512, height: 256, stalk: [36, 144], tip: [474, 113], readsOtherHalf: true },
  // (a short stalk, then a broad oval a little under twice as long as wide, widest two fifths
  // of the way along, drawn out to a point)
  outline: [
    [0.06, 0.012],
    [0.1, 0.06],
    [0.22, 0.2],
    [0.4, 0.285],
    [0.58, 0.265],
    [0.75, 0.185],
    [0.9, 0.08],
    [1, 0],
  ],
  readInside: { edge: 0.88, fromStalk: 0.06 },
  // (along the end of a shoot, the old ones hanging: in a whorl from one point, its picture
  // on a card was a star, "a maple's leaf")
  leaves: 9,
  rises: [0.5, -0.3],
  lengths: [0.66, 1],
  alongAShoot: { from: -0.72, to: 0.2, splay: 1.15, twig: [0.62, 0.6, 0.52] },
  bendsBack: [0.1, 0.75],
  shades: [1.1, 0.95],
  laidOpen: { rises: [0.3, 0.02], bendsBack: 0.25 },
  fold: 0.16,
  facesAcross: { atMidrib: -0.06, atEdge: 0.24 },
  yellowed: { share: 0.06, tint: [1.3, 1.05, 0.55] },
};

/** One of Pisonia's four shapes of spray; `isLaidOpen` for its picture on a card. */
export function createPisoniaSpray(which: number, isLaidOpen = false): BufferGeometry {
  return createRosette(PISONIA_LEAF, which, isLaidOpen);
}
