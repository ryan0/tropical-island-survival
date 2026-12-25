import { WebGLRenderTarget, type Texture, type WebGLRenderer } from 'three';
import { glslFloat } from '../shaders/defines';
import { drawPictureOnce } from '../shaders/picture-drawn-once';
import bakeShader from './reef-cover-picture.frag.glsl';
import { worldConfig } from './world-config';

// What covers the reef's floor, as a picture, for the ground's colouring: where coral and rock
// stand on high ground, where the pavement lies bare, how much of a ridge the crest is. The
// island's formulas for these run to dozens of sines, too dear to work out for every dot of the reef
// (shaders/picture-drawn-once.ts), which is most of the screen for an eye on the ocean beach. So the
// graphics card works them out once, at start-up, for every dot of this picture. It is made from
// the formulas themselves, so whatever the reef becomes, the picture follows.

const config = worldConfig.reefCoverPicture;

/**
 * Draws the picture (reef-cover-picture.frag.glsl says what is in it): smoothly filtered and
 * without mipmaps, as three.js makes one to draw into, so that it may be read inside a branch
 * (docs/DEVICE_NOTES.md).
 */
export function createReefCoverPicture(renderer: WebGLRenderer): Texture {
  const picture = new WebGLRenderTarget(config.size, config.size, { depthBuffer: false });
  return drawPictureOnce(renderer, picture, bakeShader, {
    REEF_COVER_SPAN: glslFloat(config.span),
    REEF_COVER_SIZE: glslFloat(config.size),
  });
}
