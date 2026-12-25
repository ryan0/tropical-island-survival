import { RGFormat, Vector3, type WebGLRenderer, type WebGLRenderTarget } from 'three';
import { glslFloat } from '../shaders/defines';
import { drawPictureOnce } from '../shaders/picture-drawn-once';
import type { SurfObstacle } from './spray';
import { newFloorPicture } from './floor-height-picture';
import { seaConfig } from './sea-config';
import nearnessShader from './surf-obstacles.frag.glsl';
import { waterConfig } from './water-config';

// The biggest things standing in the surf, round each of which the water's shader draws foam. None of them moves: so how
// near each spot of the sea is to the edge of one is worked out once, and lies beside the ground's height in the picture
// that the shader reads for every dot anyway (foamRoundObstacles in water-colour/functions/reading-pictures.glsl). (It was once given the things
// themselves, and every dot of water near the beach asked how far off they were: 3% of the frame, looking out from there.)

const { drawnRound, foamReach, foamReachByRadius } = waterConfig.surfObstacles;

/** The picture of the ground's height again, with the things' nearness in its second channel. The old one is let go. */
export function withSurfObstacles(
  renderer: WebGLRenderer,
  floorHeight: WebGLRenderTarget,
  biggestFirst: readonly SurfObstacle[],
): WebGLRenderTarget {
  // (x, z, radius; none has a radius of 0)
  const obstacles = Array.from({ length: drawnRound }, () => new Vector3());
  biggestFirst
    .slice(0, drawnRound)
    .forEach(({ x, z, radius }, i) => obstacles[i].set(x, z, radius));

  const picture = newFloorPicture(RGFormat);
  const { size, span } = seaConfig.floorHeightPicture;
  drawPictureOnce(
    renderer,
    picture,
    nearnessShader,
    {
      FLOOR_HEIGHT_SPAN: glslFloat(span),
      FLOOR_HEIGHT_SIZE: glslFloat(size),
      OBSTACLES: drawnRound.toString(),
      OBSTACLE_FOAM_REACH: glslFloat(foamReach),
      OBSTACLE_FOAM_REACH_BY_RADIUS: glslFloat(foamReachByRadius),
    },
    { uFloorHeight: { value: floorHeight.texture }, uObstacles: { value: obstacles } },
  );
  floorHeight.dispose();
  return picture;
}
