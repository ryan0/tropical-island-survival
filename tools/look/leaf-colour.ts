// Measures the leaves in pictures, photographs or ours: the mean colour of a picture's leaf dots,
// how much green and blue they have to their red and green, and how light they are beside the
// same picture's sand; and, with --fifths, a part's dots sorted from dark to light and averaged
// in fifths, which says how dark a bush's inside is and how light its lit leaves.
//
//   node tools/look/leaf-colour.ts <picture>[@left,top,right,bottom] ... [--fifths]
//
// A part is given as shares of the picture, 0 to 1: `w03.png@0,0.45,0.45,0.62` is its left
// 45 hundredths, between 45 and 62 hundredths of the way down. Without one, the whole picture.
//
// A leaf dot has far less blue than green and no less green than red; a pale dot (sand in the
// sun) is light and nearly grey. The share of the sand's lightness takes the camera's exposure
// out, which a photograph's own numbers do not. What the photographs measure, and what ours
// did, is in docs/LOOK.md, "Leaves against photographs".

import path from 'node:path';
import { parseArgs } from 'node:util';
import { dotsIn, sizeOf, type Dot } from './read-picture.ts';

// A picture is shrunk to this many dots across before it is measured.
const DOTS_ACROSS = 800;

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { fifths: { type: 'boolean', default: false } },
});
if (positionals.length === 0) throw new Error('say which pictures to measure');

/** The dots of a picture's part, the part shrunk to `DOTS_ACROSS` at most. */
function dotsOf(named: string): Dot[] {
  const [picture, part = '0,0,1,1'] = named.split('@');
  const [left, top, right, bottom] = part.split(',').map(Number);
  const { width, height } = sizeOf(picture);
  const across = Math.max(1, Math.round((right - left) * width));
  const down = Math.max(1, Math.round((bottom - top) * height));
  const shrunk = Math.min(1, DOTS_ACROSS / across);
  const dotsAcross = Math.max(1, Math.round(across * shrunk));
  const dotsDown = Math.max(1, Math.round(down * shrunk));
  const box = {
    left: Math.round(left * width),
    top: Math.round(top * height),
    width: across,
    height: down,
  };
  return dotsIn(picture, box, dotsAcross, dotsDown);
}

const meanOf = (dots: readonly Dot[]): Dot => {
  const sum = [0, 0, 0];
  for (const [red, green, blue] of dots) {
    sum[0] += red;
    sum[1] += green;
    sum[2] += blue;
  }
  const count = Math.max(1, dots.length);
  return [sum[0] / count, sum[1] / count, sum[2] / count];
};
const written = (colour: Dot) => colour.map((part) => Math.round(part)).join(' ');
const lightnessOf = ([red, green, blue]: Dot) => red * 0.3 + green * 0.6 + blue * 0.1;

for (const named of positionals) {
  const dots = dotsOf(named);
  const name = path.basename(named).slice(0, 52).padEnd(52);
  if (values.fifths) {
    const sorted = [...dots].sort((a, b) => lightnessOf(a) - lightnessOf(b));
    const fifths = [0, 1, 2, 3, 4].map((fifth) =>
      written(
        meanOf(
          sorted.slice(
            Math.floor((sorted.length * fifth) / 5),
            Math.floor((sorted.length * (fifth + 1)) / 5),
          ),
        ),
      ),
    );
    console.log(`${name} ${fifths.join(' | ')}`);
    continue;
  }
  const leaf: Dot[] = [];
  const pale: Dot[] = [];
  for (const dot of dots) {
    const [red, green, blue] = dot;
    const brightest = Math.max(red, green, blue, 1);
    const lessBlue = (Math.max(red, green) - blue) / brightest;
    if (lessBlue > 0.25 && green >= red * 0.9) leaf.push(dot);
    else if (lessBlue < 0.12 && lessBlue > -0.06 && brightest > 170) pale.push(dot);
  }
  const ofLeaf = meanOf(leaf);
  const ofPale = meanOf(pale);
  const share = (some: readonly Dot[]) => `${Math.round((some.length / dots.length) * 100)}%`;
  console.log(
    `${name} leaf ${written(ofLeaf)} (${share(leaf)})  sand ${written(ofPale)} (${share(pale)})  ` +
      `green to red ${(ofLeaf[1] / ofLeaf[0]).toFixed(2)}  blue to green ${(ofLeaf[2] / ofLeaf[1]).toFixed(2)}` +
      (pale.length > 0 ? `  as light as the sand by ${(ofLeaf[1] / ofPale[1]).toFixed(2)}` : ''),
  );
}
