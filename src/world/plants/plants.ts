import type { IUniform, Scene, Texture, Vector3, WebGLRenderer } from 'three';
import type { Crown } from '../tree-cover-map';
import type { TouchingThing } from '../touch-shades/touch-shades';
import type { ViewToSpare } from '../view-to-spare';
import { createFarShapes } from './far-shapes';
import { createGrowingPlaces } from './growing-places';
import { arrowrootKind } from './kinds/arrowroot';
import { bayCedarKind } from './kinds/bay-cedar';
import { beachCreeperKinds } from './kinds/beach-creepers';
import { beachSunflowerKind } from './kinds/beach-sunflower';
import { broadleafTreeKind } from './kinds/broadleaf-tree';
import { coconutKinds, nutsHusk } from './kinds/coconuts';
import { coralLumpKind } from './kinds/coral-lump';
import { deadPalmKinds } from './kinds/dead-palms';
import { deadWoodKinds } from './kinds/dead-wood';
import { fallenFrondKinds } from './kinds/fallen-fronds';
import { fallenLeafKind } from './kinds/fallen-leaf';
import { fernKind } from './kinds/fern';
import { groveTreeKind } from './kinds/grove-tree';
import { naupakaKinds } from './kinds/naupaka';
import { noniKind } from './kinds/noni';
import { screwPineKind } from './kinds/screw-pine';
import { seaPurslaneKind } from './kinds/sea-purslane';
import { spiderLilyKind, spiderLilyLook } from './kinds/spider-lily';
import { treeHeliotropeKind } from './kinds/tree-heliotrope';
import { treeBark } from './looks/bark-look';
import type { PlantPhotographs } from './photographs';
import type { KindDependencies, PlantKind, PlantKindName } from './plant-kind';
import { createPlantModels } from './plant-models';
import { createPlanting, type PlantingDependencies } from './planting';
import { looksConfig } from './looks/looks-config';
import type { PlantScans } from './scans';

// The island's plants other than the palms and the grass, and what lies on the ground under them.
// Each kind has a file in kinds/: what it is drawn with, where it grows, and its colours. Its counts
// and distances are in plants-config.ts, and what its leaves and bark look like in
// looks/looks-config.ts. Here they are gathered, and planted one kind after another.

export interface PlantsDependencies extends PlantingDependencies {
  /** The leaves that are cut from photographs. */
  photographs: PlantPhotographs;
  /** The shapes that are scans of real things. */
  scans: PlantScans;
  /** Draws, once, the pictures of sprigs that are drawn as their own leaves near to. */
  renderer: WebGLRenderer;
  /** The uniforms every shader shares: a shape for close up reads where the eye is. */
  uniforms: Record<string, IUniform>;
  /** The palms' bark, for the stumps of palms. */
  palmBarkPicture: Texture;
  /** The palms' crowns: what falls from a palm, its fronds and its nuts, lies under it. */
  palmCrowns: readonly Crown[];
  /** The most anisotropic filtering the graphics card offers. */
  maxAnisotropy: number;
  /** For the one mesh of the plants as they stand from afar (far-shapes.ts). */
  scene: Scene;
}

export interface Plants {
  /** The crown of every shrub and tree as it lies over the ground, for the litter under it. */
  crowns: Crown[];
  /** Every hard thing that lies or stands on the ground, for its shade where it touches it. */
  touching: TouchingThing[];
  /** Once a frame, for what stands in the plants' place from afar. */
  update(eye: Vector3, view: ViewToSpare): void;
}

// The largest first, so that the smaller find their room round them: trees, shrubs, the ground's
// plants, and last what merely lies there.
const PLANTED_IN_ORDER = [
  'groveTree',
  'broadleafTree',
  'treeHeliotrope',
  'screwPine',
  'beachShrub',
  'scrubBush',
  'beachSunflower',
  'rosette',
  'fern',
  'sproutedNut',
  'stump',
  'fallenTrunk',
  // (the driftwood before what falls from the palms, which then keeps clear of it: a frond lay
  // through a log that was not yet there to ask about)
  'driftwood',
  'driftwoodLog',
  'vineMat',
  'peaMat',
  'fallenFrond',
  'freshFrond',
  'deadBush',
  'fallenLeaf',
  'coralLump',
  'coconut',
  // (the hedge's young last of all: they come up where there is room among what is there)
  'youngBeachShrub',
  // (and the sticks of driftwood after them: thin things, which lie where room is left and
  // move nothing else)
  'driftwoodStickBroken',
  'driftwoodStickCrooked',
  'driftwoodStickForked',
  // (the kinds added on 24 December 2026, where there is room left among all of those)
  'bayCedar',
  'arrowroot',
  'seaPurslane',
  'noni',
] as const satisfies readonly PlantKindName[];

/** Every kind, with what it is drawn with. (Where nothing else decides, three.js draws first what is made first.) */
function createKinds(dependencies: KindDependencies, palmBarkPicture: Texture): PlantKind[] {
  const { photographs } = dependencies;
  const { barks } = looksConfig;
  const kinds = [...naupakaKinds(dependencies), treeHeliotropeKind(dependencies)];
  // (the woodland's barks before any of its leaves)
  const pisoniaBark = treeBark(photographs.pisoniaBark, barks.pisonia, dependencies);
  const cordiaBark = treeBark(photographs.cordiaBark, barks.cordia, dependencies);
  const pandanusBark = treeBark(photographs.pandanusBark, barks.pandanus, dependencies);
  kinds.push(
    screwPineKind(dependencies, pandanusBark),
    broadleafTreeKind(dependencies, cordiaBark),
    groveTreeKind(dependencies, pisoniaBark),
    ...beachCreeperKinds(dependencies),
    ...deadPalmKinds(dependencies, palmBarkPicture),
    beachSunflowerKind(dependencies),
    fallenLeafKind(dependencies),
  );
  const husk = nutsHusk(dependencies);
  kinds.push(...deadWoodKinds(dependencies));
  // (a sprouted nut's leaves are drawn as the lily's are)
  const lily = spiderLilyLook(dependencies);
  kinds.push(
    spiderLilyKind(dependencies, lily),
    ...coconutKinds(dependencies, husk, lily),
    fernKind(dependencies),
    arrowrootKind(dependencies),
    bayCedarKind(dependencies),
    seaPurslaneKind(dependencies),
    noniKind(dependencies),
    coralLumpKind(dependencies),
    ...fallenFrondKinds(dependencies),
  );
  return kinds;
}

export function createPlants(dependencies: PlantsDependencies): Plants {
  const { landmarks, seaReach, palmCrowns, uniforms, instanceCells } = dependencies;
  const crowns: Crown[] = [];
  const touching: TouchingThing[] = [];
  const farShapes = createFarShapes();
  const kinds = createKinds(
    {
      ...dependencies,
      models: createPlantModels(dependencies.scans),
      places: createGrowingPlaces({ landmarks, seaReach, palmCrowns, crowns }),
    },
    dependencies.palmBarkPicture,
  );
  const plant = createPlanting(dependencies, { crowns, touching, farShapes });
  for (const name of PLANTED_IN_ORDER) {
    const kind = kinds.find((one) => one.name === name);
    if (kind === undefined) throw new Error(`no kind of plant is called ${name}`);
    plant(kind);
  }
  const mounds = farShapes.build(uniforms.uCameraPosition, uniforms.uDotsOfView);
  dependencies.scene.add(mounds.mesh);
  instanceCells.adopt('plants', mounds.mesh);
  return {
    crowns,
    touching,
    update(eye, view) {
      mounds.update(eye, view);
    },
  };
}
