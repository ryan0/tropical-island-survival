import {
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  RepeatWrapping,
  RGBAFormat,
} from 'three';

/**
 * A square picture, `side` dots each way and four bytes to a dot, that repeats in both directions
 * and blurs with distance. Of ground or water seen aslant, `anisotropy` says how many readings along
 * the way may be taken.
 * It is made of numbers and not of a canvas: a canvas keeps its colour multiplied by alpha, and
 * loses it wherever alpha is low.
 */
export function repeatingPicture(
  dots: Uint8Array<ArrayBuffer>,
  side: number,
  anisotropy = 1,
): DataTexture {
  const picture = new DataTexture(dots, side, side, RGBAFormat);
  picture.wrapS = RepeatWrapping;
  picture.wrapT = RepeatWrapping;
  picture.magFilter = LinearFilter;
  picture.minFilter = LinearMipmapLinearFilter;
  picture.generateMipmaps = true;
  picture.anisotropy = anisotropy;
  picture.needsUpdate = true;
  return picture;
}
