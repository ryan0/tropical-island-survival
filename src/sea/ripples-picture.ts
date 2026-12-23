import {
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  RGBAFormat,
  RepeatWrapping,
} from 'three';
import { FULL_TURN, wrap } from '../core/maths';
import type { Random } from '../core/random';
import { seaConfig } from './sea-config';

// The ripples the wind raises, as one small repeating picture that the sea's surface reads at three
// sizes, each running with the wind at the pace of real waves of its size (water.frag.glsl).
//
// It is a real sea's: hundreds of trains of waves of every length from a sixth of the picture to a
// seventieth, each as steep as the next, most of them running with the wind and the rest to either
// side of it, so that short crests cross and none runs far. (The ripples were once the detail
// texture's, 46 trains of which the longest were much the steepest: soft blobs, and far off a smooth
// pane.) And the water of a crest is drawn together and that of a trough apart, as each drop goes
// round: the crests are narrow and the troughs broad.
//
//   red, green   the slope: along the way the waves run (across the picture) and to its left, 0.5 where level
//   blue         soft blotches: the detail texture's own (gusts, lumps of foam)
//   alpha        the height, 0.5 at the level of the sea

const {
  size: SIZE,
  crestsAcross: [FEWEST_CRESTS, MOST_CRESTS],
  runWithWind: RUN_WITH_WIND,
  drawnTogether: DRAWN_TOGETHER,
  slopesHeld: SLOPES_HELD,
  mostAnisotropy: MOST_ANISOTROPY,
} = seaConfig.ripplesPicture;
const DOTS = SIZE * SIZE;
// The longest waves come in by degrees over this share of their number, or one length would show.
const LONGEST_COME_IN = 0.35;
// How often a dot is asked anew which drop has come to it.
const DROPS_ASKED = 4;

interface Field {
  real: Float32Array;
  imaginary: Float32Array;
}

const emptyField = (): Field => ({
  real: new Float32Array(DOTS),
  imaginary: new Float32Array(DOTS),
});

/** One row or column of a field turned from waves into heights, in its place (the fast Fourier sum). */
function sumWavesAlong({ real, imaginary }: Field, start: number, stride: number): void {
  for (let i = 1, j = 0; i < SIZE; i++) {
    let bit = SIZE >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      const a = start + i * stride;
      const b = start + j * stride;
      [real[a], real[b]] = [real[b], real[a]];
      [imaginary[a], imaginary[b]] = [imaginary[b], imaginary[a]];
    }
  }
  for (let length = 2; length <= SIZE; length <<= 1) {
    const half = length >> 1;
    for (let k = 0; k < half; k++) {
      const cosine = Math.cos((FULL_TURN * k) / length);
      const sine = Math.sin((FULL_TURN * k) / length);
      for (let i = k; i < SIZE; i += length) {
        const a = start + i * stride;
        const b = a + half * stride;
        const re = real[b] * cosine - imaginary[b] * sine;
        const im = real[b] * sine + imaginary[b] * cosine;
        real[b] = real[a] - re;
        imaginary[b] = imaginary[a] - im;
        real[a] += re;
        imaginary[a] += im;
      }
    }
  }
}

function sumWaves(field: Field): void {
  for (let row = 0; row < SIZE; row++) sumWavesAlong(field, row * SIZE, 1);
  for (let column = 0; column < SIZE; column++) sumWavesAlong(field, column, SIZE);
}

/** Two numbers spread as chance spreads them, about nought. */
function twoByChance(random: Random): [number, number] {
  const far = Math.sqrt(-2 * Math.log(1 - random()));
  const way = random() * FULL_TURN;
  return [far * Math.cos(way), far * Math.sin(way)];
}

interface Sea {
  height: Float32Array;
  /** How far the drop that rests at a dot is carried, along the way the waves run and to its left. */
  carriedAlong: Float32Array;
  carriedAside: Float32Array;
}

/** The sea as its drops have it, every train of waves at its own chance height and place. */
function raiseWaves(random: Random): Sea {
  // (Two fields that are real are summed as one: the height with the drops' way along as its other half.)
  const heightAndAlong = emptyField();
  const aside = emptyField();
  for (let down = -MOST_CRESTS; down <= MOST_CRESTS; down++) {
    for (let across = -MOST_CRESTS; across <= MOST_CRESTS; across++) {
      const crests = Math.hypot(across, down);
      if (crests < FEWEST_CRESTS || crests > MOST_CRESTS) continue;
      const withWind = Math.max(0.5 + (0.5 * across) / crests, 0) ** RUN_WITH_WIND;
      const comesIn = Math.min((crests / FEWEST_CRESTS - 1) / LONGEST_COME_IN, 1);
      // (every length as steep as the next: the height goes by the length, and there are as many more trains
      // of a length as it is shorter)
      const high = (withWind * comesIn) / (crests * crests);
      const [chanceA, chanceB] = twoByChance(random);
      const re = high * chanceA;
      const im = high * chanceB;
      // The train and its mirror image, which together are real.
      for (const side of [1, -1]) {
        const at = wrap(side * down, SIZE) * SIZE + wrap(side * across, SIZE);
        const heightRe = re;
        const heightIm = side * im;
        // (a drop is carried by a quarter wave out of step with the height)
        const alongRe = (-side * across * heightIm) / crests;
        const alongIm = (side * across * heightRe) / crests;
        heightAndAlong.real[at] += heightRe - alongIm;
        heightAndAlong.imaginary[at] += heightIm + alongRe;
        aside.real[at] += (-side * down * heightIm) / crests;
        aside.imaginary[at] += (side * down * heightRe) / crests;
      }
    }
  }
  sumWaves(heightAndAlong);
  sumWaves(aside);
  return {
    height: heightAndAlong.real,
    carriedAlong: heightAndAlong.imaginary,
    carriedAside: aside.real,
  };
}

function readBetween(values: Float32Array, x: number, y: number): number {
  const column = Math.floor(x);
  const row = Math.floor(y);
  const right = x - column;
  const below = y - row;
  const x0 = column & (SIZE - 1);
  const x1 = (column + 1) & (SIZE - 1);
  const y0 = (row & (SIZE - 1)) * SIZE;
  const y1 = ((row + 1) & (SIZE - 1)) * SIZE;
  return (
    (values[y0 + x0] * (1 - right) + values[y0 + x1] * right) * (1 - below) +
    (values[y1 + x0] * (1 - right) + values[y1 + x1] * right) * below
  );
}

const typicalOf = (values: Float32Array) =>
  Math.sqrt(values.reduce((sum, value) => sum + value * value, 0) / DOTS);

/** The height at each dot of the picture, of whichever drop its wave has carried there. */
function heightWhereDropsAre({ height, carriedAlong, carriedAside }: Sea): Float32Array {
  // (how far a drop goes, in dots, for one of its height: as far as it rises, which steepens the crests by as
  // much as the waves are steep. DRAWN_TOGETHER is that steepness.)
  let steepest = 0;
  for (let dot = 0; dot < DOTS; dot++) {
    const next = dot - (dot % SIZE) + ((dot + 1) % SIZE);
    const gathers = carriedAlong[next] - carriedAlong[dot];
    steepest += gathers * gathers;
  }
  const dotsAHeight = DRAWN_TOGETHER / Math.sqrt(steepest / DOTS);
  const here = new Float32Array(DOTS);
  for (let row = 0; row < SIZE; row++) {
    for (let column = 0; column < SIZE; column++) {
      let x = column;
      let y = row;
      for (let ask = 0; ask < DROPS_ASKED; ask++) {
        const along = readBetween(carriedAlong, x, y);
        const aside = readBetween(carriedAside, x, y);
        x = column - along * dotsAHeight;
        y = row - aside * dotsAHeight;
      }
      here[row * SIZE + column] = readBetween(height, x, y);
    }
  }
  return here;
}

const toByte = (value: number) => Math.round(255 * Math.max(0, Math.min(1, value)));

/** `blotches` are the detail texture's dots, whose blue is kept; `blotchesSize` how many it has across. */
export function createRipplesPicture(
  random: Random,
  blotches: Uint8Array | Uint8ClampedArray,
  blotchesSize: number,
  maxAnisotropy: number,
): DataTexture {
  const height = heightWhereDropsAre(raiseWaves(random));
  const slopeAlong = new Float32Array(DOTS);
  const slopeAside = new Float32Array(DOTS);
  for (let row = 0; row < SIZE; row++) {
    const above = wrap(row - 1, SIZE) * SIZE;
    const below = wrap(row + 1, SIZE) * SIZE;
    for (let column = 0; column < SIZE; column++) {
      const dot = row * SIZE + column;
      const left = row * SIZE + wrap(column - 1, SIZE);
      const right = row * SIZE + wrap(column + 1, SIZE);
      slopeAlong[dot] = height[right] - height[left];
      slopeAside[dot] = height[below + column] - height[above + column];
    }
  }
  const slopeHeld = SLOPES_HELD * Math.hypot(typicalOf(slopeAlong), typicalOf(slopeAside));
  const heightHeld = 3 * typicalOf(height);
  const share = blotchesSize / SIZE;

  const pixels = new Uint8Array(DOTS * 4);
  for (let row = 0; row < SIZE; row++) {
    for (let column = 0; column < SIZE; column++) {
      const dot = row * SIZE + column;
      const blotch = Math.floor(row * share) * blotchesSize + Math.floor(column * share);
      pixels[dot * 4] = toByte(0.5 + (0.5 * slopeAlong[dot]) / slopeHeld);
      pixels[dot * 4 + 1] = toByte(0.5 + (0.5 * slopeAside[dot]) / slopeHeld);
      pixels[dot * 4 + 2] = blotches[blotch * 4 + 2];
      pixels[dot * 4 + 3] = toByte(0.5 + (0.5 * height[dot]) / heightHeld);
    }
  }

  const texture = new DataTexture(pixels, SIZE, SIZE, RGBAFormat);
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  // (A ripple far off is seen from low down: blurred alike along the view and across it, the sea was a smooth
  // pane from thirty metres out.)
  texture.anisotropy = Math.min(MOST_ANISOTROPY, maxAnisotropy);
  texture.needsUpdate = true;
  return texture;
}
