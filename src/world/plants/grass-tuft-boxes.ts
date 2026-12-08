/**
 * Where each of the five scanned tufts is in their sheet (`grass-tufts.webp`): left, top, width
 * and height in the sheet's dots, each tuft standing on the foot of its box. The tool that cuts
 * the sheet and the page that draws from it both read them here. (No imports: the tool reads
 * this file as it is.)
 *
 * A broad dense one, a lower dense one, a thin one that leans, a low wide spray, an upright one
 * with long blades thrown out.
 */
export const TUFT_SHEET = [1024, 420] as const;
export const TUFT_BOXES = [
  [0, 0, 437, 196],
  [445, 0, 359, 150],
  [0, 212, 266, 164],
  [274, 212, 400, 151],
  [682, 212, 329, 205],
] as const;
