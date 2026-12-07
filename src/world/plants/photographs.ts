import { createCanvas } from '../../core/canvas';
import type { Rgb } from '../../core/maths';
import atollFern from './pictures/atoll-fern.webp';
import coconutHusk from './pictures/coconut-husk.webp';
import beachCreeper from './pictures/beach-creeper.webp';
import beachPea from './pictures/beach-pea.webp';
import beachSunflower from './pictures/beach-sunflower.webp';
import coconutBark from './pictures/coconut-bark.webp';
import cordiaBark from './pictures/cordia-bark.webp';
import cordiaLeaf from './pictures/cordia-leaf.webp';
import crinum from './pictures/crinum.webp';
import heliotropeBark from './pictures/heliotrope-bark.webp';
import heliotropeLeaf from './pictures/heliotrope-leaf.webp';
import naupakaLeaf from './pictures/naupaka-leaf.webp';
import pandanusBark from './pictures/pandanus-bark.webp';
import pandanusLeaf from './pictures/pandanus-leaf.webp';
import pisoniaBark from './pictures/pisonia-bark.webp';
import pisoniaLeaf from './pictures/pisonia-leaf.webp';

// Some plants' leaves are cut from photographs of the real plants, whose authors CREDITS.md names
// (tools/plant-pictures/ does the cutting, and says what is cut from which). A browser reads a
// picture's file in its own time, so they are all read before anything is built: the plants are
// then made at once, as they are from pictures the program paints.

export interface PlantPhotographs {
  /** One leaf of naupaka, its upper side, stalk to tip along the picture (naupaka-leaves.ts reads it). */
  naupakaLeaf: HTMLImageElement;
  /** The face of one leaf of tree heliotrope, its midrib along the picture (heliotrope-leaves.ts reads it). */
  heliotropeLeaf: HTMLImageElement;
  /** A third of a metre of a tree heliotrope's trunk, upright, lapped into itself both ways. */
  heliotropeBark: HTMLImageElement;
  /** Half a pandanus's leaf from beside its midrib to its edge, lapped along; the same greyed under it; clear rows under those (pandanus.ts reads it). */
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
  /** Three leaves of beach morning glory from above, and one of its flowers face on. */
  beachCreeper: HTMLImageElement;
  /** Three leaflets of the beach pea from above, and one of its yellow flowers. */
  beachPea: HTMLImageElement;
  /** Three clumps of the beach sunflower's leaves, and one of its flower heads face on. */
  beachSunflower: HTMLImageElement;
  /** A long run of a coconut palm's trunk: the trunk's length runs across it, twelve leaf-scar rings. */
  coconutBark: HTMLImageElement;
  /** One whole frond of the atoll's fern flat on, its stalk at the left and its tip at the right, cut out (atoll-fern.ts reads it). */
  atollFern: HTMLImageElement;
  /** A stretch of a weathered coconut's husk, its fibres upright; it runs on into itself across its width (things-on-the-ground.ts lays it round a nut). */
  coconutHusk: HTMLImageElement;
  /** A stretch of a spider lily's leaf, its veins running across the upper half; a head of its flowers from above in the lower (spider-lily.ts reads it). */
  crinum: HTMLImageElement;
}

async function read(file: string): Promise<HTMLImageElement> {
  const picture = new Image();
  picture.src = file;
  await picture.decode();
  return picture;
}

export async function readPlantPhotographs(): Promise<PlantPhotographs> {
  const files: Record<keyof PlantPhotographs, string> = {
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
    crinum,
    atollFern,
    coconutHusk,
    beachPea,
  };
  const names = Object.keys(files) as (keyof PlantPhotographs)[];
  const pictures = await Promise.all(names.map((name) => read(files[name])));
  return Object.fromEntries(names.map((name, at) => [name, pictures[at]])) as Record<
    keyof PlantPhotographs,
    HTMLImageElement
  >;
}

/**
 * A photograph at a size, its colours multiplied by `tone`: a photograph is as bright as its
 * camera made it, and a thing's own colour, which the island's sun then lights, is darker.
 */
export function tonedPicture(
  photograph: CanvasImageSource,
  width: number,
  height: number,
  [red, green, blue]: Rgb,
): HTMLCanvasElement {
  const { canvas, context } = createCanvas(width, height, 'a photograph, toned');
  context.drawImage(photograph, 0, 0, width, height);
  context.globalCompositeOperation = 'multiply';
  context.fillStyle = `rgb(${red * 255},${green * 255},${blue * 255})`;
  context.fillRect(0, 0, width, height);
  // (multiplying coloured what was clear in it too: that is cut out again)
  context.globalCompositeOperation = 'destination-in';
  context.drawImage(photograph, 0, 0, width, height);
  context.globalCompositeOperation = 'source-over';
  return canvas;
}
