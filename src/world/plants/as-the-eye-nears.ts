import type { IUniform, Material, MeshLambertMaterial } from 'three';
import { changeShader } from '../../core/changed-shaders';
import { WOOD_IS_READ_FROM } from './leaf-atlas';
import { plantsConfig } from './plants-config';

// What a plant does as the eye comes near it: its leaves grow out of its cards, and a shape for
// close up opens, by degrees and never at once.

/** For what grows or opens as the eye nears with no pool that may be full: its distances as they are. */
export const NO_POOL_TO_FILL = { value: 1 };
/** How a shader measures from the eye: as the pool does by whose reach it goes (near-instances.ts), or over the ground. */
const measuredAlong = (reachShare: { value: number }) =>
  reachShare === NO_POOL_TO_FILL ? 'xz' : 'xyz';

/**
 * Has a material draw each instance of a shape at its full size within the first of two distances
 * from the eye and at none at the second: what is drawn only for the nearest of a kind rises out
 * of what is drawn there anyway, and is not suddenly there.
 */
export function growingAsTheEyeNears(
  material: MeshLambertMaterial,
  uniforms: Record<string, IUniform>,
  [fully, notAtAll]: readonly [number, number],
  reachShare: { value: number } = NO_POOL_TO_FILL,
  /** Only where the pool reaches so far: none of it up to the first share, all from the second. */
  growsWhereReaching: readonly [none: number, all: number] | null = null,
): MeshLambertMaterial {
  const inAThicket =
    growsWhereReaching === null
      ? ''
      : ` transformed *= clamp( ( uNearReach - ${growsWhereReaching[0].toFixed(3)} ) / ${(growsWhereReaching[1] - growsWhereReaching[0]).toFixed(3)}, 0.0, 1.0 );`;
  const measured = measuredAlong(reachShare);
  changeShader(material, (shader) => {
    // (the shared camera uniform, not three.js's own: docs/DEVICE_NOTES.md)
    shader.uniforms.uCameraPosition = uniforms.uCameraPosition;
    shader.uniforms.uNearReach = reachShare;
    shader.vertexShader =
      'uniform vec3 uCameraPosition;\nuniform float uNearReach;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        [
          '#include <begin_vertex>',
          '#ifdef USE_INSTANCING',
          // (where the instance is in the world: its own matrix places it within its square
          // (instance-cells.ts), and measured from that alone every fallen leaf on the island
          // was further than nine metres from any eye and drawn at no size, from the day they
          // were given this, 7 December 2026, to the next)
          // (By even steps. Eased at both ends it went half as fast again half way, and at a
          // run along the hedge its leaves grew from a tenth to nine tenths in five frames.)
          ` transformed *= clamp( ( ${notAtAll.toFixed(1)} * uNearReach - distance( ( modelMatrix * instanceMatrix[3] ).${measured}, uCameraPosition.${measured} ) ) / max( ${(notAtAll - fully).toFixed(1)} * uNearReach, 0.001 ), 0.0, 1.0 );`,
          inAThicket,
          '#endif',
        ].join('\n'),
      );
  });
  return material;
}

/**
 * Has a material move each corner of a shape for close up between where it is when open and
 * where it is when shut (plant-triangles.ts, `addOpening`), by how far the corner is from the eye.
 * The shadows' material is given the same, or a shrub's shadow would be its open shape's from
 * any distance.
 */
export function openingByDegrees<Opening extends Material>(
  material: Opening,
  uniforms: Record<string, IUniform>,
  { from, by }: { from: number; by: number },
  reachShare: { value: number } = NO_POOL_TO_FILL,
): Opening {
  const measured = measuredAlong(reachShare);
  const howFarShut = [
    '#ifdef USE_INSTANCING',
    ' vec4 cornerPlaced = modelMatrix * instanceMatrix * vec4( position, 1.0 );',
    '#else',
    ' vec4 cornerPlaced = modelMatrix * vec4( position, 1.0 );',
    '#endif',
    `float shut = smoothstep( ${by.toFixed(1)} * uNearReach, ${from.toFixed(1)} * uNearReach, distance( cornerPlaced.${measured}, uCameraPosition.${measured} ) );`,
  ].join('\n');
  changeShader(material, (shader) => {
    // (the shared camera uniform, not three.js's own: docs/DEVICE_NOTES.md)
    shader.uniforms.uCameraPosition = uniforms.uCameraPosition;
    shader.uniforms.uNearReach = reachShare;
    const isLit = shader.vertexShader.includes('#include <defaultnormal_vertex>');
    const wood =
      from === plantsConfig.closeUpOpens.from ? plantsConfig.shrubsWoodOpens : { from, by };
    const howFarShutIfWood = `if ( uv.x > ${WOOD_IS_READ_FROM.toFixed(4)} ) shut = smoothstep( ${wood.by.toFixed(1)}, ${wood.from.toFixed(1)}, distance( cornerPlaced.xz, uCameraPosition.xz ) );`;
    shader.vertexShader =
      'attribute vec3 shutPosition;\nattribute vec3 shutNormal;\nuniform vec3 uCameraPosition;\nuniform float uNearReach;\n' +
      (isLit
        ? shader.vertexShader
            .replace(
              '#include <beginnormal_vertex>',
              `${howFarShut}\n${howFarShutIfWood}\nvec3 objectNormal = mix( normal, shutNormal, shut );`,
            )
            .replace(
              '#include <begin_vertex>',
              'vec3 transformed = mix( position, shutPosition, shut );',
            )
        : shader.vertexShader.replace(
            '#include <begin_vertex>',
            `${howFarShut}\n${howFarShutIfWood}\nvec3 transformed = mix( position, shutPosition, shut );`,
          ));
  });
  return material;
}
