import { createRockMaterial } from '../../rocks/rock-material';
import { isOnTheTidesLine } from '../growing-places';
import type { KindDependencies, PlantKind } from '../plant-kind';
import { looksConfig } from '../looks/looks-config';

/**
 * Lumps of dead coral, scattered over the beach, thickest along the drift line and at the back where storms throw it.
 */
export function coralLumpKind(dependencies: KindDependencies): PlantKind {
  const { models, landmarks, uniforms } = dependencies;
  // (rock, finer in its pits and grain than the shore's boulders)
  const coralRock = createRockMaterial(looksConfig.coralLumpSurface, uniforms);
  return {
    name: 'coralLump',
    parts: [{ model: models.coralLump, material: coralRock }],
    sizeAt({ x, z, height }, random) {
      const isWhereItGathers = height > 1.45 || isOnTheTidesLine(height);
      if (random() > (isWhereItGathers ? 0.8 : 0.05) * landmarks.nearHome(x, z)) return 0;
      return 0.04 + random() * random() * 0.16;
    },
    chooseColour(colour, random) {
      const brightness = 0.62 + random() * 0.3;
      const warmth = random();
      colour.setRGB(
        brightness,
        brightness * (0.97 - 0.07 * warmth),
        brightness * (0.92 - 0.17 * warmth),
      );
    },
  };
}
