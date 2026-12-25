import { hedgeEnds, inBelt } from '../growing-places';
import { leafyLookFrom } from '../looks/leafy-look';
import type { KindDependencies, PlantKind } from '../plant-kind';
import { looksConfig } from '../looks/looks-config';
import { plantsConfig } from '../plants-config';

const { belts } = plantsConfig;

/**
 * Beach sunflower scrambles in the light at the wood's edge: along the back of the hedge and a
 * little way in among the small trees, and at the lagoon's fringe; none under the grove.
 */
export function beachSunflowerKind(dependencies: KindDependencies): PlantKind {
  const { models, photographs } = dependencies;
  const { fewerFarFromHome } = dependencies.places;
  const sunflower = leafyLookFrom(
    photographs.beachSunflower,
    looksConfig.tones.beachSunflower,
    dependencies,
    { blueOfGreen: looksConfig.blueOfGreen.beachSunflower },
  );
  return {
    name: 'beachSunflower',
    crownKind: 'shrub',
    parts: [{ model: models.beachSunflower, ...sunflower }],
    sizeAt(spot, random) {
      if (spot.grove > 0.3) return 0;
      const back = hedgeEnds(spot);
      const behindTheHedge = inBelt(spot.behindOcean, back - 2, back + 7, 1.5);
      const atTheLagoon = inBelt(spot.behindLagoon, 1, belts.lagoonFringe + 2, 1);
      const chance = Math.max(0.5 * behindTheHedge, 0.4 * atTheLagoon, 0.02);
      if (random() > chance * fewerFarFromHome(spot.x, spot.z)) return 0;
      return 0.65 + random() * 0.45;
    },
    chooseColour(colour, random) {
      const brightness = 0.9 + random() * 0.25;
      colour.setRGB(brightness * (0.95 + random() * 0.1), brightness, brightness * 0.95);
    },
  };
}
