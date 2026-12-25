import { Vector2, Vector3, Vector4, type Texture } from 'three';
import { glslFloat, glslVec2 } from '../shaders/defines';
import type { CloudMoment } from './cloud-moment';
import { NOISE_PICTURE_WIDTH, NOISE_TILE, type CloudPicture } from './cloud-noise';
import { cloudsConfig as config } from './clouds-config';

// What a shader that walks through the cloud field (cloud-field.glsl) is given: the field itself as
// defines and two noise pictures, and the moment it is to be shown at.

export interface CloudFieldUniforms {
  uCloudCover: { value: number };
  uShapeNoise: { value: Texture };
  uWeatherMap: { value: Texture };
  /** The unit vector towards the light the clouds are lit by. */
  uLightDirection: { value: Vector3 };
  /** x, y: how far the field has slid from where the island was on the weather map; w: the grain of the picture. */
  uFieldPlace: { value: Vector4 };
  uBoil: { value: Vector4 };
  /** The size of the picture that is drawn, in dots. */
  uPictureSize: { value: Vector2 };
}

export function createFieldUniforms(
  noise: CloudPicture,
  weatherMap: CloudPicture,
  width: number,
  height: number,
): CloudFieldUniforms {
  return {
    uCloudCover: { value: 1 },
    uShapeNoise: { value: noise.texture },
    uWeatherMap: { value: weatherMap.texture },
    uLightDirection: { value: new Vector3(0, 1, 0) },
    uFieldPlace: { value: new Vector4() },
    uBoil: { value: new Vector4() },
    uPictureSize: { value: new Vector2(width, height) },
  };
}

export function fieldDefines(): Record<string, string> {
  return {
    EARTH_CURVE: glslFloat(config.earthCurve),
    SUNSET_LANE: glslVec2(Math.sin(config.sunsetBearing), Math.cos(config.sunsetBearing)),
    SUNRISE_LANE: glslVec2(Math.sin(config.sunriseBearing), Math.cos(config.sunriseBearing)),
    CLOUD_BASE: glslFloat(config.cloudBase),
    HIGHEST_TOP: glslFloat(config.highestTop),
    SHAPE_REPEAT: glslFloat(config.shapeRepeat),
    SHAPE_STRETCH: glslVec2(...config.shapeStretch),
    CUMULUS_TOPS: glslVec2(...config.cumulusTops),
    TOWER_TOPS: glslVec2(...config.towerTops),
    IS_TOWER_BETWEEN: glslVec2(...config.isTowerBetween),
    HORIZON_COVER: glslFloat(config.horizonCover),
    HORIZON_ROW_FROM: glslVec2(...config.horizonRowFrom),
    EDGE_SHARPNESS: glslFloat(config.edgeSharpness),
    WEATHER_MAP_SPAN: glslFloat(config.weatherMapSpan),
    NOISE_SIZE: glslFloat(config.noiseSize),
    NOISE_SLICES_ACROSS: glslFloat(config.noiseSlicesAcross),
    NOISE_TILE: glslFloat(NOISE_TILE),
    NOISE_PICTURE_WIDTH: glslFloat(NOISE_PICTURE_WIDTH),
  };
}

/** Has the field drawn as it is at a moment. */
export function showMoment(
  uniforms: CloudFieldUniforms,
  { cloudCover, drift, boil }: CloudMoment,
): void {
  uniforms.uCloudCover.value = cloudCover;
  uniforms.uFieldPlace.value.set(
    config.startsAt[0] + config.drift[0] * drift,
    config.startsAt[1] + config.drift[1] * drift,
    0,
    0,
  );
  uniforms.uBoil.value.set(
    config.shapeSlide[0] * boil,
    config.shapeSlide[1] * boil,
    (boil * config.shapeRise) % 1,
    (boil * config.lumpsRise) % 1,
  );
}
