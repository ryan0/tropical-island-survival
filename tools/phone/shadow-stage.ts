// What the phone's drawings of shadows share: the lamp, which is the island's own on foot
// (src/sky/lights.ts), the eye over the ground, and the two points whose brightness says whether
// a shadow fell.

import { DirectionalLight, OrthographicCamera, Vector3 } from 'three';
import { lightsConfig } from '../../src/sky/lights-config.ts';

const { shadows } = lightsConfig;
export const BOX_HALF_WIDTH = shadows.boxHalfWidths[0];
const LAMP_STANDS_OFF = BOX_HALF_WIDTH * shadows.reachPerHalfWidth + shadows.reachExtra;
// (half way up the sky, so a thing's shadow lies as far to one side as the thing is high)
const TOWARDS_LAMP = new Vector3(1, 1, 0).normalize();
export const CASTER_UP = 14;
export const CASTER_ACROSS = 16;
export const IN_SHADE = new Vector3(-CASTER_UP, 0, 0);
export const IN_SUN = new Vector3(20, 0, 20);
/** With no lamp the ground is this bright, of 1: what shade comes to. */
export const SKYLIGHT = 0.3;
/** Shade brighter than this share of sunlit ground is no shadow. */
export const SHADE_AT_MOST = 0.8;
const SEEN_HALF_WIDTH = 30;
const EYE_UP = 60;

export function createLamp(): DirectionalLight {
  const lamp = new DirectionalLight(0xffffff, 1);
  lamp.position.copy(TOWARDS_LAMP).multiplyScalar(LAMP_STANDS_OFF);
  lamp.castShadow = true;
  lamp.shadow.mapSize.set(shadows.mapSize, shadows.mapSize);
  lamp.shadow.bias = shadows.bias;
  lamp.shadow.normalBias = (shadows.normalBiasInDots * 2 * BOX_HALF_WIDTH) / shadows.mapSize;
  const box = lamp.shadow.camera;
  box.left = box.bottom = -BOX_HALF_WIDTH;
  box.right = box.top = BOX_HALF_WIDTH;
  box.near = 1;
  box.far = LAMP_STANDS_OFF * 2;
  box.updateProjectionMatrix();
  return lamp;
}

/** An eye straight above the ground's middle, north up. */
export function createEye(): OrthographicCamera {
  const eye = new OrthographicCamera(
    -SEEN_HALF_WIDTH,
    SEEN_HALF_WIDTH,
    SEEN_HALF_WIDTH,
    -SEEN_HALF_WIDTH,
    1,
    2 * EYE_UP,
  );
  eye.position.set(0, EYE_UP, 0);
  eye.up.set(0, 0, -1);
  eye.lookAt(0, 0, 0);
  eye.updateMatrixWorld();
  return eye;
}

export function nextFrame(): Promise<void> {
  return new Promise((resolve) => {
    requestAnimationFrame(() => {
      resolve();
    });
  });
}
