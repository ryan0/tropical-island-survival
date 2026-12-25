import {
  DoubleSide,
  MeshDepthMaterial,
  MeshLambertMaterial,
  RGBADepthPacking,
  type CanvasTexture,
} from 'three';
import type { Rgb } from '../../../core/maths';
import { NO_POOL_TO_FILL, openingByDegrees } from '../as-the-eye-nears';
import { leafAtlasWith } from '../leaf-atlas';
import {
  inShadeOfLeaves,
  lightLeavesFromBothSides,
  lightLeavesInTheOpen,
  neverBlackInShade,
} from '../leaf-light';
import { skyOnItsLeaves, type SkyOnALeaf } from '../leaf-shine';
import type { KindDependencies, LeafyLook } from '../plant-kind';
import { looksConfig } from './looks-config';
import { plantsConfig } from '../plants-config';
import { smoothEdged } from '../smooth-edges';
import { stirredByTheWind } from '../wind-in-plants';
import { cutOutPicture, LEAF_CUTOFF } from './plant-picture';

// What a leafy kind is drawn with, from its leaf atlas (leaf-atlas.ts): every kind's is the one
// shader.

/** How much sky the leaves of a kind have to mirror: a tree's crown, whose shade is lit through its own leaves, is a roof. */
export const skyOver = (lightInItsShade: number): SkyOnALeaf =>
  lightInItsShade === 0 ? looksConfig.skyOnALeaf.inTheOpen : looksConfig.skyOnALeaf.inARoof;

/** The look of a kind whose sprigs are cut from a photograph of them, toned. */
export function leafyLookFrom(
  photograph: HTMLImageElement,
  tone: Rgb,
  { models, uniforms, maxAnisotropy }: KindDependencies,
  toning?: { blueOfGreen: number },
): LeafyLook {
  const atlas = leafAtlasWith(models.leafAtlas, photograph, tone, toning);
  return leafyLookOf(cutOutPicture(atlas, maxAnisotropy), uniforms, {});
}

/**
 * The look of an atlas's picture, which two looks may share. `inTheOpen` is for a
 * plant of few leaves that stands in the open, whose shade is filled with light (leaf-light.ts,
 * `lightLeavesInTheOpen`): the light through one of its leaves, by colour.
 */
export function leafyLookOf(
  picture: CanvasTexture,
  uniforms: KindDependencies['uniforms'],
  {
    opens = plantsConfig.closeUpOpens,
    lightInItsShade = 0,
    reachShare = NO_POOL_TO_FILL,
    inTheOpen = null,
  }: {
    opens?: { from: number; by: number };
    /** The share of the sun's light that reaches a leaf in the shade of the leaves above it. */
    lightInItsShade?: number;
    /** How far the pool of its sprigs' own leaves reaches, if its cups sink under them. */
    reachShare?: { value: number };
    inTheOpen?: Rgb | null;
  },
): LeafyLook {
  // (a tree's roof is seen from underneath, where its leaves glow; a bush's leaves are seen
  // from beside it, and their undersides are in its shade)
  const undersideGives = lightInItsShade === 0 ? looksConfig.undersideOfABushsLeafGives : 1;
  const leafMaterial = () => {
    const plain = smoothEdged(
      new MeshLambertMaterial({
        map: picture,
        alphaTest: LEAF_CUTOFF,
        side: DoubleSide,
        vertexColors: true,
      }),
    );
    const lit =
      inTheOpen === null
        ? neverBlackInShade(
            lightLeavesFromBothSides(plain, null, undersideGives),
            looksConfig.leastLightOnALeaf.ofABush,
          )
        : lightLeavesInTheOpen(plain, {
            through: inTheOpen,
            undersideGives,
            fromTheSand: looksConfig.sandsLightOnALeafInTheOpen,
          });
    const underItsSky = skyOnItsLeaves(lit, skyOver(lightInItsShade));
    return lightInItsShade === 0
      ? underItsSky
      : inShadeOfLeaves(underItsSky, lightInItsShade, looksConfig.sunComesRoundALeafInACrown);
  };
  const shadowMaterial = () =>
    new MeshDepthMaterial({
      depthPacking: RGBADepthPacking,
      map: picture,
      alphaTest: LEAF_CUTOFF,
    });
  const inTheWind = (material: MeshLambertMaterial) =>
    stirredByTheWind(material, uniforms, 'leaves on their twigs');
  return {
    material: inTheWind(leafMaterial()),
    shadowMaterial: shadowMaterial(),
    closeUpMaterial: inTheWind(openingByDegrees(leafMaterial(), uniforms, opens, reachShare)),
    closeUpShadowMaterial: openingByDegrees(shadowMaterial(), uniforms, opens, reachShare),
  };
}
