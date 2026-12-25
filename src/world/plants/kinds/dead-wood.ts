import { DoubleSide, MeshDepthMaterial, MeshLambertMaterial, RGBADepthPacking } from 'three';
import { DEAD_WOOD_CUTOFF, paintDeadWood } from '../dead-wood-picture';
import { hedgeBegins, hedgeEnds, inBelt, isOnTheTidesLine } from '../growing-places';
import { lightLeavesFromBothSides } from '../leaf-light';
import { plantPicture, tonedWhole } from '../looks/plant-picture';
import type { KindDependencies, PlantKind } from '../plant-kind';
import type { PlantModel } from '../plant-models';
import { looksConfig } from '../looks/looks-config';
import { plantsConfig } from '../plants-config';
import { EDGE_OF, smoothEdged } from '../smooth-edges';
import { grainedAlongItsLength } from '../wood-grain';

// Wood the salt and the sun have bleached: the dead bushes, and what the sea has thrown up.

const { belts } = plantsConfig;

export function deadWoodKinds(dependencies: KindDependencies): PlantKind[] {
  const { models, photographs, maxAnisotropy } = dependencies;
  const { fewerFarFromHome } = dependencies.places;
  // A photograph of a bleached branch's grain and long cracks, laid round a limb and along it. (In a tree's bark, silvered, a limb was "a smooth pipe" to
  // every critic who saw one.)
  const weatheredWood = plantPicture(
    tonedWhole(photographs.driftwood, looksConfig.tones.driftwood),
    maxAnisotropy,
    'both ways',
  );
  // A dead bush wears that grain and its twigs' sprays from one picture (dead-wood-picture.ts).
  const picture = paintDeadWood(weatheredWood.image as HTMLCanvasElement, maxAnisotropy);
  const deadWood = {
    material: lightLeavesFromBothSides(
      smoothEdged(
        new MeshLambertMaterial({
          map: picture,
          alphaTest: DEAD_WOOD_CUTOFF,
          side: DoubleSide,
          vertexColors: true,
        }),
        EDGE_OF.aLeaflet,
      ),
    ),
    shadowMaterial: new MeshDepthMaterial({
      depthPacking: RGBADepthPacking,
      map: picture,
      alphaTest: DEAD_WOOD_CUTOFF,
    }),
  };

  // A piece of driftwood is a scan, and wears the scan's own picture, every part of it its own
  // patch: under bare wood's grain, which runs on however near the eye is.
  const scannedWood = (scansPicture: HTMLImageElement) =>
    grainedAlongItsLength(
      new MeshLambertMaterial({
        map: plantPicture(tonedWhole(scansPicture, looksConfig.tones.driftwood), maxAnisotropy),
        vertexColors: true,
      }),
      weatheredWood,
      looksConfig.driftwoodsGrain,
    );
  const limb = scannedWood(photographs.driftwoodLimb);
  const log = scannedWood(photographs.driftwoodLog);
  const sticks = scannedWood(photographs.driftwoodSticks);

  /**
   * Driftwood: thrown up along the top of the ocean beach, where the creepers begin and the hedge's
   * front stops it; less of it behind the lagoon's beach, which no storm beats on.
   */
  const pieceOfDriftwood = (
    name: PlantKind['name'],
    model: PlantModel,
    material: MeshLambertMaterial,
    isAStick = false,
  ): PlantKind => ({
    name,
    parts: [{ model, material }],
    sizeAt(spot, random) {
      const front = hedgeBegins(spot);
      const atTheBeachTop = inBelt(spot.behindOcean, front - 5, front + 1, 1);
      const behindTheLagoonBeach = inBelt(spot.behindLagoon, -1.5, 1, 0.7);
      // (the storms' line is the hedge's front; sticks lie on the last high tide's too)
      const onTheTidesLine = isAStick && isOnTheTidesLine(spot.height) ? 0.35 : 0;
      const chance = Math.max(0.8 * atTheBeachTop, 0.2 * behindTheLagoonBeach, onTheTidesLine);
      if (random() > chance * fewerFarFromHome(spot.x, spot.z)) return 0;
      // (the sea throws up twigs and whole limbs alike: a limb or a log is anything from half
      // its model's size to half as large again, most of them small; a stick is a stick, and
      // has a shape of its own)
      return isAStick ? 0.8 + random() * 0.5 : 0.5 + random() * random() * 1.0;
    },
    // (silver-grey, where the bark it wears is a warm buff; some keep a little of that)
    chooseColour(colour, random) {
      const brightness = 0.78 + random() * 0.26;
      const buff = random() * random();
      // (its picture is a silver already: some limbs a little buff)
      colour.setRGB(
        brightness * (1.0 + 0.03 * buff),
        brightness * 0.99,
        brightness * (0.99 - 0.05 * buff),
      );
    },
  });
  return [
    // Dead bushes: where the salt cuts the hedge's front, the more the harder the sea beats;
    // a few behind the hedge among the scrub, and at the lagoon's fringe.
    {
      name: 'deadBush',
      parts: [{ model: models.deadBush, ...deadWood }],
      sizeAt(spot, random) {
        const front = hedgeBegins(spot);
        const back = hedgeEnds(spot);
        const atTheHedgesFront = inBelt(spot.behindOcean, front, front + 3, 0.6);
        const behindTheHedge = inBelt(spot.behindOcean, back - 2, back + 8, 2) * (1 - spot.grove);
        const inFringe = inBelt(spot.behindLagoon, 1, belts.lagoonFringe, 1);
        const chance = Math.max(
          (0.1 + 0.3 * spot.exposure) * atTheHedgesFront,
          0.06 * behindTheHedge,
          0.05 * inFringe,
        );
        if (random() > chance * fewerFarFromHome(spot.x, spot.z)) return 0;
        return 0.55 + random() * 0.7;
      },
      // (grey: as pale as the driftwood, a hedge's front was "a row of antlers")
      chooseColour(colour, random) {
        const brightness = 0.62 + random() * 0.26;
        const buff = random() * random();
        // (its wood's picture is a silver already)
        colour.setRGB(
          brightness * (1.0 + 0.03 * buff),
          brightness * 0.99,
          brightness * (0.99 - 0.05 * buff),
        );
      },
    },
    pieceOfDriftwood('driftwood', models.driftwood, limb),
    pieceOfDriftwood('driftwoodLog', models.driftwoodLog, log),
    pieceOfDriftwood('driftwoodStickBroken', models.driftwoodStickBroken, sticks, true),
    pieceOfDriftwood('driftwoodStickCrooked', models.driftwoodStickCrooked, sticks, true),
    pieceOfDriftwood('driftwoodStickForked', models.driftwoodStickForked, sticks, true),
  ];
}
