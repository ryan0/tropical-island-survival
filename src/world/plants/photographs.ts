import { createCanvas } from '../../core/canvas';
import type { Rgb } from '../../core/maths';
import { readPicture } from '../../core/read-picture';
import coconutHusk from './pictures/coconut-husk.webp';
import arrowrootLeaf from './pictures/arrowroot-leaf.webp';
import bayCedar from './pictures/bay-cedar.webp';
import beachCreeper from './pictures/beach-creeper.webp';
import beachPea from './pictures/beach-pea.webp';
import beachSunflower from './pictures/beach-sunflower.webp';
import coconutBark from './pictures/coconut-bark.webp';
import coconutRoots from './pictures/coconut-roots.webp';
import cordiaBark from './pictures/cordia-bark.webp';
import cordiaLeaf from './pictures/cordia-leaf.webp';
import coralRock from './pictures/coral-rock.webp';
import crinum from './pictures/crinum.webp';
import driftwood from './pictures/driftwood.webp';
import driftwoodLimb from './pictures/driftwood-limb.webp';
import driftwoodLog from './pictures/driftwood-log.webp';
import driftwoodSticks from './pictures/driftwood-sticks.webp';
import grassBlades from './pictures/grass-blades.webp';
import heliotropeBark from './pictures/heliotrope-bark.webp';
import heliotropeLeaf from './pictures/heliotrope-leaf.webp';
import naupakaLeaf from './pictures/naupaka-leaf.webp';
import noni from './pictures/noni.webp';
import pandanusBark from './pictures/pandanus-bark.webp';
import pandanusLeaf from './pictures/pandanus-leaf.webp';
import pisoniaBark from './pictures/pisonia-bark.webp';
import pisoniaLeaf from './pictures/pisonia-leaf.webp';
import seaPurslane from './pictures/sea-purslane.webp';

// Some plants' leaves are cut from photographs of the real plants, whose authors CREDITS.md names
// (tools/plant-pictures/ does the cutting, and says what is cut from which). A browser reads a
// picture's file in its own time, so they are all read before anything is built: the plants are
// then made at once, as they are from pictures the program paints.

export interface PlantPhotographs {
  /** The three divisions of an arrowroot's leaf from above, each from its foot to its tip along the picture (arrowroot.ts reads it). */
  arrowrootLeaf: HTMLImageElement;
  /** Three tufts of a bay cedar's small narrow leaves, side by side (bay-cedar-picture.ts builds its shoots of them). */
  bayCedar: HTMLImageElement;
  /** Two stretches of a sea purslane's mat from above, and under them two of its sprigs from beside them (sea-purslane.ts reads it). */
  seaPurslane: HTMLImageElement;
  /** A noni's leaf, its stalk uppermost, and its ripe fruit (noni.ts reads it). */
  noni: HTMLImageElement;
  /** One leaf of naupaka, its upper side, stalk to tip along the picture (naupaka-leaves.ts reads it). */
  naupakaLeaf: HTMLImageElement;
  /** The face of one leaf of tree heliotrope, its midrib along the picture (heliotrope-leaves.ts reads it). */
  heliotropeLeaf: HTMLImageElement;
  /** A third of a metre of a tree heliotrope's trunk, upright, lapped into itself both ways. */
  heliotropeBark: HTMLImageElement;
  /** Half a pandanus's leaf from beside its midrib to its edge, lapped along; the same greyed under it; clear rows under those (pandanus-leaf-picture.ts reads it). */
  pandanusLeaf: HTMLImageElement;
  /** A pandanus's ringed stem, upright, lapped into itself both ways. */
  pandanusBark: HTMLImageElement;
  /** One leaf of Cordia, its upper side, the notch at its base to its tip along the picture (cordia-leaves.ts reads it). */
  cordiaLeaf: HTMLImageElement;
  /** A fifth of a metre of a Cordia's trunk, upright, lapped into itself both ways. */
  cordiaBark: HTMLImageElement;
  /** One leaf of Pisonia, its upper side, stalk to tip along the picture (pisonia-leaves.ts reads it). */
  pisoniaLeaf: HTMLImageElement;
  /** Two fifths of a metre of a Pisonia's pale trunk, upright, lapped into itself both ways. */
  pisoniaBark: HTMLImageElement;
  /** Two leaves of beach morning glory from above, and one of its flowers face on. */
  beachCreeper: HTMLImageElement;
  /** Three leaflets of the beach pea from above, and one of its yellow flowers. */
  beachPea: HTMLImageElement;
  /** Three clumps of the beach sunflower's leaves, and one of its flower heads face on. */
  beachSunflower: HTMLImageElement;
  /** A long run of a coconut palm's trunk: the trunk's length runs across it, twelve leaf-scar rings. */
  coconutBark: HTMLImageElement;
  /** The band of root stubs at a palm's foot (root-stubs.ts). */
  coconutRoots: HTMLImageElement;
  /** A stretch of a weathered coconut's husk, its fibres upright; it runs on into itself across its width (things-on-the-ground.ts lays it round a nut). */
  coconutHusk: HTMLImageElement;
  /** A stretch of a spider lily's leaf, its veins running across the upper half; a head of its flowers from above in the lower, which is not read (spider-lily-picture.ts). */
  crinum: HTMLImageElement;
  /** A stretch of a branch the sea and the sun have bleached, its grain and cracks upright; it runs on into itself both ways (things-on-the-ground.ts lays it round a limb and along it). */
  driftwood: HTMLImageElement;
  /** The picture of the scanned limb of driftwood, bleached: each part of the limb has its own patch of it (scans.ts has the limb). */
  driftwoodLimb: HTMLImageElement;
  /** The same of the scanned log. */
  driftwoodLog: HTMLImageElement;
  /** And of the three scanned sticks, which share one. */
  driftwoodSticks: HTMLImageElement;
  /** Eight scanned blades of grass, each straightened into a strip: what each dot is made of, not its colour (grass-blades.ts reads it). */
  grassBlades: HTMLImageElement;
  /** No plant's: a metre of old coral rock, how light it is and beside that how high (rocks/coral-rock-picture.ts reads it). */
  coralRock: HTMLImageElement;
}

export async function readPlantPhotographs(): Promise<PlantPhotographs> {
  const files: Record<keyof PlantPhotographs, string> = {
    arrowrootLeaf,
    bayCedar,
    seaPurslane,
    noni,
    naupakaLeaf,
    heliotropeLeaf,
    heliotropeBark,
    pisoniaLeaf,
    pisoniaBark,
    cordiaLeaf,
    cordiaBark,
    pandanusLeaf,
    pandanusBark,
    beachCreeper,
    beachSunflower,
    coconutBark,
    coconutRoots,
    crinum,
    coconutHusk,
    beachPea,
    driftwood,
    driftwoodLimb,
    driftwoodLog,
    driftwoodSticks,
    grassBlades,
    coralRock,
  };
  const names = Object.keys(files) as (keyof PlantPhotographs)[];
  const pictures = await Promise.all(names.map((name) => readPicture(files[name])));
  return Object.fromEntries(names.map((name, at) => [name, pictures[at]])) as Record<
    keyof PlantPhotographs,
    HTMLImageElement
  >;
}

/** A vein is finer than this many dots of its leaf's picture (`withItsVeinsDeepened`). */
const VEINS_FINER_THAN = 16;

/**
 * A photograph at a size, its colours multiplied by `tone`: a photograph is as bright as its
 * camera made it, and a thing's own colour, which the island's sun then lights, is darker.
 * `blueOfGreen` is for a leaf photographed with the sun behind it, which has no blue to multiply:
 * each dot is given at least that share of its green as blue.
 */
export function tonedPicture(
  photograph: CanvasImageSource,
  width: number,
  height: number,
  [red, green, blue]: Rgb,
  blueOfGreen = 0,
): HTMLCanvasElement {
  const { canvas, context } = createCanvas(width, height, 'a photograph, toned');
  context.drawImage(photograph, 0, 0, width, height);
  // (dot by dot: a canvas that multiplies one picture by another lets the second show through
  // wherever the first is part clear, and the rim of every leaf cut out was then half the
  // tone's own near white: a pale line round each leaf of the island, near and far)
  const dots = context.getImageData(0, 0, width, height);
  const { data } = dots;
  for (let at = 0; at < data.length; at += 4) {
    data[at] *= red;
    data[at + 1] *= green;
    data[at + 2] = Math.max(data[at + 2] * blue, data[at + 1] * blueOfGreen);
  }
  context.putImageData(dots, 0, 0);
  return canvas;
}

/**
 * A picture with every dot brought so far towards the mean of them all, 0 (not at all) to 1: its
 * lights and darks softened, its colour as it was. `rows` keeps that to a band of it, as shares
 * of its height from the top (the mean is the band's own); what is clear in it is left alone.
 */
export function softenedPicture(
  picture: HTMLCanvasElement,
  towardsItsMean: number,
  rows: readonly [from: number, to: number] = [0, 1],
): HTMLCanvasElement {
  const { width, height } = picture;
  const { canvas, context } = createCanvas(width, height, 'a picture, softened');
  context.drawImage(picture, 0, 0);
  const top = Math.round(rows[0] * height);
  const band = Math.max(1, Math.round(rows[1] * height) - top);
  const dots = context.getImageData(0, top, width, band);
  const sum = [0, 0, 0];
  let count = 0;
  for (let at = 0; at < dots.data.length; at += 4) {
    if (dots.data[at + 3] < 128) continue;
    sum[0] += dots.data[at];
    sum[1] += dots.data[at + 1];
    sum[2] += dots.data[at + 2];
    count++;
  }
  for (let at = 0; at < dots.data.length; at += 4) {
    for (let channel = 0; channel < 3; channel++) {
      const mean = sum[channel] / Math.max(1, count);
      dots.data[at + channel] += (mean - dots.data[at + channel]) * towardsItsMean;
    }
  }
  context.putImageData(dots, 0, top);
  return canvas;
}

/** What lies round each dot of a picture: the picture made small, and large again. */
export function whatLiesRound(picture: HTMLCanvasElement): ImageData {
  const { width, height } = picture;
  const small = createCanvas(width / VEINS_FINER_THAN, height / VEINS_FINER_THAN, 'a leaf, small');
  small.context.imageSmoothingQuality = 'high';
  small.context.drawImage(picture, 0, 0, small.canvas.width, small.canvas.height);
  const round = createCanvas(width, height, 'a leaf, softened');
  round.context.drawImage(small.canvas, 0, 0, width, height);
  return round.context.getImageData(0, 0, width, height);
}

/**
 * A picture of a leaf with what is fine in it, its veins and midrib, drawn `by` times as far again
 * from what lies round it: a leaf photographed in soft light and drawn a hand high on a screen has
 * veins nobody can see, and was "moulded plastic".
 */
export function withItsVeinsDeepened(picture: HTMLCanvasElement, by: number): HTMLCanvasElement {
  const { width, height } = picture;
  const { canvas, context } = createCanvas(width, height, "a leaf's veins, deepened");
  context.drawImage(picture, 0, 0);
  const dots = context.getImageData(0, 0, width, height);
  const { data: lies } = whatLiesRound(picture);
  for (let at = 0; at < dots.data.length; at += 4) {
    for (let channel = 0; channel < 3; channel++) {
      dots.data[at + channel] += (dots.data[at + channel] - lies[at + channel]) * by;
    }
  }
  context.putImageData(dots, 0, 0);
  return canvas;
}

/**
 * The same leaf with its broad tones brought `evened` of the way to what they are on the mean over
 * a part that is all leaf (dots), its veins left as they are.
 */
export function withItsBroadTonesEvened(
  picture: HTMLCanvasElement,
  {
    from: [left, top],
    to: [right, bottom],
    evened,
  }: {
    from: readonly [x: number, y: number];
    to: readonly [x: number, y: number];
    evened: number;
  },
): HTMLCanvasElement {
  const { width, height } = picture;
  const { canvas, context } = createCanvas(width, height, "a leaf's tones, evened");
  context.drawImage(picture, 0, 0);
  const dots = context.getImageData(0, 0, width, height);
  const { data: lies } = whatLiesRound(picture);
  for (let channel = 0; channel < 3; channel++) {
    let sum = 0;
    for (let y = top; y < bottom; y++) {
      for (let x = left; x < right; x++) sum += lies[(y * width + x) * 4 + channel];
    }
    const mean = sum / ((right - left) * (bottom - top));
    for (let at = channel; at < dots.data.length; at += 4) {
      dots.data[at] += (mean - lies[at]) * evened;
    }
  }
  context.putImageData(dots, 0, 0);
  return canvas;
}
