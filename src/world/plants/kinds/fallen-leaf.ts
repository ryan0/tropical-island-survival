import { DoubleSide, MeshLambertMaterial } from 'three';
import { growingAsTheEyeNears } from '../as-the-eye-nears';
import { lightLeavesFromBothSides } from '../leaf-light';
import { plantPicture, tonedWhole } from '../looks/plant-picture';
import type { KindDependencies, PlantKind } from '../plant-kind';
import { looksConfig } from '../looks/looks-config';
import { plantsConfig } from '../plants-config';

// They grow in over so many metres, as the eye comes near.
const GROWN_IN_OVER = 3;

/**
 * Fallen leaves: under the trees' crowns and a little way out, thick where the crowns stand thick;
 * none under the palms alone, whose litter is fronds.
 */
export function fallenLeafKind(dependencies: KindDependencies): PlantKind {
  const { models, photographs, landmarks, uniforms, maxAnisotropy } = dependencies;
  const { isUnderATree } = dependencies.places;
  // Pisonia's leaf from its photograph, toned to a dead leaf's tan, lit from both sides, and grown in
  // as the eye comes near (they are drawn only round the eye).
  const picture = plantPicture(
    tonedWhole(photographs.pisoniaLeaf, looksConfig.tones.fallenLeaf),
    maxAnisotropy,
  );
  const { shownWithin } = plantsConfig.kinds.fallenLeaf;
  const material = growingAsTheEyeNears(
    lightLeavesFromBothSides(
      new MeshLambertMaterial({ map: picture, side: DoubleSide, vertexColors: true }),
    ),
    uniforms,
    [shownWithin - GROWN_IN_OVER, shownWithin],
  );
  return {
    name: 'fallenLeaf',
    parts: [{ model: models.fallenLeaf, material }],
    sizeAt({ x, z }, random) {
      if (landmarks.pathDistance(x, z) < 0.9) return 0;
      if (random() > (isUnderATree(x, z) ? 0.9 : 0.03)) return 0;
      // (a leaf of the grove's trees is a hand and a half long; most are smaller)
      return 0.1 + random() * 0.12;
    },
    // (tan, brown and grey-brown, and one in twelve lately fallen and an ochre yellow: brighter,
    // its red was past what a screen shows and its veins with it, "flat lemon")
    // And lately fallen: a few still green, a little yellowed already ("would expect to see
    // some fallen fresher/green leaves"). (One in fourteen, and lighter, they were "sprinkled
    // evenly... like confetti", bright in deep shade: the yellow ones are "nearer the
    // photographs' new fall than the green".)
    chooseColour(colour, random) {
      const brightness = 0.7 + random() * 0.5;
      const fell = random();
      const { leavesStillGreen, leavesGoneYellow } = plantsConfig.fallenFromPalms;
      if (fell < leavesGoneYellow) {
        const yellow = 0.74 + random() * 0.24;
        colour.setRGB(yellow * 1.04, yellow * 0.95, yellow * 0.56);
        return;
      }
      if (fell < leavesGoneYellow + leavesStillGreen) {
        const [red, green, blue] = looksConfig.tones.fallenLeafStillGreen;
        const lightness = 0.68 + random() * 0.22;
        const yellowing = random() * 0.5;
        colour.setRGB(
          lightness * red * (1 + 0.3 * yellowing),
          lightness * green * (1 + 0.12 * yellowing),
          lightness * blue * (1 - 0.35 * yellowing),
        );
        return;
      }
      const greyed = random();
      colour.setRGB(
        brightness,
        brightness * (0.86 + 0.1 * greyed),
        brightness * (0.66 + 0.3 * greyed),
      );
    },
  };
}
