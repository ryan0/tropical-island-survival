import {
  ClampToEdgeWrapping,
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  RGBAFormat,
} from 'three';
import { clamp, FULL_TURN, lengthOfSides, mix, smoothstep } from '../core/maths';
import { within, type Random } from '../core/random';
import { footprintsConfig as config } from './footprints-config';

// What a bare foot leaves in sand, seen from straight above, as a picture of slopes and depths, so
// that it can be lit from wherever the sun stands. In dry sand it is a hollow with slumped walls and
// a crumbled rim, deep at the heel and the ball, and no toes; in wet sand the sole itself, shallow and
// clean-edged. All are of a right foot; the left's is the same picture turned over.

const { across, along, dry } = config.picture;
const { covers } = config;

/** One part of the sole: an oval, where it lies (x to the outer side, y to the toes) and how it reaches (m). */
interface PartOfSole {
  x: number;
  y: number;
  reachX: number;
  reachY: number;
  presses: 'heel' | 'ball' | 'arch';
}

const SOLE: readonly PartOfSole[] = [
  { x: 0.002, y: -0.092, reachX: 0.029, reachY: 0.036, presses: 'heel' },
  { x: 0.013, y: -0.045, reachX: 0.018, reachY: 0.04, presses: 'arch' },
  { x: 0.02, y: 0.0, reachX: 0.019, reachY: 0.045, presses: 'arch' },
  { x: 0.022, y: 0.046, reachX: 0.024, reachY: 0.032, presses: 'ball' },
  { x: -0.014, y: 0.056, reachX: 0.031, reachY: 0.032, presses: 'ball' },
];
const TOES: readonly PartOfSole[] = [
  { x: -0.028, y: 0.107, reachX: 0.013, reachY: 0.018, presses: 'arch' },
  { x: -0.005, y: 0.113, reachX: 0.0085, reachY: 0.012, presses: 'arch' },
  { x: 0.013, y: 0.107, reachX: 0.008, reachY: 0.011, presses: 'arch' },
  { x: 0.028, y: 0.096, reachX: 0.0075, reachY: 0.01, presses: 'arch' },
  { x: 0.04, y: 0.082, reachX: 0.007, reachY: 0.009, presses: 'arch' },
];
/** Parts of the sole this near one another run together (m). */
const RUNS_TOGETHER = 0.014;

type KindOfSand = typeof config.dry | typeof config.wet;

/** The lesser of two, rounded where they meet. */
function smoothLesser(a: number, b: number, over: number): number {
  const share = clamp(0.5 + (0.5 * (b - a)) / over, 0, 1);
  return mix(b, a, share) - over * share * (1 - share);
}

/** A field of smooth noise about nought, a cell of it `cell` metres. */
function noiseField(random: Random, cell: number): (x: number, y: number) => number {
  const columns = Math.ceil(covers.across / cell) + 2;
  const rows = Math.ceil(covers.along / cell) + 2;
  const values = Float32Array.from({ length: columns * rows }, () => random() * 2 - 1);
  return (x, y) => {
    const column = (x + covers.across / 2) / cell;
    const row = (y + covers.along / 2) / cell;
    const left = Math.floor(column);
    const top = Math.floor(row);
    const shareX = smoothstep(0, 1, column - left);
    const shareY = smoothstep(0, 1, row - top);
    const at = top * columns + left;
    return mix(
      mix(values[at], values[at + 1], shareX),
      mix(values[at + columns], values[at + columns + 1], shareX),
      shareY,
    );
  };
}

/** How high the sand stands at a spot of one print, from the level round it (m). */
function printIn(sand: KindOfSand, random: Random): (x: number, y: number) => number {
  const isWet = sand.clods === 0;
  const broad = noiseField(random, 0.045);
  const fine = noiseField(random, 0.014);
  const grain = noiseField(random, 0.0055);
  const parts = isWet ? [...SOLE, ...TOES] : SOLE;
  // The foot pushes off backwards: the sand it threw lies behind the ball, more on one side.
  const throwsAside = within(random, [-0.6, 0.6]);

  return (x, y) => {
    const crumbles = sand.ragged[0] * broad(x, y) + sand.ragged[1] * fine(x, y);
    // (how far outside the sole this is, below nought within it; and how deep that part of it sinks)
    let outside = 1;
    let deep = 0;
    let weights = 0;
    for (const part of parts) {
      const awayX = (x - part.x) / part.reachX;
      const awayY = (y - part.y) / part.reachY;
      const out = (lengthOfSides(awayX, awayY) - 1) * Math.min(part.reachX, part.reachY);
      outside = smoothLesser(outside, out, RUNS_TOGETHER);
      const weight = Math.exp(-Math.max(out + 0.02, 0) * 90);
      deep += weight * sand[part.presses];
      weights += weight;
    }
    deep /= weights + 1e-9;
    const inside = sand.widerBy + crumbles - outside;

    let height = 0;
    if (inside > 0) {
      height = -smoothLesser(deep * (1 + 0.25 * broad(y, x)), inside * sand.wall, deep * 0.5);
      height = Math.min(height, 0);
    }
    const rim =
      smoothstep(-sand.rimReach, -sand.rimReach * 0.15, inside) *
      (1 - smoothstep(-sand.rimReach * 0.15, sand.rimReach * 0.22, inside));
    const thrown = 0.55 + 0.45 * clamp(-y / 0.1 + (throwsAside * x) / 0.05, -1, 1);
    height += sand.pushedUp * rim * thrown * (1 + 0.6 * broad(x, y) + 0.3 * fine(x, y));
    const disturbed = smoothstep(-sand.rimReach, 0, inside);
    height += sand.grains * disturbed * (grain(x, y) + fine(x, y));
    return height;
  };
}

/** Bits of crusted sand that broke off the edge, laid round the print. */
function strewClods(height: Float32Array, count: number, random: Random): void {
  for (let i = 0; i < count; i++) {
    const turn = random() * FULL_TURN;
    const out = within(random, [0.8, 1.35]);
    const radius = within(random, [0.0025, 0.0075]);
    const middleColumn = (0.5 + (0.068 * out * Math.cos(turn)) / covers.across) * across;
    const middleRow = (0.5 + (0.15 * out * Math.sin(turn)) / covers.along) * along;
    const columns = (radius / covers.across) * across;
    const rows = (radius / covers.along) * along;
    for (let row = Math.ceil(middleRow - rows); row <= middleRow + rows; row++) {
      for (
        let column = Math.ceil(middleColumn - columns);
        column <= middleColumn + columns;
        column++
      ) {
        const from = lengthOfSides((column - middleColumn) / columns, (row - middleRow) / rows);
        if (from < 1) height[row * across + column] += radius * 0.8 * Math.sqrt(1 - from * from);
      }
    }
  }
}

/** Where nothing of the print is left, so that its card's edge cannot show: 1 within, 0 at the edge. */
function clearOfEdge(column: number, row: number): number {
  const fromEdge = Math.min(column / across, 1 - column / across, row / along, 1 - row / along);
  return smoothstep(0.01, 0.1, fromEdge);
}

/**
 * The prints side by side, the one in wet sand last: red and green how the sand rises to the foot's
 * outer side and to its toes (a half is level), blue how high it stands (a half is the level round
 * it, nought the deepest hollow).
 */
export function createFootprintPicture(random: Random): DataTexture {
  const prints = dry + 1;
  const wide = across * prints;
  const pixels = new Uint8Array(wide * along * 4);
  const height = new Float32Array(across * along);
  const dotX = covers.across / across;
  const dotY = covers.along / along;
  const asByte = (share: number) => Math.round(clamp(127.5 + 127.5 * share, 0, 255));
  for (let print = 0; print < prints; print++) {
    const sand = print < dry ? config.dry : config.wet;
    const heightAt = printIn(sand, random);
    for (let row = 0; row < along; row++) {
      for (let column = 0; column < across; column++) {
        const x = (column + 0.5) * dotX - covers.across / 2;
        const y = (row + 0.5) * dotY - covers.along / 2;
        height[row * across + column] = heightAt(x, y) * clearOfEdge(column + 0.5, row + 0.5);
      }
    }
    strewClods(height, sand.clods, random);
    const at = (column: number, row: number) =>
      height[clamp(row, 0, along - 1) * across + clamp(column, 0, across - 1)];
    for (let row = 0; row < along; row++) {
      for (let column = 0; column < across; column++) {
        const dot = (row * wide + print * across + column) * 4;
        const risesX = (at(column + 1, row) - at(column - 1, row)) / (2 * dotX);
        const risesY = (at(column, row + 1) - at(column, row - 1)) / (2 * dotY);
        pixels[dot] = asByte(risesX / config.steepest);
        pixels[dot + 1] = asByte(risesY / config.steepest);
        pixels[dot + 2] = asByte(at(column, row) / config.deepest);
        pixels[dot + 3] = 255;
      }
    }
  }

  const picture = new DataTexture(pixels, wide, along, RGBAFormat);
  picture.wrapS = picture.wrapT = ClampToEdgeWrapping;
  picture.generateMipmaps = true;
  picture.minFilter = LinearMipmapLinearFilter;
  picture.magFilter = LinearFilter;
  picture.needsUpdate = true;
  return picture;
}
