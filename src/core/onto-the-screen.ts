import { Color, type PerspectiveCamera, type Scene, type WebGLRenderer } from 'three';
import { waterConfig } from '../sea/water-config';

/**
 * Draws the scene onto the screen, whatever picture was drawn into last.
 *
 * Nothing shows of the colour the screen is cleared to, for the sky is all round. But now and then a graphics card
 * leaves one of a dot's four samples unwritten along an edge, and black there was a dark thread on the sea for one
 * frame. Between the sky's colour and the sea's it is not seen.
 */
export function createScreen(
  renderer: WebGLRenderer,
  scene: Scene,
  camera: PerspectiveCamera,
  uSkyHorizon: { readonly value: Color },
): { draw: () => void } {
  const clearedTo = new Color();

  return {
    draw() {
      clearedTo.copy(uSkyHorizon.value).multiplyScalar(waterConfig.clearedToOfHorizon);
      renderer.setClearColor(clearedTo, 1);
      renderer.setRenderTarget(null);
      renderer.render(scene, camera);
    },
  };
}
