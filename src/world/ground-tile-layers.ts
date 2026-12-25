import { DataTexture2DArray, type Texture } from 'three';

// The ground's big tiles as the layers of one picture.
//
// Chrome allows the graphics driver of Ryan's phone 13 pictures to a shader, and from its version
// 159 builds no shader that reads more: the ground would not be drawn at all. Read with its 16th,
// the shadows', the ground's shader lost that phone its graphics context in a few frames
// (docs/DEVICE_NOTES.md, "The plan for the ground's pictures", 30 November 2026). The four tiles
// are alike in everything but what is painted on them, so the shader can name them as one picture
// and say which layer it wants: 16 pictures come down to 13, and every dot is read as it was.
//
// It is WebGL 2's kind of picture. Where a browser has only WebGL 1 the first four stay four, and the
// other two are not read: loose sand is level there, and the sea leaves what the trees drop.

/** Which layer each tile is. The ground's shader is told the same numbers (terrain-materials.ts). */
export const GROUND_TILE_LAYERS = {
  gravel: 0,
  litter: 1,
  lowPlants: 2,
  seaBed: 3,
  sand: 4,
  wrack: 5,
} as const;

export type GroundTileName = keyof typeof GROUND_TILE_LAYERS;

interface Dots {
  data: Uint8Array;
  width: number;
  height: number;
}

/** What must be the same of them all, for one picture to hold them and be read as each was. */
const READ_ALIKE = [
  'format',
  'type',
  'wrapS',
  'wrapT',
  'minFilter',
  'magFilter',
  'anisotropy',
  'generateMipmaps',
  'flipY',
] as const;

/**
 * The one picture of them all. Each tile's own picture is left holding its dots as a part of the
 * one picture's, not a copy: a browser that reads the four apart has the same dots to read.
 */
export function createGroundTileLayers(tiles: Record<GroundTileName, Texture>): DataTexture2DArray {
  const names = Object.keys(GROUND_TILE_LAYERS) as GroundTileName[];
  const first = tiles[names[0]];
  const { width, height } = first.image as Dots;
  for (const name of names) {
    const tile = tiles[name];
    const dots = tile.image as Dots;
    const differs =
      dots.width !== width ||
      dots.height !== height ||
      READ_ALIKE.some((setting) => tile[setting] !== first[setting]);
    if (differs) throw new Error(`The ground's ${name} tile is not read as its other tiles are`);
  }

  const dotsOfOne = width * height * 4;
  const all = new Uint8Array(new ArrayBuffer(dotsOfOne * names.length));
  for (const name of names) {
    const from = GROUND_TILE_LAYERS[name] * dotsOfOne;
    all.set((tiles[name].image as Dots).data, from);
    tiles[name].image = { data: all.subarray(from, from + dotsOfOne), width, height };
  }

  const layers = new DataTexture2DArray(all, width, height, names.length);
  for (const setting of READ_ALIKE) Object.assign(layers, { [setting]: first[setting] });
  layers.needsUpdate = true;
  return layers;
}
