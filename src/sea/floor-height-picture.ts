import {
  ClampToEdgeWrapping,
  HalfFloatType,
  LinearFilter,
  RedFormat,
  RGFormat,
  WebGLRenderTarget,
  type PixelFormat,
  type WebGLRenderer,
} from 'three';
import { glslFloat } from '../shaders/defines';
import { canDrawHalfFloats, drawPictureOnce } from '../shaders/picture-drawn-once';
import bakeShader from './floor-height-picture.frag.glsl';
import { seaConfig } from './sea-config';

// The ground's height as a picture, for the water's shader, which needs the depth of the water at
// every dot it colours. Working the island's formula out for each of those dots is the dearest
// arithmetic in the water's colouring on Ryan's phone, which finds a texture reading cheap. So the
// graphics card works the formula out once, at start-up, for every dot of this picture, and the
// water reads the picture (water.frag.glsl, WATER_FLOOR_FROM_PICTURE): on that phone it gave back
// ten frames a second of sixty. It is made from the formula itself, so whatever the island's shape
// becomes, the picture follows. Where the graphics card cannot draw such a picture the water works
// the formula out as it did.

const config = seaConfig.floorHeightPicture;

/** A picture of that size, not yet drawn: half floats, smoothly filtered and without mipmaps (so that it may be read inside a branch: docs/DEVICE_NOTES.md). */
export function newFloorPicture(format: PixelFormat): WebGLRenderTarget {
  const picture = new WebGLRenderTarget(config.size, config.size, {
    format,
    type: HalfFloatType,
    minFilter: LinearFilter,
    magFilter: LinearFilter,
    wrapS: ClampToEdgeWrapping,
    wrapT: ClampToEdgeWrapping,
    generateMipmaps: false,
    depthBuffer: false,
    stencilBuffer: false,
  });
  // (three.js 0.128 does not know by itself what the card calls two half floats)
  if (format === RGFormat) picture.texture.internalFormat = 'RG16F';
  return picture;
}

/**
 * Draws the picture: metres above still sea level in its one channel. Null where the graphics card cannot
 * draw into a half-float picture.
 */
export function createFloorHeightPicture(renderer: WebGLRenderer): WebGLRenderTarget | null {
  if (!canDrawHalfFloats(renderer)) return null;

  const picture = newFloorPicture(RedFormat);
  drawPictureOnce(renderer, picture, bakeShader, {
    FLOOR_HEIGHT_SPAN: glslFloat(config.span),
    FLOOR_HEIGHT_SIZE: glslFloat(config.size),
  });
  return picture;
}
