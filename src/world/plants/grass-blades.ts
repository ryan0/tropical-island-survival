import { createCanvas } from '../../core/canvas';
import type { Rgb } from '../../core/maths';

/**
 * A tussock's blades wear the pictures of real ones: eight blades of grass scanned flat (Poly
 * Haven's Grass Medium 02, public domain: CREDITS.md), each straightened into a strip of one
 * sheet with its tip at the top (tools/plant-pictures, `grass-blades`). The sheet says what a
 * blade is made of and not what colour it is: how far each dot is living or dead, and how light
 * it is beside its kind. The scan is of a meadow grass; what is wanted of it is its blades'
 * veins and midribs, their spots, and tips that have dried and curled.
 *
 * (A blade of one flat colour from foot to tip, a spike widest at its foot: "a neat starburst of
 * straight clean spikes", both judges of the grass, 8 December 2026.)
 */
export const BLADE_STRIPS = {
  /** Strips across the sheet. */
  across: 8,
  /** A short clean blade, one with a dried and curled tip, a broad one, a long narrow one, another with a dried tip. */
  living: [0, 1, 2, 3, 4],
  /** A twisted dead blade and a thin dead shred. */
  dead: [5, 6],
  /** A split, bleached sheath: a dead stem's. */
  sheath: 7,
} as const;

/** A blade wears this share of its strip's width, about the strip's middle: beside it is another blade's. */
export const STRIP_SHARE_WORN = 0.7;

/**
 * The picture is this many times darker than the blades are, so that a straw lighter than the
 * tuft's own colour can be written in it: a blade's corners are that many times lighter.
 */
export const BLADES_PICTURE_DARKER_BY = 2;

/**
 * The sheet of blades in one grass's colours: a living dot its green, a dead one its straw, each
 * as light or dark beside it as the scan's dot was beside its kind. `green` and `straw` are
 * multiples of the tuft's own colour, as its cards' picture is.
 */
export function bladesInItsColours(
  sheet: HTMLImageElement,
  green: Rgb,
  straw: Rgb,
): HTMLCanvasElement {
  const { canvas, context } = createCanvas(
    sheet.naturalWidth,
    sheet.naturalHeight,
    "a grass's blades",
  );
  context.drawImage(sheet, 0, 0);
  const dots = context.getImageData(0, 0, canvas.width, canvas.height);
  const { data } = dots;
  for (let at = 0; at < data.length; at += 4) {
    // (red is how light the dot is beside its kind, 128 where it is as light; green how far it lives)
    const light = data[at] / 128;
    const living = data[at + 1] / 255;
    for (let channel = 0; channel < 3; channel++) {
      const itsKinds = straw[channel] + (green[channel] - straw[channel]) * living;
      data[at + channel] = (255 * itsKinds * light) / BLADES_PICTURE_DARKER_BY;
    }
  }
  context.putImageData(dots, 0, 0);
  return canvas;
}
