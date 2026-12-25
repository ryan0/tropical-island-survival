import { ClampToEdgeWrapping, DataTexture, LinearFilter, RGBAFormat, type Wrapping } from 'three';

/**
 * A picture of greys, for what glows in the night sky: `brightnessAt` is asked for each of its dots, 0 black
 * to 1 white. It has no mipmaps, so that the sky's shader may read it inside a branch.
 */
export function createGreyPicture(
  width: number,
  height: number,
  brightnessAt: (column: number, row: number) => number,
  wrapAcross: Wrapping = ClampToEdgeWrapping,
): DataTexture {
  const dots = new Uint8Array(width * height * 4);
  for (let row = 0, dot = 0; row < height; row++) {
    for (let column = 0; column < width; column++, dot += 4) {
      dots[dot] = dots[dot + 1] = dots[dot + 2] = Math.round(255 * brightnessAt(column, row));
      dots[dot + 3] = 255;
    }
  }
  const picture = new DataTexture(dots, width, height, RGBAFormat);
  picture.wrapS = wrapAcross;
  picture.wrapT = ClampToEdgeWrapping;
  picture.minFilter = picture.magFilter = LinearFilter;
  picture.needsUpdate = true;
  return picture;
}
