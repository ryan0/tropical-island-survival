import { Mesh, PlaneGeometry, ShaderMaterial, type Scene, type Vector3 } from 'three';
import type { SharedUniforms } from '../core/shared-uniforms';
import fragmentShader from './sea-backing.frag.glsl';
import vertexShader from './sea-backing.vert.glsl';
import { seaConfig } from './sea-config';

// A level sheet a little under the sea, for the cracks between two of the sea's sheets while the floor
// under them is left out of the screen's drawing (under-water-picture.ts). It is drawn after the ground
// and the sea, wherever nothing nearer has been drawn, so that no more than the cracks is coloured with it. It takes no fog, and so is itself sorted out
// of the picture it shows (sea-layers.ts). And it writes its depth as any solid thing does: the sky is
// drawn last, wherever nothing has.

const config = seaConfig.underWaterPicture.backing;
// (after the last of them, wherever they come: world/terrain-tiles.ts, water-config.ts; and before the sky)
const DRAWN_AFTER_SEA = 9;

export interface SeaBacking {
  show(isShown: boolean): void;
  /** Lies under the eye. It may be moved between a frame's two drawings, when the scene's places are no longer worked out. */
  layUnder(eye: Vector3): void;
}

export function createSeaBacking(
  scene: Scene,
  { uUnderWaterPicture, uDotOfPicture, uSeaLevel }: SharedUniforms,
): SeaBacking {
  const sheet = new Mesh(
    new PlaneGeometry(2 * config.reach, 2 * config.reach).rotateX(-Math.PI / 2),
    new ShaderMaterial({
      uniforms: { uUnderWaterPicture, uDotOfPicture },
      vertexShader,
      fragmentShader,
      fog: false,
    }),
  );
  sheet.frustumCulled = false;
  sheet.renderOrder = DRAWN_AFTER_SEA;
  sheet.visible = false;
  scene.add(sheet);

  return {
    show(isShown) {
      sheet.visible = isShown;
    },
    layUnder(eye) {
      sheet.position.set(eye.x, uSeaLevel.value - config.under, eye.z);
      sheet.updateMatrixWorld();
    },
  };
}
