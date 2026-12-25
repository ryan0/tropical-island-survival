import type { BufferGeometry } from 'three';
import { createFallenLeaf, type RosetteLeaf } from './rosette-leaf';
import { createRosette } from './leaf-rosettes';

// Pisonia's leaf and the spray it grows in (leaf-rosettes.ts builds them): at a twig's end a
// loose whorl of large, soft, light-green leaves, each a broad pointed oval on a short stalk,
// hanging more than standing.

const PISONIA_LEAF: RosetteLeaf = {
  name: 'a spray of pisonia',
  // The leaf in the picture (pictures/pisonia-leaf.webp, 512 by 256), stalk at the left and tip
  // at the right. The half below its midrib is read: a small curled leaf lies against the other.
  picture: { width: 512, height: 256, stalk: [36, 144], tip: [474, 113], readsOtherHalf: true },
  // (a short stalk, then a broad oval a little under twice as long as wide, widest half way
  // along, blunt, with a short point)
  outline: [
    [0.06, 0.012],
    [0.1, 0.06],
    [0.22, 0.21],
    [0.4, 0.3],
    [0.58, 0.295],
    [0.75, 0.235],
    [0.89, 0.13],
    [0.96, 0.055],
    [1, 0],
  ],
  readInside: { edge: 0.88, fromStalk: 0.06 },
  // (along the end of a shoot, the old ones hanging: in a whorl from one point, its picture
  // on a card was a star, "a maple's leaf")
  // (few, and large: a roof of its leaves is coarse, each a hand and a half long)
  leaves: 6,
  rises: [0.45, -0.25],
  lengths: [0.7, 1],
  alongAShoot: { from: -0.5, to: 0.3, splay: 2.3, twig: [0.62, 0.6, 0.52] },
  bendsBack: [0.1, 0.75],
  shades: [1.1, 0.95],
  laidOpen: { rises: [0.3, 0.02], bendsBack: 0.25, narrower: 0.85, shades: [1.3, 0.55] },
  fold: 0.16,
  facesAcross: { atMidrib: -0.06, atEdge: 0.24 },
  differs: { sways: 0.08, rolls: 0.35, waves: 0.18 },
  yellowed: { share: 0.06, tint: [1.3, 1.05, 0.55] },
};

/** One of Pisonia's four shapes of spray; `isLaidOpen` for its picture on a card. */
export function createPisoniaSpray(which: number, isLaidOpen = false): BufferGeometry {
  return createRosette(PISONIA_LEAF, which, isLaidOpen);
}

/** One of its leaves lying where it fell, curled a little as a dead leaf dries. */
export function createFallenPisoniaLeaf(): BufferGeometry {
  // (curled a little: by half as much again, one seen at the feet "looks propped on edge")
  return createFallenLeaf(PISONIA_LEAF, 0.28);
}
