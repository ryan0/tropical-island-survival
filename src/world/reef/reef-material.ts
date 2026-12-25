import { seaConfig } from '../../sea/sea-config';
import { DoubleSide, FrontSide, MeshLambertMaterial, type IUniform } from 'three';
import { CAUSTICS_BRIGHTEST } from '../../shaders/caustics-texture';
import { glslFloat, glslVec3 } from '../../shaders/defines';
import { withColouring } from '../../shaders/sunlight-under-water';
import colourShader from './coral-colour.glsl';
import { coralSurfaceConfig } from './coral-surface-config';
import type { ReefRockTile } from '../terrain-materials';
import type { CoralSurfacePicture } from './coral-surface-picture';
import declarations from './coral-declarations.glsl';

/** The shared uniforms the coral colouring reads. */
const SHARED_UNIFORMS = [
  'uDetail',
  'uCaustics',
  'uTime',
  'uDaylight',
  'uSeaLevel',
  'uUnderWater',
  'uDebugMode',
  'uCameraPosition',
  'uWind',
  'uLightNetShare',
  'uWakeSteps',
  'uWakeWays',
  'uWader',
  'uBodyFoot',
  'uBodyHead',
  'uWakeShare',
  'uOwnShadowShare',
  'uSunDirection',
] as const;

// Where the coral's surface is in the world, and which way it faces: the mottling, the surface's
// own pattern and the sea's tint go by those. And what the surface is like (coral-shapes.ts).
const WORLD_POSITION = [
  '#include <project_vertex>',
  ' vec4 rwp=vec4(transformed,1.);',
  '#ifdef USE_INSTANCING',
  ' rwp=instanceMatrix*rwp;',
  '#endif',
  ' vSurfacePosition=(modelMatrix*rwp).xyz;',
  ' vSurfaceFacing=inverseTransformDirection(transformedNormal,viewMatrix);',
  ' vSurfaceKind=surface;',
  // (what stands close on a plate is lit as the plate is: its model says how much by a share of the second pattern
  // below nothing)
  ' transformedNormal=mix(normalize(transformedNormal),viewMatrix[1].xyz,clamp(-surface.y,0.,1.));',
].join('\n');

/** How the swell pushes what is soft (sea-plants-config.ts says how far, and why so slowly). */
export interface Sway {
  period: number;
  length: number;
  reach: number;
}

// The push of the swell, on a model that stands on its own y = 0: along the way the swell runs
// (from the south, to -z), the further the higher over its foot, and nothing at the foot. It is
// worked out in metres on the world and turned back into the model's own. (Where a plant stands is
// asked of the world too: a square's plants are placed from the middle of their square, and by
// that each square would wave out of step with the next.)
const swayInTheSwell = ({ period, length, reach }: Sway) => `#include <begin_vertex>
#ifdef USE_INSTANCING
 {
  float perMetre=length(instanceMatrix[0].xyz);
  float over=max(position.y,0.)*length(instanceMatrix[1].xyz);
  float pushed=uTime*${glslFloat((2 * Math.PI) / period)}+(modelMatrix*vec4(instanceMatrix[3].xyz,1.)).z*${glslFloat((2 * Math.PI) / length)};
  float push=over*over*${glslFloat(reach)}*(sin(pushed)+.25*sin(pushed*.43+1.));
  transformed+=(vec3(.3*push,-.3*abs(push),-push)*mat3(instanceMatrix))/(perMetre*perMetre);
 }
#endif`;

/** A leaf is lit alike on both its sides: the light comes through it. (three.js darkens the side turned from the lamp.) */
const litOnBothSides = (fragmentShader: string) =>
  fragmentShader.replace(/gl_FrontFacing/g, 'true');

/**
 * One material for every coral: the models bring their colours painted on their corners, and
 * what their surface is like. `uniforms` are the ones every shader shares, read when the coral is
 * first drawn; `surface` is the picture of the corals' surfaces, and `reefRock` the reef's hard floor's, for what of them is dead. With `sway` it is the material of
 * what grows between them (world/sea-plants): thin leaves, which the swell pushes to and fro.
 */
export function createCoralMaterial(
  uniforms: Record<string, IUniform>,
  surface: CoralSurfacePicture,
  { sway = null, reefRock = null }: { sway?: Sway | null; reefRock?: ReefRockTile | null },
): MeshLambertMaterial {
  const side = sway === null ? FrontSide : DoubleSide;
  const material = new MeshLambertMaterial({ vertexColors: true, side });
  const [ridges, skin, warts] = surface.averages;
  material.defines = {
    CAUSTICS_BRIGHTEST: glslFloat(CAUSTICS_BRIGHTEST),
    WAKE_STEPS: String(seaConfig.wake.steps),
    CORAL_SURFACE_SPAN: glslFloat(surface.span),
    CORAL_SURFACE_DOTS: glslFloat(coralSurfaceConfig.size),
    CORAL_SURFACE_SPACINGS: glslVec3(
      coralSurfaceConfig.brainRidges.ridgeSpacing,
      coralSurfaceConfig.boulderSkin.polypSpacing,
      coralSurfaceConfig.warts.spacing,
    ),
    CORAL_SURFACE_AVERAGES: glslVec3(ridges, skin, warts),
    ...(reefRock && {
      READS_REEF_ROCK: '',
      REEF_ROCK_LAYER: glslFloat(reefRock.layer),
      REEF_ROCK_SPAN: glslFloat(reefRock.span),
    }),
  };
  // The colouring runs inside three.js's own Lambert shader, so its lighting still applies.
  material.onBeforeCompile = (shader) => {
    for (const name of SHARED_UNIFORMS) shader.uniforms[name] = uniforms[name];
    shader.uniforms.uCoralSurface = { value: surface.texture };
    if (reefRock !== null) shader.uniforms.uGroundTiles = { value: reefRock.layers };
    shader.vertexShader =
      `attribute vec3 surface;\nvarying vec3 vSurfacePosition;\n` +
      'varying vec3 vSurfaceFacing;\nvarying vec3 vSurfaceKind;\n' +
      shader.vertexShader.replace('#include <project_vertex>', WORLD_POSITION);
    shader.fragmentShader = declarations + withColouring(shader.fragmentShader, colourShader);
    if (sway === null) return;
    shader.vertexShader =
      'uniform float uTime;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', swayInTheSwell(sway));
    shader.fragmentShader = litOnBothSides(shader.fragmentShader);
  };
  // (three.js tells shaders apart by the text of the function above, which is one for both)
  material.customProgramCacheKey = () => (sway === null ? 'coral' : 'sea plants');
  return material;
}
