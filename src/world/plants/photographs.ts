import beachCreeper from './pictures/beach-creeper.webp';
import naupakaRosettes from './pictures/naupaka-rosettes.webp';

// Some plants' leaves are cut from photographs of the real plants, whose authors CREDITS.md names
// (tools/plant-pictures/ does the cutting, and says what is cut from which). A browser reads a
// picture's file in its own time, so they are all read before anything is built: the plants are
// then made at once, as they are from pictures the program paints.

export interface PlantPhotographs {
  /** Four rosettes of naupaka's leaves, laid out as a leaf atlas's four sprigs are. */
  naupakaRosettes: HTMLImageElement;
  /** Three leaves of beach morning glory from above, and one of its flowers face on. */
  beachCreeper: HTMLImageElement;
}

async function read(file: string): Promise<HTMLImageElement> {
  const picture = new Image();
  picture.src = file;
  await picture.decode();
  return picture;
}

export async function readPlantPhotographs(): Promise<PlantPhotographs> {
  const [rosettes, creeper] = await Promise.all([read(naupakaRosettes), read(beachCreeper)]);
  return { naupakaRosettes: rosettes, beachCreeper: creeper };
}
