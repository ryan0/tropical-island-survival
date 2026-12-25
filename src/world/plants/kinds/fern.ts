import { paintFernFronds } from '../atoll-fern-picture';
import { hedgeEnds } from '../growing-places';
import { cutOutLook } from '../looks/cut-out-look';
import type { KindDependencies, PlantKind } from '../plant-kind';
import { looksConfig } from '../looks/looks-config';

/**
 * The fern: in the shade inland, under the palms and at the trees' feet and thickest at the grove's
 * edge, a few clumps together and then none for a way.
 */
export function fernKind(dependencies: KindDependencies): PlantKind {
  const { models } = dependencies;
  const { isUnderAPalm } = dependencies.places;
  const look = cutOutLook(paintFernFronds(), looksConfig.leastLightOnALeaf.fern, dependencies);
  return {
    name: 'fern',
    parts: [{ model: models.fern, ...look }],
    sizeAt(spot, random) {
      if (spot.behindOcean < hedgeEnds(spot) + 3 || spot.behindLagoon < 4) return 0;
      const inShade = isUnderAPalm(spot.x, spot.z) ? 0.5 : 0.12;
      const atTheGrove = spot.grove > 0.15 && spot.grove < 0.85 ? 0.8 : spot.grove * 0.3;
      // (where one has taken it creeps on, out to the edge of the shade)
      const creepsOn = spot.isInAGroup ? 2 : 1;
      if (random() > Math.max(inShade, atTheGrove) * creepsOn) return 0;
      return 0.6 + random() * 0.7;
    },
    chooseColour(colour, random) {
      const brightness = 0.85 + random() * 0.3;
      const yellowing = random() ** 2;
      colour.setRGB(
        brightness * (1 + 0.25 * yellowing),
        brightness,
        brightness * (1 - 0.2 * yellowing),
      );
    },
  };
}
