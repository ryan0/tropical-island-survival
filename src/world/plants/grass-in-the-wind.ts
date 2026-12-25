import { CanvasTexture, DoubleSide, MeshLambertMaterial, type IUniform } from 'three';
import { changeShader } from '../../core/changed-shaders';
import { changingPlacesNear, type ChangesPlaces } from '../dissolving';
import { keepCoverageFarOff } from './cut-out-mipmaps';
import { lightLeavesFromBothSides } from './leaf-light';
import { EDGE_OF, smoothEdged } from './smooth-edges';
import { blownBy } from './wind-in-plants';

// What a tuft's cards and a tussock's blades are drawn with: cut out, lit from both sides, and bent
// by the wind.

/** How far a blade's tip a metre up is laid over by a full wind, for a grass whose `sway` is 1 (m). */
const GIVES_BEFORE_THE_WIND = 3.4;

/**
 * Each tuft is laid over down the wind, all by the one gust that goes through the trees, and
 * trembles on a beat of its own, set by where it stands. The bend grows with the square of the
 * height, so the foot stays put and the tips move most; and a blade laid over reaches less high.
 * (Each swung to and fro across itself, and no tuft the way of its neighbour: none leant, and a
 * gust was never seen to pass over them.)
 */
const SWAYS = `#include <begin_vertex>
#ifdef USE_INSTANCING
 vec2 tuftAt = instanceMatrix[3].xz;
 mat3 tuftLies = mat3( instanceMatrix );
 vec3 laidOver = ( laidOverAt( tuftAt, dot( tuftAt, vec2( 0.35, 0.27 ) ) * 6.0 ) * tuftLies ) * ( inversesqrt( dot( tuftLies[0], tuftLies[0] ) ) * position.y * position.y * uGivesBeforeTheWind );
 transformed += laidOver;
 transformed.y -= 0.5 * dot( laidOver, laidOver ) / max( position.y, 0.05 );
#endif`;

function swaysInTheWind(
  material: MeshLambertMaterial,
  sway: number,
  uniforms: Record<string, IUniform>,
): void {
  changeShader(material, (shader) => {
    shader.uniforms.uGivesBeforeTheWind = { value: GIVES_BEFORE_THE_WIND * sway };
    shader.vertexShader =
      'uniform float uGivesBeforeTheWind;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', SWAYS);
    blownBy(shader, uniforms);
  });
}

/** A tuft is drawn where its picture is more opaque than this. */
const TUFT_CUTOFF = 0.45;

/**
 * The material of one kind of tuft: its picture, cut out where the picture is clear, lit the same
 * from both sides and bent by the wind. `uniforms` are the ones every shader shares, read when
 * the tuft is first drawn.
 *
 * With `givesWay`, a tuft's cards give way as the eye comes near to its tussock of blades
 * (`createSwayingBlades`, which is given the same).
 */
export function createSwayingMaterial(
  picture: HTMLCanvasElement,
  sway: number,
  uniforms: Record<string, IUniform>,
  givesWay: ChangesPlaces | null = null,
): MeshLambertMaterial {
  const map = new CanvasTexture(picture);
  // (a tuft's blades are a dot or two across in its picture: coloured to their edges)
  keepCoverageFarOff(map, TUFT_CUTOFF, true);
  const material = lightLeavesFromBothSides(
    smoothEdged(
      new MeshLambertMaterial({ map, alphaTest: TUFT_CUTOFF, side: DoubleSide }),
      EDGE_OF.aLeaflet,
    ),
  );
  swaysInTheWind(material, sway, uniforms);
  if (givesWay !== null) changingPlacesNear(material, 'further', givesWay);
  return material;
}

/**
 * The material of a tussock's blades (`createTussock`): the picture of real blades in the
 * grass's colours (`bladesInItsColours`), lit the same from both sides and bent by the wind as
 * the tuft's cards are.
 */
export function createSwayingBlades(
  picture: HTMLCanvasElement,
  sway: number,
  uniforms: Record<string, IUniform>,
  /** Where it takes the place of the tuft's cards. */
  takesTheirPlace: ChangesPlaces,
): MeshLambertMaterial {
  const material = lightLeavesFromBothSides(
    new MeshLambertMaterial({
      map: new CanvasTexture(picture),
      vertexColors: true,
      side: DoubleSide,
    }),
  );
  swaysInTheWind(material, sway, uniforms);
  changingPlacesNear(material, 'nearer', takesTheirPlace);
  return material;
}
