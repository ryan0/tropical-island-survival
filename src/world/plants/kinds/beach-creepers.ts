import { between } from '../../../core/maths';
import { hedgeBegins, hedgeEnds, inBelt } from '../growing-places';
import { leafyLookFrom } from '../looks/leafy-look';
import type { KindDependencies, PlantKind } from '../plant-kind';
import { looksConfig } from '../looks/looks-config';
import { plantsConfig } from '../plants-config';

// The mats that lie on the sand: beach morning glory, and the beach pea.

const { belts } = plantsConfig;

export function beachCreeperKinds(dependencies: KindDependencies): PlantKind[] {
  const { models, photographs } = dependencies;
  const { fewerFarFromHome } = dependencies.places;
  const creeper = leafyLookFrom(
    photographs.beachCreeper,
    looksConfig.tones.beachCreeper,
    dependencies,
    {
      blueOfGreen: looksConfig.blueOfGreen.beachCreeper,
    },
  );
  const pea = leafyLookFrom(photographs.beachPea, looksConfig.tones.beachPea, dependencies);
  return [
    // The creepers: a mat of them out over the back of the ocean beach, further out and wider
    // the harder the sea beats; a thread of them behind the lagoon's; a few under the scrub.
    {
      name: 'vineMat',
      parts: [{ model: models.vineMat, ...creeper }],
      sizeAt(spot, random) {
        const onto = between(belts.creepersOntoBeach, spot.exposure);
        const onTheOceanBeach = inBelt(spot.behindOcean, -onto, hedgeBegins(spot) + 1.5, 1);
        const onTheLagoonBeach = inBelt(spot.behindLagoon, -0.5, 1.5, 0.7);
        const chance = Math.max(0.75 * onTheOceanBeach, 0.35 * onTheLagoonBeach, 0.02);
        if (random() > chance * fewerFarFromHome(spot.x, spot.z)) return 0;
        // (a mat is larger by having longer runners, in truth; its leaves are the size they are,
        // so ours are not made much larger or smaller)
        return 0.85 + random() * 0.45;
      },
      chooseColour(colour, random) {
        const brightness = 0.95 + random() * 0.3;
        colour.setRGB(brightness, brightness, brightness);
      },
    },
    // The beach pea: in the sun behind the hedge's back and among the small trees there, and a
    // little at the lagoon's fringe; none under the tall trees.
    {
      name: 'peaMat',
      parts: [{ model: models.peaMat, ...pea }],
      sizeAt(spot, random) {
        const back = hedgeEnds(spot);
        const behindTheHedge = inBelt(spot.behindOcean, back - 3, back + 9, 2);
        const atTheLagoon = inBelt(spot.behindLagoon, 1, 5, 1);
        const chance = Math.max(0.55 * behindTheHedge, 0.2 * atTheLagoon) * (1 - spot.grove);
        if (random() > chance * fewerFarFromHome(spot.x, spot.z)) return 0;
        return 0.8 + random() * 0.5;
      },
      chooseColour(colour, random) {
        const brightness = 0.9 + random() * 0.25;
        colour.setRGB(brightness, brightness, brightness);
      },
    },
  ];
}
