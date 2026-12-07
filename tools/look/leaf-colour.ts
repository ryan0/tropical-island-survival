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
//
// The pictures are read with ffmpeg, as picture-parts.ts reads them.

import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { parseArgs } from 'node:util';

type Rgb = readonly [red: number, green: number, blue: number];
const CHANNELS = 3;
// A picture is shrunk to this many dots across before it is measured.
const DOTS_ACROSS = 800;

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { fifths: { type: 'boolean', default: false } },
});
if (positionals.length === 0) throw new Error('say which pictures to measure');

function sizeOf(picture: string): [width: number, height: number] {
  const answer = execFileSync(
    'ffprobe',
    [
      ...['-v', 'error', '-select_streams', 'v:0'],
      ...['-show_entries', 'stream=width,height', '-of', 'csv=p=0', picture],
    ],
    { encoding: 'utf8' },
  );
  const [width, height] = answer.trim().split(',').map(Number);
  if (!(width > 0 && height > 0)) throw new Error(`${picture} has no size that can be read`);
  return [width, height];
}

/** The dots of a picture's part, the part shrunk to `DOTS_ACROSS` at most. */
function dotsOf(named: string): Rgb[] {
  const [picture, part = '0,0,1,1'] = named.split('@');
  const [left, top, right, bottom] = part.split(',').map(Number);
  const [width, height] = sizeOf(picture);
  const across = Math.max(1, Math.round((right - left) * width));
  const down = Math.max(1, Math.round((bottom - top) * height));
  const shrunk = Math.min(1, DOTS_ACROSS / across);
  const dotsAcross = Math.max(1, Math.round(across * shrunk));
  const dotsDown = Math.max(1, Math.round(down * shrunk));
  const crop = `crop=${across}:${down}:${Math.round(left * width)}:${Math.round(top * height)}`;
  const raw = execFileSync(
    'ffmpeg',
    [
      ...['-v', 'error', '-i', picture],
      ...['-vf', `${crop},scale=${dotsAcross}:${dotsDown}:flags=area`],
      ...['-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'],
    ],
    { maxBuffer: dotsAcross * dotsDown * CHANNELS + 1024 },
  );
  const dots: Rgb[] = [];
  for (let at = 0; at + CHANNELS <= raw.length; at += CHANNELS) {
    dots.push([raw[at], raw[at + 1], raw[at + 2]]);
  }
  return dots;
}

const meanOf = (dots: readonly Rgb[]): Rgb => {
  const sum = [0, 0, 0];
  for (const [red, green, blue] of dots) {
    sum[0] += red;
    sum[1] += green;
    sum[2] += blue;
  }
  const count = Math.max(1, dots.length);
  return [sum[0] / count, sum[1] / count, sum[2] / count];
};
const written = (colour: Rgb) => colour.map((part) => Math.round(part)).join(' ');
const lightnessOf = ([red, green, blue]: Rgb) => red * 0.3 + green * 0.6 + blue * 0.1;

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
  const leaf: Rgb[] = [];
  const pale: Rgb[] = [];
  for (const dot of dots) {
    const [red, green, blue] = dot;
    const brightest = Math.max(red, green, blue, 1);
    const lessBlue = (Math.max(red, green) - blue) / brightest;
    if (lessBlue > 0.25 && green >= red * 0.9) leaf.push(dot);
    else if (lessBlue < 0.12 && lessBlue > -0.06 && brightest > 170) pale.push(dot);
  }
  const ofLeaf = meanOf(leaf);
  const ofPale = meanOf(pale);
  const share = (some: readonly Rgb[]) => `${Math.round((some.length / dots.length) * 100)}%`;
  console.log(
    `${name} leaf ${written(ofLeaf)} (${share(leaf)})  sand ${written(ofPale)} (${share(pale)})  ` +
      `green to red ${(ofLeaf[1] / ofLeaf[0]).toFixed(2)}  blue to green ${(ofLeaf[2] / ofLeaf[1]).toFixed(2)}` +
      (pale.length > 0 ? `  as light as the sand by ${(ofLeaf[1] / ofPale[1]).toFixed(2)}` : ''),
  );
}
