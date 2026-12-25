import { DoubleSide, MeshDepthMaterial, MeshLambertMaterial, RGBADepthPacking } from 'three';
import { lightLeavesFromBothSides, neverBlackInShade, skyOnItsLeaves } from '../leaf-light';
import type { KindDependencies, PlantPart } from '../plant-kind';
import { plantsConfig } from '../plants-config';
import { EDGE_OF, smoothEdged } from '../smooth-edges';
import { stirredByTheWind, type Stirs } from '../wind-in-plants';
import { cutOutPicture, LEAF_CUTOFF } from './plant-picture';

/** What a plant built of its own cut-out photograph is drawn with, and its shadow. */
export function cutOutLook(
  cutOut: HTMLCanvasElement,
  leastLight: number,
  { uniforms, maxAnisotropy }: KindDependencies,
  stirs: Stirs = 'a low plant',
): Pick<PlantPart, 'material' | 'shadowMaterial'> {
  const picture = cutOutPicture(cutOut, maxAnisotropy);
  return {
    material: stirredByTheWind(
      skyOnItsLeaves(
        neverBlackInShade(
          lightLeavesFromBothSides(
            smoothEdged(
              new MeshLambertMaterial({
                map: picture,
                alphaTest: LEAF_CUTOFF,
                side: DoubleSide,
                vertexColors: true,
              }),
              EDGE_OF.aLeaflet,
            ),
          ),
          leastLight,
        ),
        plantsConfig.skyOnALeaf.inTheOpen,
      ),
      uniforms,
      stirs,
    ),
    shadowMaterial: new MeshDepthMaterial({
      depthPacking: RGBADepthPacking,
      map: picture,
      alphaTest: LEAF_CUTOFF,
    }),
  };
}
