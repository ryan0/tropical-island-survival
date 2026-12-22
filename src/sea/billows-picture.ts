import {
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  RGBAFormat,
  RepeatWrapping,
} from 'three';
import { clamp, smoothstep, wrap } from '../core/maths';
import type { Random } from '../core/random';
import { seaConfig } from './sea-config';

// The billows of white water, as one small repeating picture: round puffs of many sizes heaped on
// one another, with narrow creases between them, as a cloud's are. The breaker's own mesh stands
// out by it and its shader is lit by it (billows.glsl), so that the lumps the light finds are the
// lumps that are there.
//
//   red, green   the slope of the heap: across the picture and down it, 0.5 where it is level
//   blue         the height of its larger puffs alone, which a mesh's corners can follow
//   alpha        how open to the sky a place is: 0 deep in a crease, 1 on a puff's top

interface Puff {
  across: number;
  down: number;
  size: number;
}

const { size: SIZE, puffs: LAYERS, steepest: STEEPEST } = seaConfig.billowsPicture;
// How many of the layers, the largest first, a mesh's corners follow.
const LAYERS_IN_THE_MESH = 2;
// How quickly a puff falls away from its top: by this much, a cell's width from it.
const ROUNDNESS = 1.15;

/** One puff in each cell of a square grid, somewhere in it, each its own size. */
function scatterPuffs(random: Random, cells: number): Puff[] {
  return Array.from({ length: cells * cells }, () => ({
    across: random(),
    down: random(),
    size: 0.55 + 0.45 * random(),
  }));
}

/** The highest of the puffs over a spot (0 to 1), and how far it stands over the next highest. */
function highestPuff(puffs: readonly Puff[], cells: number, u: number, v: number) {
  const column = Math.floor(u * cells);
  const row = Math.floor(v * cells);
  let highest = 0;
  let next = 0;
  for (let down = -1; down <= 1; down++) {
    for (let across = -1; across <= 1; across++) {
      const puff = puffs[wrap(row + down, cells) * cells + wrap(column + across, cells)];
      const dx = column + across + puff.across - u * cells;
      const dy = row + down + puff.down - v * cells;
      const height = puff.size - ROUNDNESS * (dx * dx + dy * dy);
      if (height > highest) {
        next = highest;
        highest = height;
      } else if (height > next) {
        next = height;
      }
    }
  }
  return { height: highest, overNext: highest - next };
}

function toByte(value: number): number {
  return Math.round(255 * clamp(value, 0, 1));
}

export function createBillowsPicture(random: Random): DataTexture {
  const layers = LAYERS.map(({ cells, weight }) => ({
    cells,
    weight,
    puffs: scatterPuffs(random, cells),
  }));
  const heights = new Float32Array(SIZE * SIZE);
  const pixels = new Uint8Array(SIZE * SIZE * 4);
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const dot = y * SIZE + x;
      let height = 0;
      let inTheMesh = 0;
      let openness = 1;
      layers.forEach(({ cells, weight, puffs }, layer) => {
        const puff = highestPuff(puffs, cells, x / SIZE, y / SIZE);
        height += weight * puff.height;
        if (layer < LAYERS_IN_THE_MESH) inTheMesh += weight * puff.height;
        openness *= 1 - weight * (1 - smoothstep(0, 0.35, puff.overNext));
      });
      heights[dot] = height;
      pixels[dot * 4 + 2] = toByte(inTheMesh);
      pixels[dot * 4 + 3] = toByte(openness);
    }
  }
  // (the slope over a dot to either side, in heights for one width of the picture)
  const slope = (from: number, to: number) =>
    0.5 + (0.5 * (heights[to] - heights[from]) * (SIZE / 2)) / STEEPEST;
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const dot = y * SIZE + x;
      const row = y * SIZE;
      pixels[dot * 4] = toByte(slope(row + wrap(x - 1, SIZE), row + wrap(x + 1, SIZE)));
      pixels[dot * 4 + 1] = toByte(
        slope(wrap(y - 1, SIZE) * SIZE + x, wrap(y + 1, SIZE) * SIZE + x),
      );
    }
  }

  const texture = new DataTexture(pixels, SIZE, SIZE, RGBAFormat);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}
