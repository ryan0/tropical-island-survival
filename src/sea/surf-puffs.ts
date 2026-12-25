import {
  ClampToEdgeWrapping,
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  RGBAFormat,
} from 'three';
import { createCanvas } from '../core/canvas';
import { glslFloat } from '../shaders/defines';
import surfPuffs from './pictures/surf-puffs.webp';

// The puffs of spray a breaking wave throws up (surf-cloud.vert.glsl), worked out beforehand as
// things with depth, each shading itself (tools/spray-pictures/bake-puffs.ts). The file is grey and
// holds a row for each thing known of them; the shader wants the four in one dot.
//
//   red            how deep the spray is there, as what it would cover (0 none, 1 much)
//   green          how much light from above gets to what is seen there
//   blue, alpha    the same of light from the right, and from the left

export const surfPuffsFile = surfPuffs;
const ROWS = 4;

/** So many puffs side by side in a row: the first of them billows, the rest thrown up from a point at their foot. */
export const surfPuffsDefines = {
  PUFFS_IN_PICTURE: glslFloat(8),
  BILLOWS_IN_PICTURE: glslFloat(5),
};

export function createSurfPuffsPicture(file: HTMLImageElement): DataTexture {
  const { width } = file;
  const height = file.height / ROWS;
  const { canvas, context } = createCanvas(width, file.height, 'the puffs of spray');
  context.drawImage(file, 0, 0);
  const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
  const dots = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      for (let row = 0; row < ROWS; row++) {
        // (the texture's first row is its lowest, the file's its highest)
        dots[(y * width + x) * 4 + row] = data[(((row + 1) * height - 1 - y) * width + x) * 4];
      }
    }
  }
  const picture = new DataTexture(dots, width, height, RGBAFormat);
  picture.wrapS = picture.wrapT = ClampToEdgeWrapping;
  picture.magFilter = LinearFilter;
  picture.minFilter = LinearMipmapLinearFilter;
  picture.generateMipmaps = true;
  picture.needsUpdate = true;
  return picture;
}
