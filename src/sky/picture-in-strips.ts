import { LinearFilter, UnsignedByteType, WebGLRenderTarget, type TextureDataType } from 'three';
import type { PicturePainter } from '../shaders/picture-drawn-once';

/** A picture that is redrawn an upright strip at a time, the rest of it left as it is. */
export function createPictureInStrips(
  width: number,
  height: number,
  type: TextureDataType = UnsignedByteType,
): WebGLRenderTarget {
  const picture = new WebGLRenderTarget(width, height, {
    type,
    minFilter: LinearFilter,
    magFilter: LinearFilter,
    depthBuffer: false,
    stencilBuffer: false,
  });
  picture.texture.generateMipmaps = false;
  picture.scissorTest = true;
  return picture;
}

/** Redraws one strip of the so many it is divided into. */
export function paintStrip(
  painter: PicturePainter,
  picture: WebGLRenderTarget,
  strip: number,
  strips: number,
): void {
  const stripWidth = picture.width / strips;
  picture.scissor.set(strip * stripWidth, 0, stripWidth, picture.height);
  painter.paint(picture);
}
