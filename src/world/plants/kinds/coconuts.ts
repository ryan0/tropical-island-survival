import { MeshLambertMaterial } from 'three';
import { isOnTheTidesLine } from '../growing-places';
import { plantPicture, tonedWhole } from '../looks/plant-picture';
import { softenedPicture } from '../photographs';
import type { KindDependencies, PlantKind, PlantPart } from '../plant-kind';
import { looksConfig } from '../looks/looks-config';
import { plantsConfig } from '../plants-config';

// The nuts that fell from the palms: those that lie, and those that have sprouted.

/**
 * A nut's husk: bare fibres from a photograph, laid round the nut and running on into themselves
 * there (things-on-the-ground.ts). (It wore the palms' bark, and was "a cracked stone egg".) Its
 * fibres' lights and darks are softened: a whole nut wears a skin, through which they show, and as
 * stark as the photograph's bare fibre they were "combed hair".
 */
export function nutsHusk({ photographs, maxAnisotropy }: KindDependencies): MeshLambertMaterial {
  const huskPicture = plantPicture(
    softenedPicture(
      tonedWhole(photographs.coconutHusk, looksConfig.tones.coconutHusk),
      plantsConfig.fallenFromPalms.husksFibresSoftened,
    ),
    maxAnisotropy,
    'along',
  );
  return new MeshLambertMaterial({ map: huskPicture, vertexColors: true });
}

export function coconutKinds(
  dependencies: KindDependencies,
  husk: MeshLambertMaterial,
  sproutsLeaves: Pick<PlantPart, 'material' | 'shadowMaterial'>,
): PlantKind[] {
  const { models } = dependencies;
  const { isUnderAPalmsBunch, fallenHere, fewerFarFromHome } = dependencies.places;
  return [
    {
      name: 'coconut',
      parts: [
        {
          model: models.coconut,
          material: husk,
          larger: { model: models.emptyHusk, ...plantsConfig.emptyHusks },
        },
      ],
      sizeAt({ x, z, height }, random) {
        // (rather more of them under the bunch they fell from than under the crown's edge: a nut
        // bounces and rolls a step or two from where it lands; and the tide brings some, from this shore and from others)
        const chance = isUnderAPalmsBunch(x, z)
          ? plantsConfig.fallenFromPalms.nutsUnderTheBunch
          : isOnTheTidesLine(height)
            ? plantsConfig.fallenFromPalms.nutsOnTheTidesLine
            : fallenHere(x, z, plantsConfig.fallenFromPalms.nuts);
        if (random() > chance * fewerFarFromHome(x, z)) return 0;
        return 0.105 + random() * 0.065;
      },
      // A nut lately fallen is brown; one that has lain is a weathered grey to a pinkish tan, as
      // most are, and pale. (Its husk's picture is a dark tan: these are what that is multiplied
      // by. Darker, and all of a size, they were "identical glossy dark-brown eggs".)
      chooseColour(colour, random) {
        const weathered = random() < plantsConfig.fallenFromPalms.shareOfNutsWeathered ? 1 : 0;
        const brightness =
          (weathered === 1 ? 0.98 : 0.6) + random() * (weathered === 1 ? 0.32 : 0.26);
        const redness = random();
        colour.setRGB(
          // (a nut lately fallen is a dark orange-brown: redder, it was "a red-orange ball", and as
          // light as a weathered one, a flower pot's clay)
          brightness * (weathered === 1 ? 1.0 + 0.05 * redness : 1.0 + 0.06 * redness),
          brightness * (weathered === 1 ? 1 : 0.86 - 0.06 * redness),
          brightness * (weathered === 1 ? 1.0 - 0.05 * redness : 0.7),
        );
      },
    },
    // Where a nut fell and was left: under the palms, and a few on the open sand.
    {
      name: 'sproutedNut',
      parts: [
        { model: models.coconutSprout, ...sproutsLeaves },
        // (the nut: weathered grey, as one that has lain long enough to sprout is)
        { model: models.sproutedNut, material: husk, tint: [0.98, 1.01, 1.1] },
      ],
      sizeAt({ x, z }, random) {
        const chance = fallenHere(x, z, plantsConfig.fallenFromPalms.sprouts);
        if (random() > chance * fewerFarFromHome(x, z)) return 0;
        return 0.7 + random() * 0.65;
      },
      chooseColour(colour, random) {
        const brightness = 0.82 + random() * 0.24;
        colour.setRGB(brightness, brightness, brightness * 0.96);
      },
    },
  ];
}
