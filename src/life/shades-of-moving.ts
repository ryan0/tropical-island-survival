import {
  BufferGeometry,
  DataTexture,
  Float32BufferAttribute,
  InstancedMesh,
  LinearFilter,
  RGBAFormat,
  type IUniform,
} from 'three';
import { clamp, mix } from '../core/maths';
import { glslFloat, glslVec2 } from '../shaders/defines';
import { createGroundLightMaterial } from '../world/ground-light-material';
import {
  cornersOf,
  shadeUnder,
  standsOver,
  type StandsOver,
} from '../world/touch-shades/shade-under-model';
import { touchShadesConfig } from '../world/touch-shades/touch-shades-config';
import shadeShader from './shades-of-moving.glsl';

// The shade of an animal on the ground: the dark under it, where it hides the sky, as every still
// thing has it (world/touch-shades), and the shadow the sun or the moon throws of it. The shadows'
// own picture holds only what stands still. A card goes with each animal, in the animal's own
// matrix, so that it lies on the ground as the animal stands on it.

/** The picture's dots: two millimetres of a crab each, for its legs are six thick. */
const PICTURE = { across: 160, down: 100 } as const;
/** So many dots out from the model its heights are carried on, for the picture is read between dots. */
const CARRIED_ON = 3;

const VARYINGS = `
varying vec2 vUnderModel;    // the place on the ground in the model's own lengths (x, z)
varying vec3 vTowardsLamp;    // the way to the sun or the moon, by the model's own axes
varying float vSeen;    // 1 near the eye, 0 where it is no longer drawn
`;

/** The shade picture at a place between its dots, by its own columns and rows. */
function between(shade: Float32Array, column: number, row: number): number {
  const { across, down } = touchShadesConfig.picture;
  const x = clamp(column, 0, across - 1.001);
  const y = clamp(row, 0, down - 1.001);
  const at = Math.floor(y) * across + Math.floor(x);
  const upper = mix(shade[at], shade[at + 1], x % 1);
  const lower = mix(shade[at + across], shade[at + across + 1], x % 1);
  return mix(upper, lower, y % 1);
}

/**
 * Four numbers to a dot: how much of the sky is hidden from the ground there; from how low to how
 * high the model stands over it, as shares of its height; and whether it stands there at all.
 */
function pictureFrom(
  shade: Float32Array,
  stands: StandsOver,
  tall: number,
): Uint8Array<ArrayBuffer> {
  const { across, down } = PICTURE;
  const { lowest, highest } = stands;
  const pixels = new Uint8Array(across * down * 4);
  for (let row = 0; row < down; row++) {
    for (let column = 0; column < across; column++) {
      const dot = row * across + column;
      let nearest = Infinity;
      let from = dot;
      for (let r = Math.max(0, row - CARRIED_ON); r <= Math.min(down - 1, row + CARRIED_ON); r++) {
        for (
          let c = Math.max(0, column - CARRIED_ON);
          c <= Math.min(across - 1, column + CARRIED_ON);
          c++
        ) {
          const away = (r - row) ** 2 + (c - column) ** 2;
          if (away >= nearest || highest[r * across + c] < 0) continue;
          nearest = away;
          from = r * across + c;
        }
      }
      const isNearIt = nearest < Infinity;
      pixels[dot * 4] = Math.round(
        255 *
          between(
            shade,
            ((column + 0.5) / across) * touchShadesConfig.picture.across - 0.5,
            ((row + 0.5) / down) * touchShadesConfig.picture.down - 0.5,
          ),
      );
      pixels[dot * 4 + 1] = isNearIt ? Math.round((255 * lowest[from]) / tall) : 0;
      pixels[dot * 4 + 2] = isNearIt ? Math.round((255 * highest[from]) / tall) : 0;
      pixels[dot * 4 + 3] = nearest === 0 ? 255 : 0;
    }
  }
  return pixels;
}

/** Lays the shades: as many as the caller sets its count to, each by the matrix of its animal. */
export function createShadesOfMoving(
  model: BufferGeometry,
  count: number,
  uniforms: Record<string, IUniform>,
): InstancedMesh {
  const { shade, extent } = shadeUnder(model, 0, 1);
  model.computeBoundingBox();
  const tall = model.boundingBox?.max.y ?? 0;
  const picture = new DataTexture(
    pictureFrom(shade, standsOver(cornersOf(model, 0, tall), extent, PICTURE), tall),
    PICTURE.across,
    PICTURE.down,
    RGBAFormat,
  );
  picture.minFilter = LinearFilter;
  picture.magFilter = LinearFilter;
  picture.needsUpdate = true;

  const { fromX, toX, fromZ, toZ } = extent;
  const y = touchShadesConfig.aboveGround;
  const card = new BufferGeometry();
  card.setAttribute(
    'position',
    new Float32BufferAttribute([fromX, y, fromZ, fromX, y, toZ, toX, y, toZ, toX, y, fromZ], 3),
  );
  card.setIndex([0, 1, 2, 0, 2, 3]);

  const material = createGroundLightMaterial({
    uniforms: {
      uShade: { value: picture },
      uDaylight: uniforms.uDaylight,
      uCameraPosition: uniforms.uCameraPosition,
      uSunDirection: uniforms.uSunDirection,
      uMoonDirection: uniforms.uMoonDirection,
    },
    defines: {
      SEEN_WITHIN: glslVec2(...touchShadesConfig.seenWithin),
      SHARE_BY_NIGHT: glslFloat(touchShadesConfig.shareByNight),
      SHADE_FROM: glslVec2(fromX, fromZ),
      SHADE_ACROSS: glslVec2(toX - fromX, toZ - fromZ),
      TALL: glslFloat(tall),
    },
    vertexDeclarations: `uniform vec3 uCameraPosition;
uniform vec3 uSunDirection;
uniform vec3 uMoonDirection;
${VARYINGS}`,
    vertexShader: `  vUnderModel = position.xz;
  vec3 lamp = uSunDirection.y > 0.0 ? uSunDirection : uMoonDirection;
  vTowardsLamp = lamp * mat3(instanceMatrix);
  vSeen = 1.0 - smoothstep(SEEN_WITHIN.x, SEEN_WITHIN.y, distance(instanceMatrix[3].xyz, uCameraPosition));`,
    fragmentShader: VARYINGS + shadeShader,
  });
  const mesh = new InstancedMesh(card, material, count);
  // three.js would hide them all whenever the one card at the origin is out of view.
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  mesh.renderOrder = 1;
  mesh.count = 0;
  mesh.visible = false;
  return mesh;
}
