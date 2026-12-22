import {
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  RGBAFormat,
  RepeatWrapping,
} from 'three';
import { FULL_TURN, clamp, mix, smoothstep, wrap } from '../core/maths';
import type { Random } from '../core/random';
import { seaConfig } from './sea-config';

// The billows of white water, as one small repeating picture: water churned over and over, in lumps
// of every size from a stride to a hand, each broken up by the next smaller and parted by narrow
// creases. The breaker's own mesh stands out by it and its shader is lit by it (billows.glsl), so
// that the lumps the light finds are the lumps that are there.
//
// (It was round puffs scattered on a grid once, in three sizes: smooth-sided and much of a size,
// they made the wave a bank of styrofoam.)
//
//   red, green   the slope of the heap: across the picture and down it, 0.5 where it is level
//   blue         the height of its larger lumps alone, which a mesh's corners can follow
//   alpha        how open to the sky a place is: 0 deep in a crease, 1 on a lump's top

const { size: SIZE, layers: LAYERS, folds: FOLDS, steepest: STEEPEST } = seaConfig.billowsPicture;
// How many of the layers, the largest first, a mesh's corners follow. (Its columns lie 0.4 m apart:
// the second layer's lumps were two columns wide, and stood as tents with straight sides.)
const LAYERS_IN_THE_MESH = 1;
// The noise lies between about -0.7 and 0.7: this brings the lumps' tops to 1.
const NOISE_TO_LUMPS = 1.45;
// The small lumps lie on the large ones' tops and sides: in the creases there is this share of them.
const LUMPS_IN_CREASES = 0.35;
// A crease is so wide, in heights of the lump beside it.
const CREASE_WIDE = 0.5;

type Noise = (u: number, v: number) => number;

/** Smooth noise about nought that repeats at 1, with so many cells across and down. */
function createNoise(random: Random, across: number, down: number): Noise {
  const leans = Array.from({ length: across * down }, () => {
    const direction = random() * FULL_TURN;
    return { x: Math.cos(direction), y: Math.sin(direction) };
  });
  const ease = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
  return (u, v) => {
    const x = u * across;
    const y = v * down;
    const column = Math.floor(x);
    const row = Math.floor(y);
    const dx = x - column;
    const dy = y - row;
    const corner = (right: number, below: number) => {
      const lean = leans[wrap(row + below, down) * across + wrap(column + right, across)];
      return lean.x * (dx - right) + lean.y * (dy - below);
    };
    const share = ease(dx);
    return mix(
      mix(corner(0, 0), corner(1, 0), share),
      mix(corner(0, 1), corner(1, 1), share),
      ease(dy),
    );
  };
}

function toByte(value: number): number {
  return Math.round(255 * clamp(value, 0, 1));
}

export function createBillowsPicture(random: Random): DataTexture {
  const layers = LAYERS.map(({ across, down, weight, crease }) => ({
    weight,
    crease,
    noise: createNoise(random, across, down),
  }));
  // (The whole is folded over on itself, or the creases would show the grid the noise is made on.)
  const foldAcross = createNoise(random, FOLDS.cells, FOLDS.cells);
  const foldDown = createNoise(random, FOLDS.cells, FOLDS.cells);

  const heights = new Float32Array(SIZE * SIZE);
  const pixels = new Uint8Array(SIZE * SIZE * 4);
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const dot = y * SIZE + x;
      const u = x / SIZE + FOLDS.by * foldAcross(x / SIZE, y / SIZE);
      const v = y / SIZE + FOLDS.by * foldDown(x / SIZE, y / SIZE);
      let height = 0;
      let inTheMesh = 0;
      let openness = 1;
      let onTheLarger = 1;
      layers.forEach(({ noise, weight, crease }, layer) => {
        // (from a sharp crease up to a round top)
        const shortOfTop = 1 - Math.min(Math.abs(noise(u, v)) * NOISE_TO_LUMPS, 1);
        const lump = 1 - shortOfTop * shortOfTop;
        height += weight * lump * onTheLarger;
        if (layer < LAYERS_IN_THE_MESH) inTheMesh += weight * lump * onTheLarger;
        openness *= 1 - crease * (1 - smoothstep(0, CREASE_WIDE, lump));
        onTheLarger *= mix(LUMPS_IN_CREASES, 1, smoothstep(0, 0.6, lump));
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
