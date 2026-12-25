import { DataTexture, LinearFilter, RGBAFormat } from 'three';
import { clamp, lengthOfSides, smoothstep } from '../../core/maths';
import type { GrassBeds } from '../sea-plants/grass-beds';
import type { CoverPattern } from './coral-cover';
import { bottomOfHead, HEAD_ROCK_HEIGHT, headProfile, type CoralHead } from './coral-heads';
import { CORAL_KINDS, coralKinds, type CoralKind } from './coral-kinds';
import type { PlacedCoral } from './coral-placer';
import { reefConfig } from './reef-config';
import type { ReefLayout } from './reef-layout';

// A map of the reef, over a square about the atoll's centre, for the shaders. How high the coral heads stand: over
// a head the water is shallow, so it must be drawn as clear as shallow water, not as the deep water round
// it; and the sand round a head's foot is painted with reef rock and rubble. And where coral covers the rock, and
// how pale: the ground is painted by that (terrain-colour.glsl), so that the reef is as mottled where no coral is
// drawn, far off, as where they all are, and what lives between the corals is as thick as they are.

const { mapSize, mapSpan } = reefConfig;
const DOTS_A_METRE = mapSize / mapSpan;

/**
 * The map is read with its edges clamped, so whatever is in its outermost dots would be repeated
 * out to the horizon. They stay empty.
 */
const EMPTY_EDGE = 2;
/** Red is the height of a head's top, from this far down (0) to the surface (1). */
const RED_FROM_DEPTH = 8;
/** The rock reaches this many radii out from a head's middle. */
const ROCK_REACH = 1.08;
/** Green is 1 under a head and at its foot, falling to 0 between these many radii out. */
const GREEN_FADE = { from: 1.3, to: 3.3 };
/** Dots are drawn for a head this many radii out, beyond the reach of either colour. */
const DRAWN_WITHIN = 3.4;

/** Red: how high the top of the rock, and the corals on it, stand over the dot. */
function topOverDot(head: CoralHead, radiiOut: number): number {
  if (radiiOut >= ROCK_REACH) return 0;
  const rock = HEAD_ROCK_HEIGHT * head.height * headProfile(radiiOut / ROCK_REACH);
  const top = bottomOfHead(head) + rock + 0.15;
  return Math.round(255 * clamp((top + RED_FROM_DEPTH) / RED_FROM_DEPTH, 0, 1));
}

/** Green: how near the head is. */
function nearness(radiiOut: number): number {
  return Math.round(255 * (1 - smoothstep(GREEN_FADE.from, GREEN_FADE.to, radiiOut)));
}

/** Where a distance from the atoll's centre falls on the map, in dots from its edge. */
function dotsAcross(fromCentre: number): number {
  return (fromCentre / mapSpan) * mapSize + mapSize / 2;
}

/** And back again: how far from the atoll's centre the middle of a column or a row of dots lies. */
function metresAcross(dots: number): number {
  return (dots + 0.5 - mapSize / 2) / DOTS_A_METRE;
}

/** Writes a head over what is there, keeping the higher top and the nearer head of the two. */
function drawHead(pixels: Uint8Array, head: CoralHead): void {
  const middleColumn = dotsAcross(head.x);
  const middleRow = dotsAcross(head.z);
  const reach = ((head.radius * DRAWN_WITHIN) / mapSpan) * mapSize;
  const last = mapSize - 1 - EMPTY_EDGE;
  const firstRow = Math.max(EMPTY_EDGE, Math.floor(middleRow - reach));
  const lastRow = Math.min(last, Math.ceil(middleRow + reach));
  const firstColumn = Math.max(EMPTY_EDGE, Math.floor(middleColumn - reach));
  const lastColumn = Math.min(last, Math.ceil(middleColumn + reach));

  for (let row = firstRow; row <= lastRow; row++) {
    for (let column = firstColumn; column <= lastColumn; column++) {
      const across = ((column + 0.5 - middleColumn) / mapSize) * mapSpan;
      const down = ((row + 0.5 - middleRow) / mapSize) * mapSpan;
      const radiiOut = lengthOfSides(across, down) / head.radius;
      const red = (row * mapSize + column) * 4;
      pixels[red] = Math.max(pixels[red], topOverDot(head, radiiOut));
      pixels[red + 1] = Math.max(pixels[red + 1], nearness(radiiOut));
    }
  }
}

/** As much of the living cover's paint as there is between corals, where they grow thickest. */
const BETWEEN_CORALS = 0.62;
/** A tint this light is the darkest cover there is, and this light the palest. */
const TONES = { darkest: 0.41, palest: 0.6 };

/** How much of each dot the corals cover, and how pale they are there. */
interface Covered {
  share: Float32Array;
  /** The tones of all that covers a dot, each by the share it covers; and those shares together. */
  tones: Float32Array;
  weights: Float32Array;
}

function addCover(covered: Covered, dot: number, share: number, tone: number): void {
  covered.share[dot] = 1 - (1 - covered.share[dot]) * (1 - share);
  covered.tones[dot] += tone * share;
  covered.weights[dot] += share;
}

/** What grows between the corals, by the pattern that says how thickly they stand. */
function paintBetweenCorals(
  covered: Covered,
  { squares, side, thickness, tone }: CoverPattern,
): void {
  for (const { x, z, isLagoon } of squares) {
    const firstColumn = Math.round(dotsAcross(x));
    const firstRow = Math.round(dotsAcross(z));
    const lastColumn = Math.round(dotsAcross(x + side));
    const lastRow = Math.round(dotsAcross(z + side));
    for (let row = firstRow; row < lastRow; row++) {
      for (let column = firstColumn; column < lastColumn; column++) {
        const atX = metresAcross(column);
        const atZ = metresAcross(row);
        const thick = thickness(atX, atZ, isLagoon);
        if (thick > 0)
          addCover(covered, row * mapSize + column, thick * BETWEEN_CORALS, tone(atX, atZ));
      }
    }
  }
}

/** Alpha where there is neither coral nor turtle grass. */
const NEITHER = 128;

/** Alpha, where no coral covers the ground: how thickly turtle grass grows. */
function paintBeds(pixels: Uint8Array, { squares, side, thickness }: GrassBeds): void {
  for (const { x, z } of squares) {
    for (let row = Math.round(dotsAcross(z)); row < Math.round(dotsAcross(z + side)); row++) {
      for (let column = Math.round(dotsAcross(x)); column < dotsAcross(x + side); column++) {
        const blue = (row * mapSize + column) * 4 + 2;
        if (pixels[blue] > 0) continue;
        const atX = metresAcross(column);
        const atZ = metresAcross(row);
        pixels[blue + 1] = Math.round(NEITHER * (1 - thickness(atX, atZ)));
      }
    }
  }
}

function paintCoral(covered: Covered, { x, z, size }: PlacedCoral, tone: number): void {
  const radius = size * 0.5 * DOTS_A_METRE;
  // (one narrower than a dot covers only its share of it)
  const most = Math.min(1, 4 * radius * radius);
  const [middleColumn, middleRow] = [dotsAcross(x), dotsAcross(z)];
  const reach = Math.ceil(radius + 1);
  for (let row = Math.floor(middleRow) - reach; row <= middleRow + reach; row++) {
    for (let column = Math.floor(middleColumn) - reach; column <= middleColumn + reach; column++) {
      const away = lengthOfSides(column + 0.5 - middleColumn, row + 0.5 - middleRow);
      const share = most * clamp(radius + 0.5 - away, 0, 1);
      if (share > 0) addCover(covered, row * mapSize + column, share, tone);
    }
  }
}

/** How pale a coral is, from 0 to 1, by the tint it has. */
function toneOf(kind: CoralKind, coral: PlacedCoral): number {
  const { tints } = coralKinds[kind];
  const [red, green, blue] = tints[(coral.tint ?? 0) % tints.length];
  return clamp(((red + green + blue) / 3 - TONES.darkest) / (TONES.palest - TONES.darkest), 0, 1);
}

/**
 * A map of the reef, `mapSpan` metres square about the atoll's centre: red is the height of a coral
 * head's top, green how near a head is, blue how much of the ground living coral covers, and alpha
 * from its middle up how pale that is, and from its middle down how thickly turtle grass grows.
 * (Its middle is neither, so that between two dots the one never passes for the other.)
 */
export function createReefMap({ heads, corals, cover }: ReefLayout, beds: GrassBeds): DataTexture {
  const pixels = new Uint8Array(mapSize * mapSize * 4);
  for (const head of heads) drawHead(pixels, head);
  const dots = mapSize * mapSize;
  const covered: Covered = {
    share: new Float32Array(dots),
    tones: new Float32Array(dots),
    weights: new Float32Array(dots),
  };
  paintBetweenCorals(covered, cover);
  for (const kind of CORAL_KINDS) {
    if (kind === 'head' || kind === 'rubble') continue;
    for (const coral of corals[kind].flat()) paintCoral(covered, coral, toneOf(kind, coral));
  }
  for (let dot = 0; dot < dots; dot++) {
    pixels[dot * 4 + 2] = Math.round(255 * covered.share[dot]);
    const weight = covered.weights[dot];
    pixels[dot * 4 + 3] =
      weight > 0 ? Math.round(NEITHER + ((255 - NEITHER) * covered.tones[dot]) / weight) : NEITHER;
  }
  paintBeds(pixels, beds);
  const map = new DataTexture(pixels, mapSize, mapSize, RGBAFormat);
  map.magFilter = LinearFilter;
  map.minFilter = LinearFilter;
  map.needsUpdate = true;
  return map;
}
