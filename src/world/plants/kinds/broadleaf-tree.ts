import { mix, smoothstep } from '../../../core/maths';
import { createCordiaSpray } from '../cordia-leaves';
import { hedgeEnds } from '../growing-places';
import { treeBark } from '../looks/bark-look';
import { rosetteLook } from '../looks/rosette-look';
import type { KindDependencies, PlantKind } from '../plant-kind';
import { plantsConfig } from '../plants-config';

const { rosettes } = plantsConfig;

/**
 * Cordia: small spreading trees at the edge of the woodland and round home, in the islet's middle.
 */
export function broadleafTreeKind(dependencies: KindDependencies): PlantKind {
  const { models, photographs, landmarks, isletZones } = dependencies;
  const { look, asLeaves } = rosetteLook(
    {
      leaf: photographs.cordiaLeaf,
      tone: plantsConfig.tones.cordiaLeaf,
      createShape: createCordiaSpray,
      atMost: rosettes.atMostOfATree,
      through: rosettes.through,
      opens: plantsConfig.closeUpOpensOnATree,
      // (a dense crown, looked up into from under it)
      lightInItsShade: plantsConfig.lightInARoofsShade,
    },
    dependencies,
  );
  const bark = treeBark(photographs.cordiaBark, plantsConfig.barks.cordia, dependencies);
  return {
    name: 'broadleafTree',
    crownKind: 'tree',
    parts: [
      // (its larger trees are old ones, of another shape)
      {
        model: models.broadleafTree,
        ...look,
        sprigAsLeaves: asLeaves,
        tint: plantsConfig.cordiaLeavesTint,
        larger: {
          model: models.broadleafTreeOld,
          fromSize: plantsConfig.broadleafTreeIsOldFromSize,
          grown: 1,
        },
      },
      {
        isWood: true,
        model: models.broadleafTreeWood,
        material: bark,
        larger: {
          model: models.broadleafTreeOldWood,
          fromSize: plantsConfig.broadleafTreeIsOldFromSize,
          grown: 1,
        },
      },
    ],
    sizeAt(spot, random) {
      if (spot.grove > 0.2) return 0;
      // In a gap between two stands of palms they close the shore to the eye, from the hedge's
      // back in, their crowns out over it: what is seen of a real islet from its beach or
      // from the sea is a wall of leaves with the palms standing out of the top of it.
      const back = hedgeEnds(spot);
      const inAGap = 1 - isletZones.palmStand(spot.x, spot.z);
      const atTheFront = smoothstep(back - 8, back - 5, spot.behindOcean);
      const clearOfTheLagoon = smoothstep(3, 5, spot.behindLagoon);
      if (random() < 0.85 * inAGap * atTheFront * clearOfTheLagoon) {
        const upTheRamp = smoothstep(back - 6, back + 6, spot.behindOcean);
        return mix(1.0, 1.45, upTheRamp) * (0.85 + random() * 0.35);
      }
      const isInTheMiddle = spot.behindOcean > back + 3 && spot.behindLagoon > 5;
      if (!isInTheMiddle) return 0;
      // (they are home's own shade, thick within a walk of the clearing; and they stand among
      // the palms all round, or a shore of those alone is trunks with the sky between them)
      const nearHome = landmarks.nearHome(spot.x, spot.z);
      const farFromHome = landmarks.farFromHome(spot.x, spot.z);
      const chance = spot.isInAGroup ? 0.8 : Math.max(0.17 * nearHome ** 3, 0.1 * farFromHome);
      if (random() > chance) return 0;
      return 0.9 + random() * 0.8;
    },
    chooseColour(colour, random) {
      const brightness = 0.74 + random() * 0.22;
      colour.setRGB(brightness * 0.88, brightness, brightness * 0.84);
    },
  };
}
