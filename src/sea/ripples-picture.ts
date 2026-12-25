import {
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  RGBAFormat,
  RepeatWrapping,
} from 'three';
import { FULL_TURN, lengthOfSides, wrap } from '../core/maths';
import type { Random } from '../core/random';
import { seaConfig } from './sea-config';

// The ripples the wind raises, as one small repeating picture that the sea's surface reads at four
// sizes (water.frag.glsl).
//
// It is a real sea's: hundreds of trains of waves of every length from a fifth of the picture to a
// seventieth, each as steep as the next, more of them running with the wind than against it, so that
// short crests cross and none runs far. (The ripples were once the detail texture's, 46 trains of which
// the longest were much the steepest: soft blobs, and far off a smooth pane.)
//
// It holds the sea twice: as it is, and as it is when every train has run on by a quarter of its own
// length. Any moment is so much of the one and so much of the other, so each train runs its own way and
// the pattern itself is always changing. (Held once, it could only be slid along whole, and a sea whose
// every ripple goes one way at one pace, and never changes, is a river.)
//
//   red, green    the slope as it is: along the way the wind drives the waves (across the picture) and
//                 to its left, 0.5 where level
//   blue, alpha   the same a quarter of a wave later

const {
  size: SIZE,
  crestsAcross: [FEWEST_CRESTS, MOST_CRESTS],
  runWithWind: RUN_WITH_WIND,
  shorterAreLower: SHORTER_ARE_LOWER,
  slopesHeld: SLOPES_HELD,
  mostAnisotropy: MOST_ANISOTROPY,
} = seaConfig.ripplesPicture;
const DOTS = SIZE * SIZE;
// The longest waves come in by degrees over this share of their number, or one length would show.
const LONGEST_COME_IN = 0.35;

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
  /** The slope at each dot: along the way the wind blows (real) and to its left (imaginary). */
  slopes: Field;
  /** The same when each train has run on by a quarter of its length. */
  slopesLater: Field;
}

/** The sea's slopes, every train of waves at its own chance height and place. */
function raiseWaves(random: Random): Sea {
  const slopes = emptyField();
  const slopesLater = emptyField();
  for (let down = -MOST_CRESTS; down <= MOST_CRESTS; down++) {
    for (let across = -MOST_CRESTS; across <= MOST_CRESTS; across++) {
      const crests = lengthOfSides(across, down);
      if (crests < FEWEST_CRESTS || crests > MOST_CRESTS) continue;
      const withWind = Math.max(0.5 + (0.5 * across) / crests, 0) ** RUN_WITH_WIND;
      const comesIn = Math.min((crests / FEWEST_CRESTS - 1) / LONGEST_COME_IN, 1);
      // (by the square every length would be as steep as the next, for there are as many more trains of a length
      // as it is shorter)
      const high = (withWind * comesIn) / crests ** SHORTER_ARE_LOWER;
      const [chanceA, chanceB] = twoByChance(random);
      // The train and its mirror image, which together are real.
      for (const side of [1, -1]) {
        const at = wrap(side * down, SIZE) * SIZE + wrap(side * across, SIZE);
        const re = high * chanceA;
        const im = side * high * chanceB;
        addSlopes(slopes, at, re, im, side * across, side * down);
        addSlopes(slopesLater, at, side * im, -side * re, side * across, side * down);
      }
    }
  }
  sumWaves(slopes);
  sumWaves(slopesLater);
  return { slopes, slopesLater };
}

/**
 * Adds the slopes of one wave, of height (re, im), to a field. (The slope along and the slope aside are
 * both real, so one sum gives both: the one as its real half and the other as its imaginary half.)
 */
function addSlopes(
  field: Field,
  at: number,
  re: number,
  im: number,
  across: number,
  down: number,
): void {
  field.real[at] += -across * im - down * re;
  field.imaginary[at] += across * re - down * im;
}

const typicalOf = (values: Float32Array) =>
  Math.sqrt(values.reduce((sum, value) => sum + value * value, 0) / DOTS);

const toByte = (value: number) => Math.round(255 * Math.max(0, Math.min(1, value)));

export function createRipplesPicture(random: Random, maxAnisotropy: number): DataTexture {
  const { slopes, slopesLater } = raiseWaves(random);
  const slopeHeld =
    SLOPES_HELD * lengthOfSides(typicalOf(slopes.real), typicalOf(slopes.imaginary));
  const pixels = new Uint8Array(DOTS * 4);
  for (let dot = 0; dot < DOTS; dot++) {
    pixels[dot * 4] = toByte(0.5 + (0.5 * slopes.real[dot]) / slopeHeld);
    pixels[dot * 4 + 1] = toByte(0.5 + (0.5 * slopes.imaginary[dot]) / slopeHeld);
    pixels[dot * 4 + 2] = toByte(0.5 + (0.5 * slopesLater.real[dot]) / slopeHeld);
    pixels[dot * 4 + 3] = toByte(0.5 + (0.5 * slopesLater.imaginary[dot]) / slopeHeld);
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
