import type { Texture, Vector3, WebGLRenderer } from 'three';
import { createCloudField } from './cloud-field';
import { boilSpeed, driftSpeed, type CloudMoment } from './cloud-moment';
import type { CloudPicture } from './cloud-noise';
import { createCloudShadeMap, easedShare } from './cloud-shade-map';
import { skyConfig } from './sky-config';
import { createSkyPictures, type SkyPicturesFrame, type SkyPicturesUniforms } from './sky-pictures';
import type { Weather } from './weather';

// The clouds: all of them, as real volumes.
//
// Clouds are not surfaces, so they are not drawn as surfaces. There is a field of cloud in the
// air round the island - fair-weather cumulus with flat bases at 800 m, here and there a tower
// several kilometres tall, thin cirrus far above - described by two small noise pictures
// (cloud-noise.ts, weather-map.ts) and a formula (cloud-field.glsl). Three things walk through it:
//   sky-pictures.ts      from the eye, for what the sky shows: how much cloud a line of sight
//                        passes, how much sunlight reaches each bit of it, how much haze lies in front
//   cloud-shade-map.ts   from the ground towards the sun, for the shadows on the sea and the land
//   cloud-field.ts       from the camera towards the sun, in the program, for the lamp and the glare
// Here are the field's clocks, which go by the wind, and what the three are told each frame.

export interface CloudsDependencies {
  renderer: WebGLRenderer;
  weather: Weather;
  noise: CloudPicture;
  weatherMap: CloudPicture;
  /** How wide to make a sky picture, in dots. The tests ask for smaller ones than the config's. */
  pictureWidth: number;
}

export interface CloudsFrame extends SkyPicturesFrame {
  dt: number;
  /** The true time since the last frame. */
  realSeconds: number;
  /** A test has stopped the clock: one whole picture is drawn for the moment, at once. */
  isClockStopped: boolean;
  /** The unit vector towards the moon, which lights the clouds at night. */
  moonDirection: Vector3;
  /** In metres. */
  cameraPosition: Vector3;
}

/** The uniforms the clouds own. Every shader that shows the sky or its shadows shares them. */
export type CloudUniforms = SkyPicturesUniforms & {
  /** The map of the clouds' shadows. */
  uCloudShadeMap: { value: Texture | null };
  /** How much of the sun reaches the camera through the clouds. */
  uSunThroughCloud: { value: number };
  /** The wind's strength. */
  uWind: { value: number };
};

export interface Clouds {
  uniforms: CloudUniforms;
  /** How tall a sky picture is, in dots: an eighth of its width. */
  pictureHeight: number;
  /** How much of the sun (by night, the moon) reaches the camera through the clouds, 0 to 1, as of the last update. */
  readonly sunThrough: number;
  update(frame: CloudsFrame): void;
  /** For the debug panel: the sky's picture and the clouds' shade are no longer redrawn, and the clouds stand where they are. */
  standStill(on: boolean): void;
  readonly areStandingStill: boolean;
}

// A frame that took longer than this is counted as this: a pause must not skip the weather on.
const LONGEST_FRAME = 0.5;

export function createClouds(dependencies: CloudsDependencies): Clouds {
  const { renderer, weather, noise, weatherMap, pictureWidth } = dependencies;
  const skyPictures = createSkyPictures({ renderer, noise, weatherMap, width: pictureWidth });
  const shadeMap = createCloudShadeMap(renderer, noise, weatherMap);
  const field = createCloudField(noise.pixels, weatherMap.pixels);
  const uniforms: CloudUniforms = {
    ...skyPictures.uniforms,
    uCloudShadeMap: { value: null },
    uSunThroughCloud: { value: 1 },
    uWind: { value: skyConfig.wind.usualBreeze },
  };
  const now: CloudMoment = { cloudCover: 1, drift: 0, boil: 0 };
  let areStandingStill = false;
  let sunThrough = 1;

  return {
    uniforms,
    pictureHeight: skyPictures.height,
    get sunThrough() {
      return sunThrough;
    },
    get areStandingStill() {
      return areStandingStill;
    },
    standStill(on) {
      areStandingStill = on;
    },

    update(frame) {
      const { time, dt, isClockStopped, sunDirection, cameraPosition } = frame;
      const clocksRun = !isClockStopped && !areStandingStill;
      const seconds = Math.min(frame.realSeconds, LONGEST_FRAME);
      if (clocksRun) weather.update(seconds);
      const wind = weather.wind.now;
      now.cloudCover = weather.cloudCover.now;
      if (isClockStopped) {
        now.drift = time * driftSpeed(wind);
        now.boil = time;
      } else if (clocksRun) {
        now.drift += seconds * driftSpeed(wind);
        now.boil += seconds * boilSpeed(wind);
      }

      const light = frame.night > 0.5 ? frame.moonDirection : sunDirection;
      let slid = 1;
      if (isClockStopped) skyPictures.drawForStoppedClock(frame, now, wind, light);
      else if (clocksRun) slid = skyPictures.drawAsTimePasses(frame, now, wind, light);
      skyPictures.show(now, slid);
      if (!areStandingStill) shadeMap.update(now, sunDirection, dt, isClockStopped);

      const through = field.sunThrough(
        cameraPosition.x / 1000,
        cameraPosition.z / 1000,
        light,
        now,
      );
      // Eased, so that a cloud's edge does not flicker the light.
      sunThrough = isClockStopped ? through : sunThrough + (through - sunThrough) * easedShare(dt);

      uniforms.uSunThroughCloud.value = sunThrough;
      uniforms.uCloudShadeMap.value = shadeMap.texture;
      uniforms.uWind.value = wind;
    },
  };
}
