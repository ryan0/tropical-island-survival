import { between } from '../../../core/maths';
import { DoubleSide, MeshLambertMaterial } from 'three';
import { hedgeEnds, inBelt } from '../growing-places';
import { lightLeavesFromBothSides, neverBlackInShade, skyOnItsLeaves } from '../leaf-light';
import { treeBark } from '../looks/bark-look';
import { plantPicture } from '../looks/plant-picture';
import { asPandanusLeaves } from '../pandanus-leaf-picture';
import { bearingFruitOnSome } from '../pandanus-fruit';
import { tonedPicture } from '../photographs';
import type { KindDependencies, PlantKind } from '../plant-kind';
import { plantsConfig } from '../plants-config';
import { stirredByTheWind } from '../wind-in-plants';

const { belts } = plantsConfig;

/** Pandanus stands in groves of a few trees: where this broad pattern runs high. */
const inPandanusGrove = (x: number, z: number) =>
  Math.sin(x * 0.11 + 1.7 * Math.sin(z * 0.07)) * Math.sin(z * 0.13 + 0.5) > 0.3;

/**
 * Pandanus, in groves of a few trees: among the small trees behind the hedge, and at the lagoon's
 * edge.
 */
export function screwPineKind(dependencies: KindDependencies): PlantKind {
  const { models, photographs, uniforms, maxAnisotropy } = dependencies;
  const { fewerFarFromHome } = dependencies.places;
  // The pandanus's leaves, the dead ones under its heads and its fruit read one picture, laid
  // again and again along a leaf.
  const leafPicture = plantPicture(
    asPandanusLeaves(
      tonedPicture(photographs.pandanusLeaf, 512, 256, plantsConfig.tones.pandanusLeaf),
    ),
    maxAnisotropy,
    'along',
  );
  const leaves = stirredByTheWind(
    bearingFruitOnSome(
      skyOnItsLeaves(
        neverBlackInShade(
          lightLeavesFromBothSides(
            new MeshLambertMaterial({
              map: leafPicture,
              side: DoubleSide,
              vertexColors: true,
            }),
            plantsConfig.pandanus.through,
          ),
          plantsConfig.leastLightOnALeaf.pale,
        ),
        plantsConfig.skyOnALeaf.inTheOpen,
      ),
      plantsConfig.pandanus.bearFruit,
    ),
    uniforms,
    'leaves on their twigs',
  );
  const bark = treeBark(photographs.pandanusBark, plantsConfig.barks.pandanus, dependencies);
  return {
    name: 'screwPine',
    crownKind: 'tree',
    parts: [
      // (its larger trees are old ones, of another shape: a grove is not one tree over and over)
      {
        model: models.screwPineLeaves,
        material: leaves,
        larger: {
          model: models.screwPineOldLeaves,
          fromSize: plantsConfig.pandanus.isOldFromSize,
          grown: 1,
        },
      },
      {
        model: models.screwPineStems,
        isWood: true,
        material: bark,
        larger: {
          model: models.screwPineOldStems,
          fromSize: plantsConfig.pandanus.isOldFromSize,
          grown: 1,
        },
      },
      {
        // (its roots wear its stem's bark: in a root's own, cut from a photograph of one, three
        // critics saw timber planks with nail holes)
        model: models.screwPineRoots,
        isWood: true,
        material: bark,
        larger: {
          model: models.screwPineOldRoots,
          fromSize: plantsConfig.pandanus.isOldFromSize,
          grown: 1,
        },
      },
    ],
    sizeAt(spot, random) {
      const amongSmallTrees = inBelt(
        spot.behindOcean,
        hedgeEnds(spot) - 4,
        between(belts.smallTreesEnd, spot.exposure) + 2,
        3,
      );
      const atTheLagoon = inBelt(spot.behindLagoon, 1, belts.lagoonFringe + 4, 2);
      const where = Math.max(amongSmallTrees, atTheLagoon) * (1 - spot.grove);
      const chance = spot.isInAGroup || inPandanusGrove(spot.x, spot.z) ? 0.6 : 0.04;
      if (random() > chance * where * fewerFarFromHome(spot.x, spot.z)) return 0;
      return 0.7 + random() * 0.7;
    },
    chooseColour(colour, random) {
      const brightness = 0.9 + random() * 0.3;
      colour.setRGB(brightness, brightness, brightness);
    },
  };
}
