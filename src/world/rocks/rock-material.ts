import { seaConfig } from '../../sea/sea-config';
import { MeshLambertMaterial, type IUniform } from 'three';
import { CAUSTICS_BRIGHTEST } from '../../shaders/caustics-texture';
import { glslFloat } from '../../shaders/defines';
import { withColouring } from '../../shaders/sunlight-under-water';
import { CORAL_ROCK_STEEPEST } from './coral-rock-picture';
import colourShader from './rock-colour.glsl';
import declarations from './rock-declarations.glsl';
import type { RockSurface } from './rocks-config';

/** The shared uniforms the rock colouring reads. */
const SHARED_UNIFORMS = [
  'uSeaLevel',
  'uUnderWater',
  'uDebugMode',
  'uTime',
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
  'uDaylight',
  'uDetail',
  'uCoralRock',
  'uCaustics',
] as const;

/** How far up a rock's foot sand is banked (m). */
const SAND_BANKS_UP = 0.16;

// Where the rock's surface is and which way it faces, in the world: the pattern is laid on from
// three sides by those, so that it never stretches.
// And how high that is over the sand, by the picture of the ground's height the sea reads
// (sea/floor-height-picture.ts): sand laps against a rock's foot, whatever slope it lies on.
const WORLD_POSITION_AND_FACING = [
  '#include <project_vertex>',
  ' vec4 rwp=vec4(transformed,1.);vec3 rwn=objectNormal;',
  '#ifdef USE_INSTANCING',
  ' rwp=instanceMatrix*rwp;rwn=mat3(instanceMatrix)*rwn;',
  '#endif',
  ' vSurfacePosition=(modelMatrix*rwp).xyz;vSurfaceNormal=normalize(mat3(modelMatrix)*rwn);',
  '#ifdef ROCK_KNOWS_THE_SAND',
  ' vOverSand=vSurfacePosition.y-texture2D(uFloorHeight,vSurfacePosition.xz/FLOOR_HEIGHT_SPAN+.5).r;',
  // (the sand banked against its foot lies nearer to level than the side it hides, and is lit so)
  ' float banked=smoothstep(SAND_BANKS_UP,0.,vOverSand)*smoothstep(-.35,.2,vSurfaceNormal.y);',
  ' transformedNormal=mix(normalize(transformedNormal),(viewMatrix*vec4(0.,1.,0.,0.)).xyz,.85*banked);',
  '#else',
  ' vOverSand=1.;',
  '#endif',
].join('\n');

/**
 * The material of one kind of rock. The mesh brings each rock's own tone; this adds the surface
 * and what the sea does to it. `uniforms` are the ones every shader shares, read when the rock
 * is first drawn.
 */
export function createRockMaterial(
  surface: RockSurface,
  uniforms: Record<string, IUniform>,
): MeshLambertMaterial {
  const material = new MeshLambertMaterial({ vertexColors: true });
  material.defines = {
    ...(surface.beds === undefined ? {} : { ROCK_BEDS_APART: glslFloat(surface.beds) }),
    CORAL_ROCK_STEEPEST: glslFloat(CORAL_ROCK_STEEPEST),
    CAUSTICS_BRIGHTEST: glslFloat(CAUSTICS_BRIGHTEST),
    WAKE_STEPS: String(seaConfig.wake.steps),
    SAND_BANKS_UP: glslFloat(SAND_BANKS_UP),
    FLOOR_HEIGHT_SPAN: glslFloat(seaConfig.floorHeightPicture.span),
  };
  // The colouring runs inside three.js's own Lambert shader, so its lighting and shadows still apply.
  material.onBeforeCompile = (shader) => {
    for (const name of SHARED_UNIFORMS) shader.uniforms[name] = uniforms[name];
    // (and not written into the shader, so that the kinds share one: each is built afresh whenever the page opens)
    shader.uniforms.uRockScale = { value: surface.scale };
    shader.uniforms.uRockRelief = { value: surface.relief };
    shader.uniforms.uRockPit = { value: surface.pit };
    shader.uniforms.uRockBare = { value: surface.bare };
    shader.uniforms.uRockBleach = { value: surface.bleach };
    shader.uniforms.uRockBarnacle = { value: surface.barnacle };
    // (there is no such picture where the graphics card cannot draw one)
    if (uniforms.uFloorHeight.value !== null) {
      shader.uniforms.uFloorHeight = uniforms.uFloorHeight;
      shader.vertexShader = `#define ROCK_KNOWS_THE_SAND\nuniform sampler2D uFloorHeight;\n${shader.vertexShader}`;
    }
    shader.vertexShader =
      `varying vec3 vSurfacePosition;varying vec3 vSurfaceNormal;varying float vOverSand;\n` +
      shader.vertexShader.replace('#include <project_vertex>', WORLD_POSITION_AND_FACING);
    shader.fragmentShader = declarations + withColouring(shader.fragmentShader, colourShader);
  };
  return material;
}
