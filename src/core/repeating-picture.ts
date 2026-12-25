import {
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  RepeatWrapping,
  RGBAFormat,
} from 'three';

/**
 * A square picture of four numbers to a dot that repeats every way, and is read smoothly from near and
 * from far. Of ground seen aslant, `anisotropy` says how many readings along the way may be taken.
 */
export function repeatingPicture(
  pixels: Uint8Array<ArrayBuffer>,
  size: number,
  anisotropy = 1,
): DataTexture {
  const picture = new DataTexture(pixels, size, size, RGBAFormat);
  picture.wrapS = RepeatWrapping;
  picture.wrapT = RepeatWrapping;
  picture.magFilter = LinearFilter;
  picture.minFilter = LinearMipmapLinearFilter;
  picture.generateMipmaps = true;
  picture.anisotropy = anisotropy;
  picture.needsUpdate = true;
  return picture;
}
