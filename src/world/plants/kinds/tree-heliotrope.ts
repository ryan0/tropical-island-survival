import { mix, smoothstep, between } from '../../../core/maths';
import { hedgeBegins, hedgeEnds, inBelt } from '../growing-places';
import { asAHeliotropesLeaf, createHeliotropeRosette } from '../heliotrope-leaves';
import { treeBark } from '../looks/bark-look';
import { rosetteLook } from '../looks/rosette-look';
import type { KindDependencies, PlantKind } from '../plant-kind';
import { looksConfig } from '../looks/looks-config';
import { plantsConfig } from '../plants-config';

const { belts, rosettes } = plantsConfig;

/**
 * Tree heliotrope, the small tree of the beach top: a belt of them behind the hedge and up through its back,
 * smaller towards the salt; and low round bushes of the same out among the creepers. It is the tree
 * of the atoll's narrow arms, so it thins less away from home than the rest.
 */
export function treeHeliotropeKind(dependencies: KindDependencies): PlantKind {
  const { models, photographs } = dependencies;
  // (a heliotrope's leaf is silky with down, and does not shine)
  const { look, asLeaves } = rosetteLook(
    {
      leaf: photographs.heliotropeLeaf,
      tone: looksConfig.tones.heliotropeLeaf,
      createShape: createHeliotropeRosette,
      // (its photograph's blotches are the light through one leaf, and not its veins)
      veinsDeepened: 0.15,
      prepare: asAHeliotropesLeaf,
      lightInItsShade: looksConfig.lightInAHeliotropesShade,
      atMost: rosettes.atMostOfATree,
      through: rosettes.throughAFeltedLeaf,
      opens: plantsConfig.closeUpOpensOnATree,
    },
    dependencies,
  );
  const bark = treeBark(photographs.heliotropeBark, looksConfig.barks.heliotrope, dependencies);
  return {
    name: 'treeHeliotrope',
    crownKind: 'tree',
    parts: [
      {
        model: models.treeHeliotrope,
        ...look,
        sprigAsLeaves: asLeaves,
        tint: looksConfig.heliotropeLeavesTint,
      },
      { model: models.treeHeliotropeWood, material: bark, isWood: true },
    ],
    sizeAt(spot, random) {
      const front = hedgeBegins(spot);
      const back = hedgeEnds(spot);
      const inTheBelt =
        inBelt(spot.behindOcean, front + 3, between(belts.smallTreesEnd, spot.exposure), 3) *
        smoothstep(1, 4, spot.behindLagoon) *
        (1 - spot.grove);
      const amongCreepers = inBelt(spot.behindOcean, -2, front + 2, 1.5);
      const chance = Math.max(inTheBelt, 0.1 * amongCreepers);
      if (random() > chance) return 0;
      if (amongCreepers > inTheBelt) return 0.2 + random() * 0.16;
      const grown = smoothstep(front + 3, back + 4, spot.behindOcean);
      return mix(0.6, 1.15, grown) * (0.85 + random() * 0.3);
    },
    chooseColour(colour, random) {
      const brightness = 0.82 + random() * 0.2;
      colour.setRGB(brightness, brightness, brightness);
    },
  };
}
