import { DoubleSide, MeshLambertMaterial } from 'three';
import { smoothstep } from '../../../core/maths';
import { paintDeadFrondPicture, paintFreshFrondPicture } from '../dead-frond-picture';
import { lightLeavesFromBothSides } from '../leaf-light';
import { FROND_CUTOFF } from '../palm-pictures';
import type { KindDependencies, PlantKind } from '../plant-kind';
import { plantsConfig } from '../plants-config';
import { EDGE_OF, smoothEdged } from '../smooth-edges';

// The fronds that lie under the palms: the dry, and one lately fallen to a dozen of them.

export function fallenFrondKinds(dependencies: KindDependencies): PlantKind[] {
  const { models, maxAnisotropy } = dependencies;
  const { fallenHere, fewerFarFromHome } = dependencies.places;
  // A frond on the ground is dead, and wears a dead frond's own picture.
  const deadFrond = paintDeadFrondPicture(maxAnisotropy);
  const dryFronds = lightLeavesFromBothSides(
    smoothEdged(
      new MeshLambertMaterial({ map: deadFrond, alphaTest: FROND_CUTOFF, side: DoubleSide }),
      EDGE_OF.aLeaflet,
    ),
  );
  // One lately fallen is green to yellow, its leaflets all but whole.
  const freshFronds = lightLeavesFromBothSides(
    smoothEdged(
      new MeshLambertMaterial({
        map: paintFreshFrondPicture(maxAnisotropy),
        alphaTest: FROND_CUTOFF,
        side: DoubleSide,
        vertexColors: true,
      }),
      EDGE_OF.aLeaflet,
    ),
  );
  const chanceOfOne = (x: number, z: number) =>
    fallenHere(x, z, plantsConfig.fallenFromPalms.fronds) * fewerFarFromHome(x, z);
  return [
    {
      name: 'fallenFrond',
      parts: [{ model: models.fallenFrond, material: dryFronds }],
      sizeAt({ x, z }, random) {
        if (random() > chanceOfOne(x, z)) return 0;
        return 0.7 + random() * 0.5;
      },
      // Brown when it has lately dried, silver-grey the longer it has lain. (Its picture is dark: as
      // it is, a frond on the sand was a black comb.)
      chooseColour(colour, random) {
        const shade = random();
        const age = random();
        const brightness = 0.94 + 0.28 * shade + 0.56 * age;
        colour.setRGB(
          brightness * (1.04 - 0.12 * age),
          brightness * (0.97 - 0.01 * age),
          brightness * (0.9 + 0.12 * age),
        );
      },
    },
    // A frond lately fallen: where the dry ones lie, one to a dozen of them.
    {
      name: 'freshFrond',
      parts: [{ model: models.freshFrond, material: freshFronds }],
      sizeAt({ x, z }, random) {
        if (random() > chanceOfOne(x, z)) return 0;
        return 0.75 + random() * 0.45;
      },
      // Green as a gust tore it off, for one in five; yellowing as the palm let it go; and
      // turning to tan, as most are a week on. Its picture is a yellow-green to a dull yellow, and
      // this turns it. Two blind rounds, 8 December 2026, each five pairs of five. All green or
      // clear yellow, and lighter, they were "lime-bright... lit from within" to a critic shown
      // them beside photographs, in none of which a green frond lay: so turned to russet, taken
      // over the green ("a frond that has turned and is drying") but "a pure orange-red that no
      // photograph shows... dark green beside rust". Then a yellower picture turned to tan,
      // taken over the russet: "yellow-olive leaflets and golden midrib... near the turning
      // fronds" of a palm's crown.
      chooseColour(colour, random) {
        const turned = random();
        const yellowed = smoothstep(0.2, 0.5, turned);
        const tan = smoothstep(0.5, 0.9, turned);
        const brightness = 0.85 + random() * 0.25;
        colour.setRGB(
          brightness * (0.74 + 0.38 * yellowed + 0.08 * tan),
          brightness * (0.96 + 0.04 * yellowed - 0.1 * tan),
          brightness * (0.78 + 0.02 * yellowed + 0.12 * tan),
        );
      },
    },
  ];
}
