import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RGBAFormat } from 'three';
import { clamp, type Rgb } from '../core/maths';

/**
 * A picture an animal wears, painted dot by dot from its lowest row up; `sharpness` is how many reads the graphics
 * card may make along a surface seen edge on (its anisotropy).
 */
export function createSkinPicture(
  width: number,
  height: number,
  colourAt: (column: number, row: number) => Rgb,
  sharpness = 1,
): DataTexture {
  const dots = new Uint8Array(width * height * 4);
  for (let row = 0, dot = 0; row < height; row++) {
    for (let column = 0; column < width; column++, dot += 4) {
      const colour = colourAt(column, row);
      for (let channel = 0; channel < 3; channel++) {
        dots[dot + channel] = Math.round(255 * clamp(colour[channel], 0, 1));
      }
      dots[dot + 3] = 255;
    }
  }
  const picture = new DataTexture(dots, width, height, RGBAFormat);
  picture.magFilter = LinearFilter;
  picture.minFilter = LinearMipmapLinearFilter;
  picture.generateMipmaps = true;
  picture.anisotropy = sharpness;
  picture.needsUpdate = true;
  return picture;
}
