import { FULL_TURN, mix, smoothstep } from '../../../core/maths';
import { worldConfig } from '../../world-config';
import { treeBark } from '../looks/bark-look';
import { rosetteLook } from '../looks/rosette-look';
import { createPisoniaSpray } from '../pisonia-leaves';
import type { KindDependencies, PlantKind } from '../plant-kind';
import { plantsConfig } from '../plants-config';

const { rosettes } = plantsConfig;
const { grove } = worldConfig.isletZones;
// The trees are tried for between the grove's own directions and this many degrees beyond.
const GROVE_TRIED_BEYOND = 3;
const A_DEGREE = FULL_TURN / 360;

/**
 * Pisonia, the tall pale-trunked trees of the grove. They stand crown to crown, the smaller at its
 * edge.
 */
export function groveTreeKind(dependencies: KindDependencies): PlantKind {
  const { models, photographs } = dependencies;
  // (its roof is far overhead: none of its sprays is drawn leaf by leaf. It is looked at from
  // underneath, where its leaves glow with the light that comes through the ones above.)
  const { look } = rosetteLook(
    {
      leaf: photographs.pisoniaLeaf,
      tone: plantsConfig.tones.pisoniaLeaf,
      createShape: createPisoniaSpray,
      atMost: 0,
      through: rosettes.through,
      lightInItsShade: plantsConfig.lightInARoofsShade,
    },
    dependencies,
  );
  const bark = treeBark(photographs.pisoniaBark, plantsConfig.barks.pisonia, dependencies);
  return {
    name: 'groveTree',
    crownKind: 'tree',
    triedBetween: [
      (grove.fromDirection - GROVE_TRIED_BEYOND) * A_DEGREE,
      (grove.toDirection + GROVE_TRIED_BEYOND) * A_DEGREE,
    ],
    parts: [
      // (its larger trees are old ones, of another shape: so that no tree stands beside its twin)
      {
        model: models.groveTree,
        ...look,
        larger: {
          model: models.groveTreeOld,
          fromSize: plantsConfig.groveTreeIsOldFromSize,
          grown: 1,
        },
      },
      {
        isWood: true,
        model: models.groveTreeWood,
        material: bark,
        larger: {
          model: models.groveTreeOldWood,
          fromSize: plantsConfig.groveTreeIsOldFromSize,
          grown: 1,
        },
      },
    ],
    sizeAt(spot, random) {
      if (spot.grove < 0.5) return 0;
      // (of nearly one height, so that their roofs meet: from 0.63 to 1.18 of it, a small
      // tree's roof stood metres under its neighbour's with sky between)
      return mix(0.86, 1.0, smoothstep(0.5, 1, spot.grove)) * (0.92 + random() * 0.2);
    },
    chooseColour(colour, random) {
      const brightness = 0.84 + random() * 0.2;
      colour.setRGB(brightness, brightness, brightness);
    },
  };
}
