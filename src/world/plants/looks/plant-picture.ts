import { CanvasTexture, RepeatWrapping } from 'three';
import type { Rgb } from '../../../core/maths';
import { keepCoverageFarOff } from '../cut-out-mipmaps';
import { tonedPicture } from '../photographs';

// The pictures the plants are drawn with, as the graphics card has them.

/** A leaf is drawn where its picture is more opaque than this. */
export const LEAF_CUTOFF = 0.5;
/** How sharp a picture stays that is seen at a slant (anisotropic filtering), at most: more shows on no leaf. */
const SHARP_AT_A_SLANT = 4;

export function plantPicture(
  canvas: HTMLCanvasElement,
  maxAnisotropy: number,
  /** Whether it is laid again and again: along the picture's own length, or up it as well. */
  repeats: 'not' | 'along' | 'both ways' = 'not',
): CanvasTexture {
  const picture = new CanvasTexture(canvas);
  if (repeats !== 'not') picture.wrapS = RepeatWrapping;
  if (repeats === 'both ways') picture.wrapT = RepeatWrapping;
  picture.anisotropy = Math.min(SHARP_AT_A_SLANT, maxAnisotropy);
  return picture;
}

/** One that leaves are cut out of: as much of it stands far off as near to. */
export function cutOutPicture(canvas: HTMLCanvasElement, maxAnisotropy: number): CanvasTexture {
  const picture = plantPicture(canvas, maxAnisotropy);
  keepCoverageFarOff(picture, LEAF_CUTOFF, true);
  return picture;
}

/** A photograph toned (photographs.ts), as large as it is. */
export const tonedWhole = (
  photograph: HTMLImageElement,
  tone: Rgb,
  blueOfGreen?: number,
): HTMLCanvasElement =>
  tonedPicture(photograph, photograph.naturalWidth, photograph.naturalHeight, tone, blueOfGreen);
