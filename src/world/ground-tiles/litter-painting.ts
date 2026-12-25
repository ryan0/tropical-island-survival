import {
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  RepeatWrapping,
  RGBAFormat,
} from 'three';
import type { Random } from '../../core/random';
import { addSmoothNoise } from '../sea-bed/floor-painting';
import type { GroundTile } from './ground-tile';
import type { LitterPiece } from './litter-pieces';
import { createLitterPicture, paintBlade, type LitterPicture, type Rgb } from './litter-raster';
import { litterTileConfig } from './litter-tile-config';
import { alphaOf, alphasByGround, laidAs } from './thing-ranks';

const { size: SIZE } = litterTileConfig;
// The average colour and the spread of ranks are taken from every so many dots: as good as from all of them, in a third of the
// time. (Odd, so that the dots taken are not the same columns in every row.)
const DOTS_SAMPLED_EVERY = 3;

/** Red, green, blue and rank for each dot. */
function finishPicture({ colour, laid, ranks }: LitterPicture): {
  data: Uint8Array<ArrayBuffer>;
  average: [number, number, number];
} {
  const dotsOf = new Uint32Array(ranks.length);
  let covered = 0;
  let red = 0;
  let green = 0;
  let blue = 0;
  for (let dot = 0; dot < laid.length; dot += DOTS_SAMPLED_EVERY) {
    const order = laid[dot] | 0;
    if (order === 0) continue;
    dotsOf[order]++;
    covered++;
    red += colour[dot * 3];
    green += colour[dot * 3 + 1];
    blue += colour[dot * 3 + 2];
  }
  const average: [number, number, number] = [red / covered, green / covered, blue / covered];
  const alphas = alphasByGround(dotsOf);

  // Bare dots take the litter's average colour, so that filtering and mipmaps never bring in black.
  const [bareRed, bareGreen, bareBlue] = average;
  const data = new Uint8Array(laid.length * 4);
  for (let dot = 0; dot < laid.length; dot++) {
    const at = dot * 4;
    const isBare = laid[dot] === 0;
    // A Uint8Array keeps only whole numbers and wraps above 255, so each channel is rounded and held to it.
    data[at] = Math.min(255, (isBare ? bareRed : colour[dot * 3]) * 255 + 0.5);
    data[at + 1] = Math.min(255, (isBare ? bareGreen : colour[dot * 3 + 1]) * 255 + 0.5);
    data[at + 2] = Math.min(255, (isBare ? bareBlue : colour[dot * 3 + 2]) * 255 + 0.5);
    data[at + 3] = alphaOf(laid[dot], alphas);
  }
  return { data, average };
}

// A layer of crumbs' rank falls to nothing where the sand stands this share of its height above it.
const MATS_EDGE = 0.15;

/** A layer of crumbs, each a few dots of the picture. */
export interface Mat {
  random: Random;
  colours: readonly Rgb[];
  /** How high it stands from place to place, as smooth noise: how many dots across, and how much of its height. */
  heights: readonly { dots: number; share: number }[];
  /** The share of its height that is under the sand. */
  buried: number;
  /** How much of the ranks it is given, as a share of the things' own. */
  shareOfRanks: number;
  /** How light its lowest crumb is, the highest being 1; and how far one crumb's lightness strays from the next's. */
  darkest: number;
  lightnessSpread: number;
}

function layMat({ colour, laid, noise }: LitterPicture, mat: Mat, orders: number): void {
  const height = new Float32Array(SIZE * SIZE).fill(0.5);
  for (const { dots, share } of mat.heights) addSmoothNoise(mat.random, height, dots, share / 2);
  const last = mat.colours.length - 1;
  const { buried, darkest, lightnessSpread } = mat;
  const perShare = 1 / (1 - buried);
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const at = y * SIZE + x;
      const aboveSand = (height[at] - buried) * perShare;
      // (its edge falls off as a thing's does: thing-ranks.ts)
      if (aboveSand <= -MATS_EDGE) continue;
      const share = Math.max(0, aboveSand);

      // (the same random numbers twice: which of the colours a crumb is, and how light a dot of it)
      const crumb = noise[((y >> 1) & 255) * 256 + ((x >> 1) & 255)];
      const fine = noise[((y + 91) & 255) * 256 + ((x + 37) & 255)];
      const light =
        (darkest + (1 - darkest) * share) * (1 + lightnessSpread * (1.3 * crumb + 0.7 * fine));
      const ofCrumb = mat.colours[Math.round((crumb + 0.5) * last)];
      colour[at * 3] = ofCrumb[0] * light;
      colour[at * 3 + 1] = ofCrumb[1] * light;
      colour[at * 3 + 2] = ofCrumb[2] * light;
      laid[at] = laidAs(
        Math.max(1, Math.ceil(share * orders)),
        Math.min(1, 1 + aboveSand / MATS_EDGE),
      );
    }
  }
}

/**
 * Things lying on the ground, painted in the order they are given, the lowest first. Red, green and
 * blue are the things' own colours; alpha is each thing's rank (0 where nothing lies), so that a
 * shader showing only what is above a threshold thins a thick mat down to a few things on clean
 * sand. It wraps at the edges, and one repeat covers `span` metres.
 *
 * `mat`, where there is one, is what they lie on: a layer of crumbs too small to paint one by one.
 *
 * Every thing is painted straight into the dots rather than on a canvas: a canvas keeps its colour
 * multiplied by alpha, losing it where alpha is low, and thousands of canvas calls cost too much
 * at start-up.
 */
export function paintLitter(
  pieces: readonly LitterPiece[],
  background: Rgb,
  span: number,
  mat?: Mat,
): GroundTile {
  const ofMat = mat === undefined ? 0 : Math.ceil(mat.shareOfRanks * pieces.length);
  const picture = createLitterPicture(background, ofMat + pieces.length);
  if (mat !== undefined) layMat(picture, mat, ofMat);
  pieces.forEach((piece, index) => {
    for (const blade of piece.blades) paintBlade(picture, blade, piece.look, ofMat + index + 1);
  });
  const { data, average } = finishPicture(picture);

  const texture = new DataTexture(data, SIZE, SIZE, RGBAFormat);
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.generateMipmaps = true;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.magFilter = LinearFilter;
  texture.needsUpdate = true;
  return { texture, span, averageColour: average };
}
