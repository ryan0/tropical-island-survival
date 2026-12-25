import {
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  RepeatWrapping,
  RGBAFormat,
} from 'three';
import { createCanvas } from '../../core/canvas';
import { smoothstep } from '../../core/maths';
import { latticeRandom, valueNoise } from '../value-noise';

// The skin of old coral rock, a metre of it, scanned (CREDITS.md): what every rock of the shore is
// drawn with. The scan's file holds how light the rock is and, beside it, how high it stands; what
// the rock's shader wants of the height is which way the skin is tipped, so that the sun can light
// each lump and pit of it (three.js's Lambert lights a mesh by its corners alone, which are a
// hand's breadth apart). So the slopes are worked out here, once, and kept with the rest.

/** How steep a slope the picture can hold: a rise of so much for each step along. */
const STEEPEST = 1.6;
/** From the lowest hollow of the scan to its highest lump, as a share of the metre it covers. */
const DEPTH = 0.1;
/**
 * How light the rock is counts as height, too, by this share: the pores a pencil's point would
 * enter are dark in the photograph and too fine for the scan's height.
 */
const PORES = 0.045;
const MOST_ANISOTROPY = 4;
/**
 * The scan is of rock in a wall, out of the rain: the pits that rain and spray eat into rock on a
 * shore are added to it, in clusters, few large ones and many small. Their size is a share of the
 * picture's side; how deep they go, of what the picture can hold; and how dark they are. (Round,
 * dark and evenly strewn, they were a lava's bubbles.)
 */
const PITS = { tried: 1100, smallest: 0.0025, largest: 0.013, deep: 0.38, dark: 0.24 };
const PITS_SEED = 71;
/** How many clusters lie along the picture's side, and how ragged the scan's own height makes a pit's edge. */
const CLUSTERS = 5;
const RAGGED = 2.2;

/** Eats the pits into the scan as it was read: its light on the left, its height on the right. */
function eatPits(data: Uint8ClampedArray, size: number): void {
  const chance = (pit: number, what: number) => latticeRandom(pit, what, 0, PITS_SEED);
  for (let pit = 0; pit < PITS.tried; pit++) {
    const [acrossIt, downIt] = [chance(pit, 0), chance(pit, 1)];
    const clustered = valueNoise(acrossIt * CLUSTERS, downIt * CLUSTERS, 0.5, PITS_SEED);
    if (chance(pit, 3) > smoothstep(0.35, 0.75, clustered)) continue;
    const middleX = Math.floor(acrossIt * size);
    const middleY = Math.floor(downIt * size);
    const radius =
      size * (PITS.smallest + (PITS.largest - PITS.smallest) * Math.pow(chance(pit, 2), 3));
    const middleHeight = data[(middleY * 2 * size + size + middleX) * 4];
    const reach = Math.ceil(radius * 1.3);
    for (let y = -reach; y <= reach; y++) {
      for (let x = -reach; x <= reach; x++) {
        const column = (middleX + x + size) % size;
        const row = (middleY + y + size) % size;
        const at = (row * 2 * size + column) * 4;
        const stands = (data[at + size * 4] - middleHeight) / 255;
        const deep = 1 - (x * x + y * y) / (radius * radius) - RAGGED * stands;
        if (deep <= 0) continue;
        const eaten = Math.min(1, 1.5 * deep);
        data[at] *= 1 - PITS.dark * eaten;
        data[at + size * 4] *= 1 - PITS.deep * eaten;
      }
    }
  }
}

/**
 * Red: how light the rock is. Green: how high it stands. Blue and alpha: how it slopes along the
 * picture's width and down it, 0.5 for level, by `CORAL_ROCK_STEEPEST` at the most.
 */
export function createCoralRockPicture(scan: HTMLImageElement, maxAnisotropy: number): DataTexture {
  const size = scan.height;
  const { canvas, context } = createCanvas(2 * size, size, 'the coral rock');
  context.drawImage(scan, 0, 0);
  const { data } = context.getImageData(0, 0, canvas.width, size);
  eatPits(data, size);
  const lightAt = (x: number, y: number) => data[(y * 2 * size + x) * 4];
  const heightAt = (x: number, y: number) => data[(y * 2 * size + size + x) * 4];
  /** The height at a dot, which may be over the picture's edge (it comes round again), as a share of its side. */
  const standsAt = (x: number, y: number): number => {
    const column = (x + size) % size;
    const row = (y + size) % size;
    return (heightAt(column, row) * DEPTH + lightAt(column, row) * PORES) / 255;
  };

  const pixels = new Uint8Array(size * size * 4);
  const written = new Uint8ClampedArray(pixels.buffer);
  const asSlope = (rise: number) => 127.5 + (127.5 * (rise * size)) / 2 / STEEPEST;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const at = (y * size + x) * 4;
      written[at] = lightAt(x, y);
      written[at + 1] = heightAt(x, y);
      written[at + 2] = asSlope(standsAt(x + 1, y) - standsAt(x - 1, y));
      written[at + 3] = asSlope(standsAt(x, y + 1) - standsAt(x, y - 1));
    }
  }

  const texture = new DataTexture(pixels, size, size, RGBAFormat);
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = Math.min(MOST_ANISOTROPY, maxAnisotropy);
  texture.needsUpdate = true;
  return texture;
}

/** What the rock's shader multiplies a slope read from the picture by. */
export const CORAL_ROCK_STEEPEST = STEEPEST;
