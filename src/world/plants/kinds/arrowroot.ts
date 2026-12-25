import { withItsStalk } from '../arrowroot';
import { hedgeEnds } from '../growing-places';
import { cutOutLook } from '../looks/cut-out-look';
import { tonedWhole } from '../looks/plant-picture';
import type { KindDependencies, PlantKind } from '../plant-kind';
import { looksConfig } from '../looks/looks-config';

/** Arrowroot, half wild: behind the hedge, and most of all under the palms. */
export function arrowrootKind(dependencies: KindDependencies): PlantKind {
  const { models, photographs, landmarks } = dependencies;
  const { isUnderAPalm } = dependencies.places;
  const look = cutOutLook(
    withItsStalk(tonedWhole(photographs.arrowrootLeaf, looksConfig.tones.arrowrootLeaf)),
    looksConfig.leastLightOnALeaf.fern,
    dependencies,
  );
  return {
    name: 'arrowroot',
    parts: [{ model: models.arrowroot, ...look }],
    sizeAt(spot, random) {
      if (spot.grove > 0.5) return 0;
      if (spot.behindOcean < hedgeEnds(spot) - 1 || spot.behindLagoon < 4) return 0;
      const chance = isUnderAPalm(spot.x, spot.z) ? 0.7 : 0.4;
      if (random() > chance * landmarks.nearHome(spot.x, spot.z)) return 0;
      return 0.72 + random() * 0.5;
    },
    chooseColour(colour, random) {
      const brightness = 0.86 + random() * 0.26;
      const yellowing = random() ** 3;
      colour.setRGB(
        brightness * (1 + 0.35 * yellowing),
        brightness * (1 + 0.06 * yellowing),
        brightness * (1 - 0.2 * yellowing),
      );
    },
  };
}
