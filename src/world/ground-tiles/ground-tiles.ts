import type { Texture } from 'three';
import type { RandomStreams } from '../../core/random';
import type { GroundTile } from './ground-tile';
import { createGravelTile } from './gravel-tile';
import { createLitterTile } from './litter-tile';
import { createLowPlantsTile } from './low-plants-tile';
import { createSandTile } from './sand-tile';
import { createWrackTile } from './wrack-tile';

// Pictures of what lies on the island's ground, each seen from straight above and painted once at
// start-up: the ground's colouring lays them over the sand where its patterns and the map of the
// trees say each belongs (terrain-colour.glsl). In each, alpha is a rank: the colouring shows a
// thing only where its rank is above a threshold, so that one picture serves for a few stones on
// clean sand and for a bank of rubble.

export interface GroundTiles {
  /** Coral gravel and rubble. */
  gravel: GroundTile;
  /** Dead leaflets, dry leaves, twigs and husk. */
  litter: GroundTile;
  /** What the last tides left along the beach. */
  wrack: GroundTile;
  /** Creepers and seedlings. */
  lowPlants: GroundTile;
  /** The relief of loose dry sand, with the bits of coral and shell that lie on it (sand-tile.ts). */
  sand: Texture;
}

/** `maxAnisotropy` is the most anisotropic filtering the graphics card offers. */
export function createGroundTiles(randomStream: RandomStreams, maxAnisotropy: number): GroundTiles {
  const tiles = {
    gravel: createGravelTile(randomStream('gravel tile')),
    litter: createLitterTile(randomStream('litter tile')),
    wrack: createWrackTile(randomStream('wrack tile')),
    lowPlants: createLowPlantsTile(randomStream('low plants tile')),
  };
  const sand = createSandTile(randomStream('sand tile'));
  // The ground is seen at a low angle, where plain filtering would blur these to nothing a few steps off.
  const pictures = [...Object.values(tiles).map((tile) => tile.texture), sand];
  for (const picture of pictures) picture.anisotropy = Math.min(4, maxAnisotropy);
  return { ...tiles, sand };
}
