import {
  DoubleSide,
  MeshDepthMaterial,
  MeshLambertMaterial,
  RGBADepthPacking,
  type CanvasTexture,
  type IUniform,
} from 'three';
import { changeShader } from '../../core/changed-shaders';
import { barkLaidWithoutRepeating, meanBrightness } from './bark-laying';
import { inShadeOfLeaves, lightLeavesFromBothSides } from './leaf-light';
import { skyOnItsLeaves } from './leaf-shine';
import { plantPicture } from './looks/plant-picture';
import { FROND_CUTOFF, oneFrondOfThePicture } from './palm-pictures';
import { frondBlown, trunksOfTheirOwn, trunksShadowMaterial } from './palms-in-the-wind';
import { frondsConfig } from './palm-fronds-config';
import { palmsConfig } from './palms-config';
import { tonedPicture, type PlantPhotographs } from './photographs';
import { rootStubsPicture, wearingRootStubs } from './root-stubs';
import { EDGE_OF, smoothEdged } from './smooth-edges';
import { blownBy } from './wind-in-plants';

// What the palms are drawn with: their fronds' picture and their bark.

/** The crown's heart has little of the sky, so a frond is darker towards its foot (uv.x runs along it). */
function shadeOfTheHeart(): string {
  const { light, within } = frondsConfig.heart;
  return [
    '#include <color_vertex>',
    '#ifdef USE_INSTANCING_COLOR',
    ` vColor.xyz *= mix( vec3( ${light.map((part) => part.toFixed(3)).join(', ')} ), vec3( 1. ), smoothstep( 0., ${within.toFixed(3)}, uv.x ) );`,
    '#endif',
  ].join('\n');
}

function createFrondMaterial(
  picture: CanvasTexture,
  uniforms: Record<string, IUniform>,
): MeshLambertMaterial {
  const material = smoothEdged(
    new MeshLambertMaterial({ map: picture, alphaTest: FROND_CUTOFF, side: DoubleSide }),
    EDGE_OF.aLeaflet,
  );
  changeShader(material, (shader) => {
    shader.vertexShader = frondBlown(
      oneFrondOfThePicture(shader.vertexShader).replace(
        '#include <color_vertex>',
        shadeOfTheHeart(),
      ),
    );
    blownBy(shader, uniforms);
  });
  // A frond is thin: sunlight on its upper side glows through, yellow-green, when you look up at it from below.
  return inShadeOfLeaves(
    skyOnItsLeaves(lightLeavesFromBothSides(material, [0.46, 0.59, 0.36]), frondsConfig.skyOnIt),
    frondsConfig.lightInItsShade,
    frondsConfig.sunComesRound,
  );
}

export interface PalmLooks {
  fronds: { material: MeshLambertMaterial; shadowMaterial: MeshDepthMaterial };
  trunks: { material: MeshLambertMaterial; shadowMaterial: MeshDepthMaterial };
  /** The bark by itself, laid as palms-config.ts says: so many times along and round. */
  barkPicture: CanvasTexture;
}

/** What the fronds are drawn with, from their picture, and their shadow, which is cut out of it as they are. */
export function frondsLook(
  picture: CanvasTexture,
  uniforms: Record<string, IUniform>,
): PalmLooks['fronds'] {
  const material = createFrondMaterial(picture, uniforms);
  const shadowMaterial = new MeshDepthMaterial({
    depthPacking: RGBADepthPacking,
    map: picture,
    alphaTest: FROND_CUTOFF,
  });
  changeShader(shadowMaterial, (shader) => {
    shader.vertexShader = frondBlown(oneFrondOfThePicture(shader.vertexShader), true);
    blownBy(shader, uniforms);
  });
  return { material, shadowMaterial };
}

/** What the trunks are drawn with, and the nuts under their crowns. */
export function trunksLook(
  photographs: PlantPhotographs,
  uniforms: Record<string, IUniform>,
  maxAnisotropy: number,
): Pick<PalmLooks, 'trunks' | 'barkPicture'> {
  const { bark } = palmsConfig;
  const barkPicture = plantPicture(
    tonedPicture(photographs.coconutBark, bark.size[0], bark.size[1], bark.tone),
    maxAnisotropy,
    'both ways',
  );
  barkPicture.repeat.set(bark.timesAlong, bark.timesRound);
  const mean = meanBrightness(barkPicture.image as HTMLCanvasElement);
  const rootsPicture = rootStubsPicture(photographs.coconutRoots);
  rootsPicture.anisotropy = barkPicture.anisotropy;
  const material = wearingRootStubs(
    barkLaidWithoutRepeating(new MeshLambertMaterial({ map: barkPicture, vertexColors: true }), {
      mean,
      broad: {
        across: bark.broad.along,
        down: bark.broad.round,
        blurred: bark.broad.blurred,
        share: bark.broad.share,
      },
      ringsVary: bark.ringsVary,
      // (the coconuts under the crown, which this material also draws, are not bark)
      hasNuts: true,
      offTheGround: bark.offTheGround,
    }),
    { picture: rootsPicture, ...bark.rootStubs },
    mean,
  );
  trunksOfTheirOwn(material, uniforms);
  return { trunks: { material, shadowMaterial: trunksShadowMaterial() }, barkPicture };
}
