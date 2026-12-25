import { Color, type WebGLRenderer } from 'three';
import { waterConfig } from '../sea/water-config';
import type { Stage } from './stage';

const SAMPLES = 4;

/**
 * Has what three.js draws onto the screen drawn into a buffer of our own that has four samples to a dot, and then copied
 * to the canvas: for a canvas that does not smooth its edges itself (stage.ts says when).
 */
function smoothEdgesOurselves(gl: WebGL2RenderingContext, renderer: WebGLRenderer) {
  const buffer = gl.createFramebuffer();
  const colour = gl.createRenderbuffer();
  const depth = gl.createRenderbuffer();
  let width = 0;
  let height = 0;

  function fitToCanvas(): void {
    if (width === gl.drawingBufferWidth && height === gl.drawingBufferHeight) return;
    width = gl.drawingBufferWidth;
    height = gl.drawingBufferHeight;
    gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
    for (const [what, kind, place] of [
      // (with no alpha, as the canvas has none: samples are copied only to their own kind)
      [colour, gl.RGB8, gl.COLOR_ATTACHMENT0],
      [depth, gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT],
    ] as const) {
      gl.bindRenderbuffer(gl.RENDERBUFFER, what);
      gl.renderbufferStorageMultisample(gl.RENDERBUFFER, SAMPLES, kind, width, height);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, place, gl.RENDERBUFFER, what);
    }
  }

  return {
    begin() {
      fitToCanvas();
      // (it takes another buffer for the screen when it draws into a headset, and this is how it is told)
      renderer.state.bindXRFramebuffer(buffer);
    },
    show() {
      renderer.state.bindXRFramebuffer(null);
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, buffer);
      const { COLOR_BUFFER_BIT, NEAREST } = gl;
      gl.blitFramebuffer(0, 0, width, height, 0, 0, width, height, COLOR_BUFFER_BIT, NEAREST);
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
    },
  };
}

/**
 * Draws the scene onto the screen, whatever picture was drawn into last.
 *
 * Nothing shows of the colour the screen is cleared to, for the sky is all round. But a canvas that smooths its own
 * edges may lose an edge's samples for one frame (lost-samples.ts), and a phone's is left to: black there was a dark
 * thread on the sea. Between the sky's colour and the sea's it is not seen.
 */
export function createScreen(
  {
    renderer,
    scene,
    camera,
    smoothsItsOwnEdges,
  }: Pick<Stage, 'renderer' | 'scene' | 'camera' | 'smoothsItsOwnEdges'>,
  uSkyHorizon: { readonly value: Color },
): { draw: () => void } {
  const clearedTo = new Color();
  const gl = renderer.getContext();
  const ours =
    smoothsItsOwnEdges && gl instanceof WebGL2RenderingContext
      ? smoothEdgesOurselves(gl, renderer)
      : null;

  return {
    draw() {
      clearedTo.copy(uSkyHorizon.value).multiplyScalar(waterConfig.clearedToOfHorizon);
      renderer.setClearColor(clearedTo, 1);
      ours?.begin();
      renderer.setRenderTarget(null);
      renderer.render(scene, camera);
      ours?.show();
    },
  };
}
