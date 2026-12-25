import { mix, smoothstep } from '../../../core/maths';
import { soilPatches } from '../../ground-patterns';
import { hedgeBegins, hedgeEnds, inBelt } from '../growing-places';
import { rosetteLook } from '../looks/rosette-look';
import { asANaupakasLeaf, createNaupakaRosette } from '../naupaka-leaves';
import type { KindDependencies, PlantKind } from '../plant-kind';
import { TALL_HEDGE_GROWN } from '../plant-models';
import { looksConfig } from '../looks/looks-config';
import { plantsConfig } from '../plants-config';

// Naupaka, a rounded mound of glossy paddle leaves: the hedge along the back of the beach, its
// young at its feet, and the looser scrub behind it. All wear the one look.

const { belts, rosettes } = plantsConfig;

export function naupakaKinds(dependencies: KindDependencies): PlantKind[] {
  const { models, photographs, landmarks } = dependencies;
  const { maySeaReach, fewerFarFromHome, tallerFarFromHome, beyondTheNearestShrub } =
    dependencies.places;
  const { look, lookInTheOpen, asLeaves } = rosetteLook(
    {
      leaf: photographs.naupakaLeaf,
      tone: looksConfig.tones.naupakaLeaf,
      createShape: createNaupakaRosette,
      prepare: asANaupakasLeaf,
      gloss: rosettes.gloss,
      atMost: rosettes.atMost,
      through: rosettes.through,
    },
    dependencies,
  );

  return [
    // The hedge behind the ocean beach. Where the sea beats hardest its salt cuts the scrub
    // into one ramp, knee high at the front and over a man's head at the back; in the lee it
    // stands up from its front edge. Behind the lagoon's beach it is a fringe a few shrubs
    // deep, and a few stand anywhere inland.
    {
      name: 'beachShrub',
      crownKind: 'shrub',
      parts: [
        {
          model: models.beachShrub,
          ...look,
          sprigAsLeaves: asLeaves,
          larger: {
            model: models.beachShrubTall,
            fromSize: plantsConfig.tallHedgeFromSize,
            grown: TALL_HEDGE_GROWN,
          },
        },
      ],
      sizeAt(spot, random) {
        const front = hedgeBegins(spot);
        const back = hedgeEnds(spot);
        const inHedge = inBelt(spot.behindOcean, front, back, 1.5);
        const inFringe = inBelt(spot.behindLagoon, 0.5, belts.lagoonFringe, 1) * (1 - inHedge);
        // (here and there one behind the belts, and none out on the open sand before them, where
        // each stood alone, "dotted... cut off from the hedge")
        const isBehindTheBelts = spot.behindOcean > front && spot.behindLagoon > 0.5;
        const byItself = isBehindTheBelts ? 0.04 * (1 - spot.grove) : 0;
        const chance = Math.max(0.9 * inHedge, 0.55 * inFringe, byItself);
        if (random() > chance * fewerFarFromHome(spot.x, spot.z)) return 0;
        if (inFringe > inHedge) return (0.9 + random() * 0.8) * tallerFarFromHome(spot.x, spot.z);
        const upTheRamp = smoothstep(front, back, spot.behindOcean);
        const atTheFront = 0.75 + 0.6 * (1 - spot.exposure);
        return mix(atTheFront, 1.9 + 0.5 * spot.exposure, upTheRamp) * (0.85 + random() * 0.3);
      },
      chooseColour(colour, random) {
        const brightness = 0.92 + random() * 0.3;
        colour.setRGB(
          brightness * (0.9 + random() * 0.16),
          brightness,
          brightness * (0.85 + random() * 0.2),
        );
      },
    },
    // The hedge's young, at the edges of its bushes on the side of the open beach, and the
    // lagoon fringe's: a hedge spreads by them, and its edge thins out through them. (Without
    // them it ended "abruptly... a hard leafy skirt" on bare sand, "potted bushes on swept
    // sand". Kept to the bushes' feet, none a step out on the open sand, and all of one even
    // green, they lost five blind pairs of five with their light: naupaka-bush.ts.)
    {
      name: 'youngBeachShrub',
      crownKind: 'shrub',
      parts: [
        {
          model: models.beachShrubYoung,
          ...lookInTheOpen(),
          sprigAsLeaves: { ...asLeaves, atMost: rosettes.atMostOfTheYoung },
        },
      ],
      sizeAt(spot, random) {
        // (they stand lower on the beach than anything else that grows: none where the sea may
        // reach, or its square would be drawn again into the picture of what is under the sea)
        if (maySeaReach(spot)) return 0;
        const { thickest, goneBy, behind, patchAbove, shareOutsideAPatch, atMostAChanceOf } =
          plantsConfig.youngHedge;
        const atTheHedgesFront = spot.behindOcean < hedgeBegins(spot) + behind;
        const atTheFringesFront = spot.behindLagoon < behind;
        if (!atTheHedgesFront && !atTheFringesFront) return 0;
        const beyond = beyondTheNearestShrub(spot.x, spot.z);
        const atAShrubsEdge =
          smoothstep(thickest[0] - 0.3, thickest[0], beyond) *
          (1 - smoothstep(thickest[1], goneBy, beyond));
        const inAPatch = soilPatches(spot.x * 1.6 + 57, spot.z * 1.6 - 23) > patchAbove;
        const chance = atMostAChanceOf * atAShrubsEdge * (inAPatch ? 1 : shareOutsideAPatch);
        if (random() > chance * fewerFarFromHome(spot.x, spot.z)) return 0;
        // (its rosettes are the size they are: one is larger by having a few more of them)
        return 0.85 + random() * 0.4;
      },
      chooseColour(colour, random) {
        const brightness = 0.95 + random() * 0.3;
        colour.setRGB(
          brightness * (0.9 + random() * 0.16),
          brightness,
          brightness * (0.85 + random() * 0.2),
        );
      },
    },
    // Looser scrub behind the hedge, among the small trees, and in the lagoon's fringe.
    {
      name: 'scrubBush',
      crownKind: 'shrub',
      parts: [{ model: models.scrubBush, ...look, sprigAsLeaves: asLeaves }],
      sizeAt(spot, random) {
        const back = hedgeEnds(spot);
        const behindTheHedge = inBelt(spot.behindOcean, back - 3, back + 10, 3);
        const inFringe = inBelt(spot.behindLagoon, 2, belts.lagoonFringe + 3, 2);
        const farFromHome = landmarks.farFromHome(spot.x, spot.z);
        const chance =
          (0.3 + 0.3 * farFromHome) * Math.max(behindTheHedge, inFringe) * (1 - spot.grove);
        if (random() > chance * fewerFarFromHome(spot.x, spot.z)) return 0;
        return (0.8 + random() * 1.0) * (1 + 0.85 * farFromHome);
      },
      chooseColour(colour, random) {
        const brightness = 0.62 + random() * 0.22;
        colour.setRGB(brightness * 0.86, brightness, brightness * 0.82);
      },
    },
  ];
}
