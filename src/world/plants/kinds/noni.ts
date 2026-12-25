import { hedgeEnds } from '../growing-places';
import { cutOutLook } from '../looks/cut-out-look';
import { tonedWhole } from '../looks/plant-picture';
import { withItsBark } from '../noni';
import type { KindDependencies, PlantKind } from '../plant-kind';
import { looksConfig } from '../looks/looks-config';

/** Noni, in the shade behind the hedge and at the woodland's edge, most of all under a tree. */
export function noniKind(dependencies: KindDependencies): PlantKind {
  const { models, photographs } = dependencies;
  const { isUnderATree, fewerFarFromHome } = dependencies.places;
  const look = cutOutLook(
    withItsBark(tonedWhole(photographs.noni, looksConfig.tones.noni)),
    looksConfig.leastLightOnALeaf.ofABush,
    dependencies,
    'leaves on their twigs',
  );
  return {
    name: 'noni',
    parts: [{ model: models.noni, ...look }],
    sizeAt(spot, random) {
      if (spot.grove > 0.6) return 0;
      if (spot.behindOcean < hedgeEnds(spot) || spot.behindLagoon < 5) return 0;
      const chance = isUnderATree(spot.x, spot.z) ? 0.75 : 0.2;
      if (random() > chance * fewerFarFromHome(spot.x, spot.z)) return 0;
      return 0.6 + random() * 0.55;
    },
    chooseColour(colour, random) {
      const brightness = 0.84 + random() * 0.3;
      colour.setRGB(brightness * (0.95 + random() * 0.16), brightness, brightness);
    },
  };
}
