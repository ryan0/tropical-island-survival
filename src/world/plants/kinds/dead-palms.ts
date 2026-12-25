import { MeshLambertMaterial, RepeatWrapping, Texture } from 'three';
import { meanBrightness } from '../bark-laying';
import { FOOT_IN_THE_GROUND } from '../foot-in-the-ground';
import { palmsConfig } from '../palms-config';
import type { KindDependencies, PlantKind } from '../plant-kind';
import { plantsConfig } from '../plants-config';
import { wearingRootStubs } from '../root-stubs';

// What is left of palms that have died: their stumps, and trunks that lie where they fell.

export function deadPalmKinds(
  dependencies: KindDependencies,
  palmBarkPicture: Texture,
): PlantKind[] {
  const { models, photographs, landmarks } = dependencies;
  const { isUnderAPalm, fallenHere, fewerFarFromHome } = dependencies.places;
  const palmBark = new MeshLambertMaterial({
    map: palmBarkPicture,
    vertexColors: true,
  });
  // (a stump has the band of root stubs at its foot that a standing palm has: root-stubs.ts)
  const { rootStubs } = palmsConfig.bark;
  const stumpsRoots = new Texture(photographs.coconutRoots);
  stumpsRoots.wrapS = RepeatWrapping;
  stumpsRoots.wrapT = RepeatWrapping;
  stumpsRoots.needsUpdate = true;
  const stumpsBark = wearingRootStubs(
    new MeshLambertMaterial({ map: palmBarkPicture, vertexColors: true }),
    { ...rootStubs, picture: stumpsRoots, groundAt: FOOT_IN_THE_GROUND },
    meanBrightness(palmBarkPicture.image as HTMLCanvasElement),
  );
  return [
    {
      name: 'stump',
      parts: [
        {
          model: models.stump,
          material: stumpsBark,
          larger: { model: models.stumpTall, ...plantsConfig.tallStumps },
        },
      ],
      // (a palm's stump stands where palms stand: among the grove's own trunks, three in one
      // view, they were "brown block-like stumps" against the trees' feet)
      sizeAt({ x, z, grove: inTheGrove }, random) {
        if (inTheGrove > 0.2) return 0;
        const chance = isUnderAPalm(x, z) ? 0.2 : 0.04;
        if (random() > chance * landmarks.nearHome(x, z)) return 0;
        return 0.8 + random() * 0.6;
      },
      chooseColour(colour, random) {
        const brightness = 0.8 + random() * 0.3;
        colour.setRGB(brightness, brightness * 0.94, brightness * 0.86);
      },
    },
    // Where a palm has fallen: among the palms, a few in the open.
    {
      name: 'fallenTrunk',
      parts: [{ model: models.fallenTrunk, material: palmBark }],
      sizeAt({ x, z }, random) {
        const chance = fallenHere(x, z, plantsConfig.fallenFromPalms.trunks);
        if (random() > chance * fewerFarFromHome(x, z)) return 0;
        return 0.8 + random() * 0.5;
      },
      // (weathered: greyer and paler than a standing trunk's)
      chooseColour(colour, random) {
        const brightness = 0.95 + random() * 0.35;
        colour.setRGB(brightness, brightness * 0.98, brightness * 0.95);
      },
    },
  ];
}
