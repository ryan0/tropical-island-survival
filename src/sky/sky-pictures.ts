import {
  Color,
  LinearMipmapLinearFilter,
  RepeatWrapping,
  Vector4,
  type Texture,
  type Vector3,
  type WebGLRenderer,
  type WebGLRenderTarget,
} from 'three';
import { clamp } from '../core/maths';
import { createPicturePainter } from '../shaders/picture-drawn-once';
import bakeShader from './cloud-bake.frag.glsl';
import { createFieldUniforms, fieldDefines, showMoment } from './cloud-field-in-shaders';
import { boilSpeed, driftSpeed, type CloudMoment } from './cloud-moment';
import type { CloudPicture } from './cloud-noise';
import { cloudsConfig as config } from './clouds-config';
import { createPictureInStrips, paintStrip } from './picture-in-strips';

// Walking through the clouds is far too slow to do for every dot of the screen every frame. So it
// is done into a picture of the whole sky instead (all 360 degrees round, horizon to zenith), a
// thin strip of it each frame; the sky's shader then only has to look its direction up in that
// picture. Three such pictures take turns: the sky shows a blend sliding from the last finished one
// to the newest while the third is being redrawn, so the clouds change smoothly - they drift with
// the wind (each picture is slid to where its clouds have got to by now), and they billow and
// re-form.
//
// What a sky picture holds, for each direction (already multiplied by how much of it shows
// through nearer cloud):
//   red     sunlit cloud (to be coloured by the sun of the moment)
//   green   cloud lit by the sky (to be coloured by the shade colour)
//   blue    cloud lost in haze (takes the sky's own colour)
//   alpha   how much the clouds hide of what is behind them

export interface SkyPicturesDependencies {
  renderer: WebGLRenderer;
  noise: CloudPicture;
  weatherMap: CloudPicture;
  /** How wide to make a picture, in dots. */
  width: number;
}

export interface SkyPicturesFrame {
  /** Seconds on the clock the waves run by. */
  time: number;
  /** The unit vector towards the sun. */
  sunDirection: Vector3;
  /** 0 by day to 1 at night. */
  night: number;
}

export interface SkyPicturesUniforms {
  /** The two sky pictures being blended, and how far from the first to the second. */
  uSkyPictureFrom: { value: Texture | null };
  uSkyPictureTo: { value: Texture | null };
  uSkyPictureBlend: { value: number };
  /** How far the clouds of each have drifted since it was drawn, in km: the first's x and z, then the second's. */
  uSkyPictureDrift: { value: Vector4 };
}

export interface SkyPictures {
  uniforms: SkyPicturesUniforms;
  /** How tall a picture is, in dots: an eighth of its width. */
  height: number;
  /**
   * Draws a little more of the picture being redrawn, for clouds lit from `light`; returns how far
   * the sky has slid from the one picture on show to the other, 0 to 1.
   */
  drawAsTimePasses(frame: SkyPicturesFrame, now: CloudMoment, wind: number, light: Vector3): number;
  /** With the clock stopped: one whole picture for the moment, drawn once. */
  drawForStoppedClock(
    frame: SkyPicturesFrame,
    now: CloudMoment,
    wind: number,
    light: Vector3,
  ): void;
  /** Has the sky show the clouds where they have drifted to by now, slid so far. */
  show(now: CloudMoment, slid: number): void;
}

interface SkyPicture {
  target: WebGLRenderTarget;
  /** The drift clock at the moment it shows. */
  drift: number;
}

const { pictureStrips, pictureStripsEachFrame: stripsEachFrame, slideSeconds: slideTakes } = config;

function createSkyPicture(width: number, height: number): SkyPicture {
  const target = createPictureInStrips(width, height);
  target.texture.wrapS = RepeatWrapping;
  // (with softer copies of itself, for water that mirrors it blurred: made once it is whole, in drawStrips)
  target.texture.minFilter = LinearMipmapLinearFilter;
  target.texture.generateMipmaps = true;
  return { target, drift: 0 };
}

export function createSkyPictures(dependencies: SkyPicturesDependencies): SkyPictures {
  const { renderer, noise, weatherMap, width } = dependencies;
  const height = width / 8;
  const fieldUniforms = createFieldUniforms(noise, weatherMap, width, height);
  const painter = createPicturePainter(renderer, {
    fragmentShader: bakeShader,
    defines: fieldDefines(),
    uniforms: { ...fieldUniforms },
  });
  const uniforms: SkyPicturesUniforms = {
    uSkyPictureFrom: { value: null },
    uSkyPictureTo: { value: null },
    uSkyPictureBlend: { value: 0 },
    uSkyPictureDrift: { value: new Vector4() },
  };

  let shownFrom = createSkyPicture(width, height);
  let shownTo = createSkyPicture(width, height);
  let beingDrawn = createSkyPicture(width, height);
  let isFirstFrame = true;
  let isFirstPicture = true;
  let isDrawing = false;
  let stripsDrawn: number = pictureStrips;
  let picturesBegun = 0;
  let drawingBegan = 0;
  // The sky takes as long to slide from one picture to the next as the next took to draw.
  let slideSeconds: number = slideTakes.atFirst;
  let slideBegan = -Infinity;
  let momentDrawnWithClockStopped = '';
  const ahead: CloudMoment = { cloudCover: 1, drift: 0, boil: 0 };

  /** Sets up a redraw showing the clouds as they will be `seconds` from now. */
  function beginPicture(seconds: number, now: CloudMoment, wind: number, light: Vector3): void {
    ahead.cloudCover = now.cloudCover;
    ahead.drift = now.drift + seconds * driftSpeed(wind);
    ahead.boil = now.boil + seconds * boilSpeed(wind);
    showMoment(fieldUniforms, ahead);
    // A different grain in each picture, so that it averages away.
    fieldUniforms.uFieldPlace.value.w = (picturesBegun++ * 7.31) % 64;
    fieldUniforms.uLightDirection.value.copy(light);
    beingDrawn.drift = ahead.drift;
    stripsDrawn = 0;
    isDrawing = true;
  }

  function drawStrips(count: number): void {
    const { target } = beingDrawn;
    for (let i = 0; i < count && stripsDrawn < pictureStrips; i++) {
      target.texture.generateMipmaps = stripsDrawn === pictureStrips - 1;
      paintStrip(painter, target, stripsDrawn, pictureStrips);
      stripsDrawn++;
    }
  }

  /** The newest picture goes on show, and the oldest is the next to be redrawn. */
  function takeTurns(): void {
    const oldest = shownFrom;
    shownFrom = shownTo;
    shownTo = beingDrawn;
    beingDrawn = oldest;
    isDrawing = false;
    isFirstPicture = false;
  }

  /** Empty skies for the very first picture to fade in from. */
  function emptyThePictures(): void {
    const clearColour = new Color();
    const clearAlpha = renderer.getClearAlpha();
    renderer.getClearColor(clearColour);
    renderer.setClearColor(0, 0);
    for (const { target } of [shownFrom, shownTo, beingDrawn]) {
      target.scissor.set(0, 0, width, height);
      renderer.setRenderTarget(target);
      renderer.clear();
    }
    renderer.setRenderTarget(null);
    renderer.setClearColor(clearColour, clearAlpha);
  }

  // In a high wind the clouds travel far between redraws, so the sky is redrawn two or three
  // times as often. The very first picture is drawn fast.
  function stripsThisFrame(wind: number): number {
    const { usual, inWind, inHighWind, ofFirstPicture } = stripsEachFrame;
    if (isFirstPicture) return ofFirstPicture;
    const speed = driftSpeed(wind);
    if (speed > inHighWind.driftAbove) return inHighWind.strips;
    return speed > inWind.driftAbove ? inWind.strips : usual;
  }

  return {
    uniforms,
    height,

    drawAsTimePasses({ time }, now, wind, light) {
      if (isFirstFrame) emptyThePictures();
      isFirstFrame = false;

      let slid = Math.min(1, (time - slideBegan) / slideSeconds);
      if (stripsDrawn === pictureStrips && slid === 1) {
        if (isDrawing) {
          slideSeconds = clamp(time - drawingBegan, slideTakes.least, slideTakes.most);
          slideBegan = time;
          slid = 0;
          takeTurns();
        }
        drawingBegan = time;
        // It will be on show from one slide to three slides from now.
        beginPicture(2 * slideSeconds, now, wind, light);
      }
      drawStrips(stripsThisFrame(wind));
      return slid;
    },

    drawForStoppedClock({ time, sunDirection, night }, now, wind, light) {
      const moment = `${time},${sunDirection.x.toFixed(3)},${sunDirection.y.toFixed(3)},${night.toFixed(2)},${now.cloudCover},${wind}`;
      if (moment === momentDrawnWithClockStopped) return;

      momentDrawnWithClockStopped = moment;
      beginPicture(0, now, wind, light);
      drawStrips(pictureStrips);
      // (The three still take turns, though only the newest shows: with two places holding one picture, the sky
      // jumped at every third picture once the clock ran again, for it was drawn into while it was on show.
      // And what was half drawn when the clock stopped is not to be shown once it runs again: the sky faded to
      // an empty one.)
      takeTurns();
      isFirstFrame = false;
      slideBegan = -Infinity;
    },

    show(now, slid) {
      uniforms.uSkyPictureFrom.value = shownFrom.target.texture;
      uniforms.uSkyPictureTo.value = shownTo.target.texture;
      uniforms.uSkyPictureBlend.value = slid;
      const sinceFrom = now.drift - shownFrom.drift;
      const sinceTo = now.drift - shownTo.drift;
      uniforms.uSkyPictureDrift.value.set(
        config.drift[0] * sinceFrom,
        config.drift[1] * sinceFrom,
        config.drift[0] * sinceTo,
        config.drift[1] * sinceTo,
      );
    },
  };
}
