import { Color, MeshLambertMaterial } from 'three';
import type { Rgb } from '../../../core/maths';
import { barkLaidWithoutRepeating, meanBrightness, type BarkLaying } from '../bark-laying';
import { tonedPicture } from '../photographs';
import type { KindDependencies } from '../plant-kind';
import { plantsConfig } from '../plants-config';
import { stirredByTheWind } from '../wind-in-plants';
import { plantPicture } from './plant-picture';

// How large the picture of a tree's bark is, each way (dots).
const BARK_PICTURE = 512;

/** How a tree's bark is cut from its photograph and laid (plants-config.ts, `barks`). */
type Bark = Pick<BarkLaying, 'broad' | 'winds' | 'softened' | 'shownFrom' | 'foot' | 'scars'> & {
  tone: Rgb;
  lightened: number;
  evened: number;
};

/**
 * Brings a picture's darks and lights so far towards its own mean colour: a dark photograph
 * lightened to a pale trunk's tone has its black cracks left black and its lights burnt white,
 * "glitter".
 */
function evenOut(picture: HTMLCanvasElement, evened: number): void {
  const context = picture.getContext('2d');
  if (context === null) throw new Error("the bark's picture cannot be drawn on");
  const dots = context.getImageData(0, 0, picture.width, picture.height).data;
  const mean = [0, 0, 0];
  for (let i = 0; i < dots.length; i += 4) {
    mean[0] += dots[i];
    mean[1] += dots[i + 1];
    mean[2] += dots[i + 2];
  }
  const count = dots.length / 4;
  context.globalAlpha = evened;
  context.fillStyle = `rgb(${mean[0] / count},${mean[1] / count},${mean[2] / count})`;
  context.fillRect(0, 0, picture.width, picture.height);
  context.globalAlpha = 1;
}

/** A tree's bark, cut from a photograph, laid along and round its wood without its repeating showing. */
export function treeBark(
  photograph: HTMLImageElement,
  { tone, lightened, evened, ...laying }: Bark,
  { uniforms, maxAnisotropy }: KindDependencies,
): MeshLambertMaterial {
  const toned = tonedPicture(photograph, BARK_PICTURE, BARK_PICTURE, tone);
  if (evened > 0) evenOut(toned, evened);
  const bark = barkLaidWithoutRepeating(
    new MeshLambertMaterial({
      map: plantPicture(toned, maxAnisotropy, 'both ways'),
      color: new Color().setScalar(lightened),
      vertexColors: true,
    }),
    {
      ...laying,
      mean: meanBrightness(toned),
      offTheGround: plantsConfig.lightOffTheGroundOnBark,
    },
  );
  return stirredByTheWind(bark, uniforms, 'wood');
}
