import { DoubleSide, MeshLambertMaterial, type BufferGeometry } from 'three';
import type { Rgb } from '../../../core/maths';
import { growingAsTheEyeNears, NO_POOL_TO_FILL } from '../as-the-eye-nears';
import { leafAtlasWith } from '../leaf-atlas';
import {
  inShadeOfLeaves,
  lightLeavesFromBothSides,
  neverBlackInShade,
  petalsKeepTheirOwnColour,
} from '../leaf-light';
import { shiningAsWaxDoes, skyOnItsLeaves, type Gloss } from '../leaf-shine';
import { readsPlainPatch, withPlainPatch } from '../plain-patch';
import { ROSETTE_SHAPES } from '../leaf-rosettes';
import { tonedPicture, withItsVeinsDeepened } from '../photographs';
import type { KindDependencies, LeafyLook, PlantPart } from '../plant-kind';
import { looksConfig } from './looks-config';
import { plantsConfig } from '../plants-config';
import { drawSprigPictures } from '../rosette-pictures';
import { stirredByTheWind } from '../wind-in-plants';
import { leafyLookOf, skyOver } from './leafy-look';
import { cutOutPicture, plantPicture } from './plant-picture';

// What a kind whose leaves stand in rosettes at its twigs' ends (leaf-rosettes.ts) is drawn with. The
// nearest of its rosettes are drawn as their own leaves, growing out as the eye comes near; further
// off each is a card bearing a picture of those same leaves, so that near and far are the one plant.

const { rosettes } = plantsConfig;
// How large the picture of one leaf is, along it and across (dots).
const LEAF_PICTURE = [512, 256] as const;

export interface RosetteLook {
  look: LeafyLook;
  /** The same from the same picture, for those of the kind that stand in the open with no bush round them. */
  lookInTheOpen: () => LeafyLook;
  asLeaves: NonNullable<PlantPart['sprigAsLeaves']>;
}

/** What a kind's rosettes are made of, and how they are lit. */
export interface RosetteLeaves {
  leaf: HTMLImageElement;
  tone: Rgb;
  createShape: (which: number, isLaidOpen: boolean) => BufferGeometry;
  /** How far its picture's veins are drawn out (photographs.ts); as most kinds' if left out. */
  veinsDeepened?: number;
  /** What else its picture wants before it is read. */
  prepare?: (picture: HTMLCanvasElement) => HTMLCanvasElement;
  /** How its leaves shine; they do not if left out. */
  gloss?: Gloss | null;
  /** So many of its rosettes at most, the nearest, are drawn leaf by leaf. */
  atMost: number;
  /** How much of the light on a leaf's far side shows through it, by colour. */
  through: Rgb;
  opens?: { from: number; by: number };
  /** The share of the sun's light that reaches a leaf in the shade of the leaves above it: none if left out. */
  lightInItsShade?: number;
}

export function rosetteLook(
  {
    leaf,
    tone,
    createShape,
    veinsDeepened = rosettes.veinsDeepened,
    prepare = (picture) => picture,
    gloss = null,
    atMost,
    through,
    opens = plantsConfig.closeUpOpens,
    lightInItsShade = 0,
  }: RosetteLeaves,
  { models, renderer, uniforms, maxAnisotropy }: KindDependencies,
): RosetteLook {
  const leafPicture = withPlainPatch(
    prepare(withItsVeinsDeepened(tonedPicture(leaf, ...LEAF_PICTURE, tone), veinsDeepened)),
  );
  const picture = plantPicture(leafPicture, maxAnisotropy);
  const shapes = Array.from({ length: ROSETTE_SHAPES }, (_, which) => createShape(which, false));
  const litFromBothSides = skyOnItsLeaves(
    neverBlackInShade(
      petalsKeepTheirOwnColour(
        lightLeavesFromBothSides(
          new MeshLambertMaterial({ map: picture, side: DoubleSide, vertexColors: true }),
          through,
        ),
        (at) => readsPlainPatch(leafPicture, at),
      ),
      looksConfig.leastLightOnALeaf.ofABush,
    ),
    skyOver(lightInItsShade),
  );
  // (a crown's leaves near the eye are lit as the same crown's further off are)
  const lit =
    lightInItsShade === 0
      ? litFromBothSides
      : inShadeOfLeaves(litFromBothSides, lightInItsShade, looksConfig.sunComesRoundALeafInACrown);
  const laidOpen = shapes.map((_, which) => createShape(which, true));
  // How far the pools of its leaves reach (near-instances.ts): the leaves grow by it, and a
  // shrub's cups sink under them by it, over the same steps. (A tree's shapes open from
  // further off than its leaves are drawn, by distances of their own.)
  const reachShare = { value: 1 };
  const isAShrub = opens === plantsConfig.closeUpOpens;
  const atlas = cutOutPicture(
    leafAtlasWith(models.leafAtlas, drawSprigPictures(renderer, laidOpen, picture), [1, 1, 1], {
      shedsLeaves: true,
    }),
    maxAnisotropy,
  );
  const asCards = { opens, lightInItsShade, reachShare: isAShrub ? reachShare : NO_POOL_TO_FILL };
  const look = leafyLookOf(atlas, uniforms, asCards);
  for (const shape of laidOpen) shape.dispose();
  return {
    look,
    // (made when it is asked for, since most kinds have none such)
    lookInTheOpen: () => leafyLookOf(atlas, uniforms, { ...asCards, inTheOpen: through }),
    asLeaves: {
      shapes,
      atMost,
      material: stirredByTheWind(
        growingAsTheEyeNears(
          gloss === null ? lit : shiningAsWaxDoes(lit, gloss),
          uniforms,
          [isAShrub ? rosettes.grownWithin : rosettes.grownWithinOnATree, rosettes.within],
          reachShare,
          isAShrub ? null : rosettes.growOnATreeWhereReaching,
        ),
        uniforms,
        'leaves by themselves',
      ),
      reachShare,
    },
  };
}
