import { HalfFloatType, type Texture, type Vector3, type WebGLRenderer } from 'three';
import { smoothstep } from '../core/maths';
import { glslFloat } from '../shaders/defines';
import { canDrawHalfFloats } from '../shaders/half-float-pictures';
import { createPicturePainter } from '../shaders/picture-drawn-once';
import { createFieldUniforms, fieldDefines, showMoment } from './cloud-field-in-shaders';
import type { CloudMoment } from './cloud-moment';
import type { CloudPicture } from './cloud-noise';
import shadeEasingShader from './cloud-shade-easing.frag.glsl';
import shadeShader from './cloud-shade.frag.glsl';
import { cloudsConfig as config } from './clouds-config';
import { createPictureInStrips, paintStrip } from './picture-in-strips';

export interface CloudShadeMap {
  texture: Texture;
  /** Redraws a strip of the map, or with `isWhole` all of it, and shows it at once. */
  update(now: CloudMoment, sunDirection: Vector3, dt: number, isWhole: boolean): void;
}

/** How far the light goes this frame towards what the clouds in its way let through now. */
export function easedShare(dt: number): number {
  return Math.min(1, dt * config.shadeFollows);
}

/** The map of the clouds' shadows on the sea and the island, seen from above. */
export function createCloudShadeMap(
  renderer: WebGLRenderer,
  noise: CloudPicture,
  weatherMap: CloudPicture,
): CloudShadeMap {
  const { shadeMapSize: size, shadeMapStrips: strips } = config;
  const drawn = createPictureInStrips(size, size);
  const uniforms = {
    ...createFieldUniforms(noise, weatherMap, size, size),
    uShadowStrength: { value: 1 },
  };
  const painter = createPicturePainter(renderer, {
    fragmentShader: shadeShader,
    defines: {
      ...fieldDefines(),
      SHADE_SPAN: glslFloat(config.shadeMapSpan),
      SHADOW_DENSITY: glslFloat(config.shadowDensity),
    },
    uniforms,
  });

  // What the world is shown follows what is drawn by degrees. Under a low sun the clouds' shadows cross the sea at
  // a kilometre a second, with edges one dot wide: shown as they are drawn, a strip every eighth frame, they took
  // all the water in view from sunlight to shade at once, and it flickered. (Half floats, or steps this small round
  // to nothing; where the card cannot draw into them the shadows are shown as drawn.)
  const shown = canDrawHalfFloats(renderer)
    ? createPictureInStrips(size, size, HalfFloatType)
    : drawn;
  const easingUniforms = {
    uShadeDrawn: { value: drawn.texture },
    uPictureSize: uniforms.uPictureSize,
    uShare: { value: 1 },
  };
  const easingPainter = createPicturePainter(renderer, {
    fragmentShader: shadeEasingShader,
    defines: {},
    uniforms: easingUniforms,
    transparent: true,
  });

  let nextStrip = 0;
  let isEmpty = true;

  function easeTowardsDrawn(share: number): void {
    easingUniforms.uShare.value = share;
    // (over what is there, which three.js would wipe first)
    const wipesFirst = renderer.autoClear;
    renderer.autoClear = false;
    easingPainter.paint(shown);
    renderer.autoClear = wipesFirst;
  }

  return {
    texture: shown.texture,
    update(now, sunDirection, dt, isWhole) {
      const drawsItAll = isWhole || isEmpty;
      isEmpty = false;
      showMoment(uniforms, now);
      uniforms.uLightDirection.value.copy(sunDirection);
      uniforms.uShadowStrength.value = smoothstep(...config.shadowsFadeBetween, sunDirection.y);
      for (let i = 0; i < (drawsItAll ? strips : 1); i++) {
        paintStrip(painter, drawn, nextStrip, strips);
        nextStrip = (nextStrip + 1) % strips;
      }
      if (shown !== drawn) easeTowardsDrawn(drawsItAll ? 1 : easedShare(dt));
    },
  };
}
