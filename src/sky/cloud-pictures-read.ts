import { wrap } from '../core/maths';
import { NOISE_PICTURE_WIDTH, NOISE_TILE } from './cloud-noise';
import { cloudsConfig } from './clouds-config';

// The two pictures the clouds are made of, read by the program between their dots as the graphics card reads them.

const { noiseSize, noiseSlicesAcross, weatherMapSize } = cloudsConfig;

export const WEATHER_CHANNEL = { cumulus: 0, towers: 1, height: 2 } as const;

function mustBeSquarePicture(pixels: Uint8Array, side: number, name: string): void {
  if (pixels.length !== side * side * 4) {
    throw new Error(`the ${name} is not the ${side} dots square that the cloud field reads`);
  }
}

/** Four neighbouring dots blended: `fx` of the way along each row, `fy` from row to row. */
function blend(
  first0: number,
  first1: number,
  second0: number,
  second1: number,
  fx: number,
  fy: number,
): number {
  return (first0 * (1 - fx) + first1 * fx) * (1 - fy) + (second0 * (1 - fx) + second1 * fx) * fy;
}

/** Reads one channel of the weather map, which repeats every 1 each way: 0..1. */
export function createWeatherMapReader(
  weatherPixels: Uint8Array,
): (u: number, v: number, channel: number) => number {
  mustBeSquarePicture(weatherPixels, weatherMapSize, 'weather map');

  return (u, v, channel) => {
    const x = u * weatherMapSize - 0.5;
    const y = v * weatherMapSize - 0.5;
    const left = Math.floor(x);
    const top = Math.floor(y);
    const x0 = wrap(left, weatherMapSize);
    const x1 = wrap(left + 1, weatherMapSize);
    const row0 = wrap(top, weatherMapSize) * weatherMapSize;
    const row1 = wrap(top + 1, weatherMapSize) * weatherMapSize;
    const dots = blend(
      weatherPixels[(row0 + x0) * 4 + channel],
      weatherPixels[(row0 + x1) * 4 + channel],
      weatherPixels[(row1 + x0) * 4 + channel],
      weatherPixels[(row1 + x1) * 4 + channel],
      x - left,
      y - top,
    );
    return dots / 255;
  };
}

/**
 * Reads the shape noise at a point of its cube, which repeats every 1 each way: x and y lie within a slice, z runs
 * through the slices. 0..1.
 */
export function createShapeNoiseReader(
  noisePixels: Uint8Array,
): (x: number, y: number, z: number) => number {
  mustBeSquarePicture(noisePixels, NOISE_PICTURE_WIDTH, 'cloud noise');

  // Dots x0 and x0 + 1 of rows y0 and y0 + 1 of one slice, blended. The tile starts one dot in,
  // so its border holds x0 = -1 and x0 + 1 = noiseSize.
  function readSlice(slice: number, x0: number, y0: number, fx: number, fy: number): number {
    const tileRow = Math.floor(slice / noiseSlicesAcross);
    const tileColumn = slice % noiseSlicesAcross;
    const dot =
      (tileRow * NOISE_TILE + y0 + 1) * NOISE_PICTURE_WIDTH + tileColumn * NOISE_TILE + x0 + 1;
    const thisRow = dot * 4;
    const nextRow = (dot + NOISE_PICTURE_WIDTH) * 4;
    return blend(
      noisePixels[thisRow],
      noisePixels[thisRow + 4],
      noisePixels[nextRow],
      noisePixels[nextRow + 4],
      fx,
      fy,
    );
  }

  return (x, y, z) => {
    const u = (x - Math.floor(x)) * noiseSize - 0.5;
    const v = (y - Math.floor(y)) * noiseSize - 0.5;
    const depth = (z - Math.floor(z)) * noiseSize;
    const z0 = Math.floor(depth) % noiseSize;
    const z1 = (z0 + 1) % noiseSize;
    const fz = depth - Math.floor(depth);
    const x0 = Math.floor(u);
    const y0 = Math.floor(v);
    const fx = u - x0;
    const fy = v - y0;
    return (readSlice(z0, x0, y0, fx, fy) * (1 - fz) + readSlice(z1, x0, y0, fx, fy) * fz) / 255;
  };
}
