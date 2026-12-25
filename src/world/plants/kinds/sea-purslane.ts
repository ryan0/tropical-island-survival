import { hedgeBegins, inBelt } from '../growing-places';
import { cutOutLook } from '../looks/cut-out-look';
import { tonedWhole } from '../looks/plant-picture';
import type { KindDependencies, PlantKind } from '../plant-kind';
import { looksConfig } from '../looks/looks-config';
import { withItsRunnerAndFlower } from '../sea-purslane-picture';

/**
 * Sea purslane: mats on the sand at the lagoon's edge, a little above where the water comes, and
 * here and there in front of the ocean's hedge.
 */
export function seaPurslaneKind(dependencies: KindDependencies): PlantKind {
  const { models, photographs } = dependencies;
  const { maySeaReach, fewerFarFromHome } = dependencies.places;
  const look = cutOutLook(
    withItsRunnerAndFlower(tonedWhole(photographs.seaPurslane, looksConfig.tones.seaPurslane)),
    looksConfig.leastLightOnALeaf.ofABush,
    dependencies,
  );
  return {
    name: 'seaPurslane',
    parts: [
      {
        model: models.seaPurslane,
        ...look,
        larger: { model: models.otherSeaPurslane, fromSize: 0.95, grown: 1 },
      },
    ],
    sizeAt(spot, random) {
      if (maySeaReach(spot)) return 0;
      const atTheLagoon = inBelt(spot.behindLagoon, -4, 1.5, 1);
      const front = hedgeBegins(spot);
      const atTheHedgesFront = inBelt(spot.behindOcean, front - 4, front, 1);
      const chance = Math.max(atTheLagoon, 0.35 * atTheHedgesFront);
      if (random() > chance * fewerFarFromHome(spot.x, spot.z)) return 0;
      return 0.65 + random() * 0.6;
    },
    // (the harder it lives, the redder)
    chooseColour(colour, random) {
      const brightness = 0.9 + random() * 0.24;
      const reddened = random() ** 3;
      colour.setRGB(
        brightness * (1 + 0.2 * reddened),
        brightness * (1 - 0.1 * reddened),
        brightness * (1 - 0.05 * reddened),
      );
    },
  };
}
