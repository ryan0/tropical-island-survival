import {
  Mesh,
  OrthographicCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  type IUniform,
  type Texture,
  type WebGLRenderer,
  type WebGLRenderTarget,
} from 'three';
import wholePictureShader from '../sky/whole-picture.vert.glsl';

/** Whether the graphics card can draw into pictures of half floats. */
export function canDrawHalfFloats({ capabilities, extensions }: WebGLRenderer): boolean {
  return (
    capabilities.isWebGL2 &&
    (extensions.has('EXT_color_buffer_float') || extensions.has('EXT_color_buffer_half_float'))
  );
}

export interface PicturePainter {
  /**
   * Has the graphics card fill `picture`, every dot of it worked out by the shader. The renderer is left
   * drawing into it: each change of that costs a phone's card, and what is drawn next is mostly another picture.
   */
  paint(picture: WebGLRenderTarget): void;
  dispose(): void;
}

/** What fills a picture by a shader of its own. */
export function createPicturePainter(
  renderer: WebGLRenderer,
  shader: {
    fragmentShader: string;
    defines: Record<string, string>;
    uniforms: Record<string, IUniform>;
  },
): PicturePainter {
  const material = new ShaderMaterial({
    ...shader,
    depthTest: false,
    depthWrite: false,
    vertexShader: wholePictureShader,
  });
  const quad = new Mesh(new PlaneGeometry(2, 2), material);
  quad.frustumCulled = false;
  const scene = new Scene();
  scene.add(quad);
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);

  return {
    paint(picture) {
      renderer.setRenderTarget(picture);
      renderer.render(scene, camera);
    },
    dispose() {
      quad.geometry.dispose();
      material.dispose();
    },
  };
}

/**
 * Has the graphics card fill `picture` once, every dot of it worked out by `fragmentShader`, and
 * returns it as a texture: for a picture made at start-up from a formula, which a shader then
 * reads in place of working the formula out for every dot it colours. (On Ryan's phone such
 * arithmetic is dear, and a texture reading costs next to nothing.)
 */
export function drawPictureOnce(
  renderer: WebGLRenderer,
  picture: WebGLRenderTarget,
  fragmentShader: string,
  defines: Record<string, string>,
  uniforms: Record<string, IUniform> = {},
): Texture {
  const drawnIntoBefore = renderer.getRenderTarget();
  const painter = createPicturePainter(renderer, { fragmentShader, defines, uniforms });
  painter.paint(picture);
  painter.dispose();
  renderer.setRenderTarget(drawnIntoBefore);
  return picture.texture;
}
