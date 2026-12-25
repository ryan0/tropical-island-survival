import { paintBayCedarShoots } from '../bay-cedar-picture';
import { hedgeBegins, inBelt } from '../growing-places';
import { cutOutLook } from '../looks/cut-out-look';
import { tonedWhole } from '../looks/plant-picture';
import type { KindDependencies, PlantKind } from '../plant-kind';
import { looksConfig } from '../looks/looks-config';

/**
 * Bay cedar, on open sand in the salt: at the hedge's front, and at the lagoon's edge, where
 * nothing taller shades it.
 */
export function bayCedarKind(dependencies: KindDependencies): PlantKind {
  const { models, photographs } = dependencies;
  const { isUnderATree, maySeaReach, fewerFarFromHome } = dependencies.places;
  const look = cutOutLook(
    paintBayCedarShoots(tonedWhole(photographs.bayCedar, looksConfig.tones.bayCedar)),
    looksConfig.leastLightOnALeaf.ofABush,
    dependencies,
    'leaves on their twigs',
  );
  return {
    name: 'bayCedar',
    parts: [{ model: models.bayCedar, ...look }],
    sizeAt(spot, random) {
      // (none where the sea may reach, as the hedge's young: it would be drawn twice)
      if (maySeaReach(spot)) return 0;
      if (isUnderATree(spot.x, spot.z)) return 0;
      const front = hedgeBegins(spot);
      const atTheHedgesFront = inBelt(spot.behindOcean, front - 5, front + 1, 1);
      const atTheLagoon = inBelt(spot.behindLagoon, 0, 3, 1);
      const chance = Math.max(atTheHedgesFront, 0.6 * atTheLagoon);
      if (random() > chance * fewerFarFromHome(spot.x, spot.z)) return 0;
      return 0.5 + random() ** 1.4 * 0.75;
    },
    chooseColour(colour, random) {
      const brightness = 0.9 + random() * 0.24;
      colour.setRGB(brightness * (0.94 + random() * 0.12), brightness, brightness);
    },
  };
}
