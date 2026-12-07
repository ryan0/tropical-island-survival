import { CanvasTexture } from 'three';
import { createCanvas } from '../../core/canvas';
import type { Random } from '../../core/random';
import { keepCoverageFarOff } from './cut-out-mipmaps';

// The palms' two pictures, painted on canvases from the palms' stream of random numbers.

/** A frond is drawn where its picture is more opaque than this (its materials' alphaTest). */
export const FROND_CUTOFF = 0.4;

const FROND_WIDTH = 512;
const FROND_HEIGHT = 128;
const MIDRIB = FROND_HEIGHT / 2;
const LEAFLETS_EACH_SIDE = 78;
function rgb(red: number, green: number, blue: number): string {
  return `rgb(${Math.floor(red)},${Math.floor(green)},${Math.floor(blue)})`;
}

/** One leaflet, a thin blade from the midrib at `x`, leaning towards the frond's tip. */
function paintLeaflet(
  context: CanvasRenderingContext2D,
  random: Random,
  x: number,
  side: number,
  length: number,
): void {
  const green = 70 + Math.floor(random() * 45);
  const lean = 14 + random() * 8;
  const wobble = (random() - 0.5) * 5;
  const pointY = MIDRIB + side * length;
  // Paler at the midrib, darker towards its point. (A grey-green, as fronds measure in photographs: they are
  // glossy, and half of what they show is the sky. With red at six tenths of the green and blue at a third
  // they were a lime.)
  const shade = context.createLinearGradient(x, MIDRIB, x + lean, pointY);
  shade.addColorStop(0, rgb(green * 0.96, green * 1.17, green * 0.92));
  shade.addColorStop(1, rgb(green * 0.64, green * 0.85, green * 0.67));
  context.fillStyle = shade;
  context.beginPath();
  context.moveTo(x - 3.1, MIDRIB);
  context.lineTo(x + 3.1, MIDRIB);
  context.lineTo(x + lean + wobble, pointY);
  context.closePath();
  context.fill();
}

/**
 * The picture of one frond: a feather-shaped leaf, a midrib along the middle with separate
 * leaflets either side, its base on the left.
 */
export function paintFrondPicture(random: Random, maxAnisotropy: number): CanvasTexture {
  const { canvas, context } = createCanvas(FROND_WIDTH, FROND_HEIGHT, 'a palm frond');
  for (let i = 0; i < LEAFLETS_EACH_SIDE; i++) {
    const along = i / LEAFLETS_EACH_SIDE;
    const x = 10 + along * 488;
    // Leaflets are longest in the middle of the frond, and the last seventh tapers to its tip.
    const taper = along > 0.86 ? ((1 - along) / 0.14) * 0.8 + 0.2 : 1;
    const length =
      (0.3 + 0.7 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.12 + 0.95 * along)), 0.55)) *
      58 *
      taper;
    for (const side of [-1, 1]) paintLeaflet(context, random, x, side, length);
  }
  context.strokeStyle = '#6a7a3a';
  context.lineWidth = 3;
  context.beginPath();
  context.moveTo(0, MIDRIB);
  context.lineTo(500, MIDRIB);
  context.stroke();

  const picture = new CanvasTexture(canvas);
  picture.anisotropy = Math.min(4, maxAnisotropy);
  keepCoverageFarOff(picture, FROND_CUTOFF);
  return picture;
}

/**
 * The numbers the bark's picture drew from the palms' stream when it was painted (a shade for
 * each of its columns and five for each of its streaks). The bark is a photograph now
 * (photographs.ts), and the numbers are drawn and dropped, so that the palms stand where they did.
 */
export const DRAWN_BY_THE_PAINTED_BARK = 256 + 60 * 5;
