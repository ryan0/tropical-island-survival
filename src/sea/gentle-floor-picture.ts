import {
  ClampToEdgeWrapping,
  HalfFloatType,
  LinearFilter,
  RedFormat,
  WebGLRenderTarget,
  type Texture,
  type WebGLRenderer,
} from 'three';
import { glslFloat } from '../shaders/defines';
import { drawPictureOnce } from '../shaders/picture-drawn-once';
import roundShader from './gentle-floor-picture.frag.glsl';
import { seaConfig } from './sea-config';

// The ground's height with its steep places filled in: the lowest surface that lies on or over
// the ground everywhere and nowhere falls faster than 1 in 4. On a beach or a reef flat it is the
// ground itself; off the edge of a ridge or a wall it goes on down at 1 in 4 where the ground
// drops away.
//
// It is for one thing. Where the sea lies as a thin sheet on sand or rock that a wave has run up
// over or drawn back from, the sea's surface reads its picture of what is under it shifted, to
// where that sand was drawn, and in deeper water it does not (water.frag.glsl, A_SHEET_ON_THE_SAND).
// From a low eye the shift is a metre and more along the water. Let go as fast as the ground
// falls away at a ridge's edge, the reading stood still or ran backwards: the floor was drawn out
// into streaks and the ridge was drawn a second time, afloat beyond itself. How thick the water
// is over this surface never changes faster than 1 in 4, whichever way one looks, and is the
// water's own thickness wherever the floor is gentle: the shift is let go by that.
// (First it was let go by how fast the water deepens across the dots of the screen, which the
// graphics card reckons in squares of four dots and roughly: the squares showed, on Ryan's
// screen, and the floor between them was torn. Then by a picture of this kind made in the
// program at two metres to a dot, between whose dots the edge of a ridge was lost: the streaks
// were shorter and still there.)
//
// The graphics card makes it at start-up from the floor's height picture, in a few rounds.

const config = seaConfig.gentleFloorPicture;
const size = seaConfig.floorHeightPicture.size / config.dotsOfFloorHeight;
const span = seaConfig.floorHeightPicture.span;

/** The side of the square the picture covers, in metres, centred on the atoll. */
export const GENTLE_FLOOR_SPAN = span;

/**
 * The picture: metres above still sea level in its one channel, as half floats, smoothly
 * filtered and without mipmaps (so that it may be read inside a branch: docs/DEVICE_NOTES.md).
 * Null where there is no floor's height picture to make it from.
 */
export function createGentleFloorPicture(
  renderer: WebGLRenderer,
  floorHeight: Texture | null,
): Texture | null {
  if (floorHeight === null) return null;

  const newPicture = () =>
    new WebGLRenderTarget(size, size, {
      format: RedFormat,
      type: HalfFloatType,
      minFilter: LinearFilter,
      magFilter: LinearFilter,
      wrapS: ClampToEdgeWrapping,
      wrapT: ClampToEdgeWrapping,
      generateMipmaps: false,
      depthBuffer: false,
      stencilBuffer: false,
    });
  const defines = {
    GENTLE_FLOOR_SIZE: glslFloat(size),
    GENTLE_FLOOR_METRES_A_DOT: glslFloat(span / size),
    GENTLE_FLOOR_FALLS: glslFloat(config.fallsNoFasterThan),
    GENTLE_FLOOR_NO_HIGHER: glslFloat(config.noHigherThan),
  };
  const uniforms = {
    uHeights: { value: floorHeight },
    uFromGround: { value: 1 },
    uJump: { value: 0 },
  };

  // Each round is drawn from the last one's picture into the other of the two.
  let made = newPicture();
  let other = newPicture();
  drawPictureOnce(renderer, made, roundShader, defines, uniforms);
  uniforms.uFromGround.value = 0;
  for (const jump of config.jumps) {
    uniforms.uHeights.value = made.texture;
    uniforms.uJump.value = jump;
    drawPictureOnce(renderer, other, roundShader, defines, uniforms);
    [made, other] = [other, made];
  }
  other.dispose();
  return made.texture;
}
