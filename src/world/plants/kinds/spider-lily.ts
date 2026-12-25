import { hedgeBegins } from '../growing-places';
import { cutOutLook } from '../looks/cut-out-look';
import { tonedWhole } from '../looks/plant-picture';
import { softenedPicture, withItsVeinsDeepened } from '../photographs';
import type { KindDependencies, PlantKind } from '../plant-kind';
import { looksConfig } from '../looks/looks-config';
import { plantsConfig } from '../plants-config';
import { withItsPetals } from '../spider-lily-picture';

/** The lily's own picture, a stretch of its leaf and the white of its petals: a sprouted nut's leaves are drawn with it too. */
export function spiderLilyLook(dependencies: KindDependencies) {
  const { tones, blueOfGreen, softened } = looksConfig;
  const { by, rows, veinsDeepened } = softened.crinum;
  const leaf = softenedPicture(
    tonedWhole(dependencies.photographs.crinum, tones.crinum, blueOfGreen.crinum),
    by,
    rows,
  );
  return cutOutLook(
    withItsPetals(withItsVeinsDeepened(leaf, veinsDeepened)),
    looksConfig.leastLightOnALeaf.pale,
    dependencies,
  );
}

/** The spider lily, which islanders planted; a grown one is in flower. */
export function spiderLilyKind(
  dependencies: KindDependencies,
  look: ReturnType<typeof spiderLilyLook>,
): PlantKind {
  const { models, landmarks } = dependencies;
  return {
    name: 'rosette',
    parts: [
      {
        model: models.rosette,
        ...look,
        larger: {
          model: models.rosetteInFlower,
          fromSize: plantsConfig.lilyFlowersFromSize,
          grown: 1,
        },
      },
    ],
    sizeAt(spot, random) {
      if (spot.behindOcean < hedgeBegins(spot) + 4 || spot.grove > 0.5) return 0;
      if (random() > 0.9 * landmarks.nearHome(spot.x, spot.z) ** 2) return 0;
      // (an old one, waist to chest high, and round it the young it has thrown up, of every
      // size: all of an age and a stride apart they were "a planted border")
      return spot.isInAGroup ? 0.42 + random() * 0.66 : 0.98 + random() * 0.32;
    },
    chooseColour(colour, random) {
      const brightness = 0.82 + random() * 0.26;
      const yellowing = random();
      colour.setRGB(
        brightness * (1 + 0.14 * yellowing * yellowing),
        brightness,
        brightness * (1 - 0.25 * yellowing),
      );
    },
  };
}
