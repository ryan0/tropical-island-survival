// Draws a walk up to a spot: the same thing from far off to near, a picture every so far, on one
// sheet read left to right.
//
//   node tools/look/walk-up.ts <folder> --to=x,z [--page <index.html>] [--bearing 90]
//     [--from 8] [--until 2] [--step 0.5] [--eye 1.7] [--aim 0.2] [--size 600x400]
//     [--field-of-view 40] [--across 4] [--name walk-up]
//
// --to is the spot walked up to (a plant's foot; written with its `=`, since x is often less
// than nought); --bearing the side the eye comes from, in
// degrees (90 is from the south, +z); --aim how far above the ground at the spot the eye looks.
// <folder> gets each picture as <name>-<metres>.png and the sheet as <name>.png.
//
// What a thing does by degrees as the eye nears it (a shape that grows in a shader, cards that
// give way to blades) is no swap: walk-changes.ts draws it the same in both its pictures and
// rightly does not show it. Nor do stills at chosen distances, shuffled: they took, in five
// pairs of five, a grass whose far tussock was a full pale mound and whose near one a flat dark
// starburst, and "the transitions on the grass are far too obvious and jarring" (Ryan, 8
// December 2026). Laid side by side at every half metre, the mound is seen to shrink away and
// another plant to stand in its place. What is drawn far off must be made from what is drawn
// near: here it is seen whether it is.

import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import {
  drawTo,
  openIsland,
  PAGE_OPTION,
  sizeFrom,
  standingHeight,
  viewFrom,
} from './island-page.ts';
import { drawSheet, type Figure } from './page-picture.ts';

const DEGREE = Math.PI / 180;

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    page: PAGE_OPTION,
    to: { type: 'string' },
    bearing: { type: 'string', default: '90' },
    from: { type: 'string', default: '8' },
    until: { type: 'string', default: '2' },
    step: { type: 'string', default: '0.5' },
    eye: { type: 'string', default: '1.7' },
    aim: { type: 'string', default: '0.2' },
    size: { type: 'string', default: '600x400' },
    'field-of-view': { type: 'string', default: '40' },
    across: { type: 'string', default: '4' },
    name: { type: 'string', default: 'walk-up' },
  },
});
if (positionals.length !== 1) throw new Error('say where the pictures are to go');
const [folder] = positionals;
const [toX, toZ] = (values.to ?? '').split(',').map(Number);
if (Number.isNaN(toX) || Number.isNaN(toZ)) throw new Error('--to is the spot walked up to: x,z');
const size = sizeFrom(values.size);
const bearing = Number(values.bearing) * DEGREE;
const [from, until, step, eye, aim] = [
  values.from,
  values.until,
  values.step,
  values.eye,
  values.aim,
].map(Number);
if (!(step > 0 && from > until)) throw new Error('the walk goes from further off to nearer');

mkdirSync(folder, { recursive: true });
const { page, close } = await openIsland(values.page, size);
const groundAtSpot = await standingHeight(page, toX, toZ);

const figures: Figure[] = [];
for (let away = from; away >= until - 1e-6; away -= step) {
  const x = toX + Math.cos(bearing) * away;
  const z = toZ + Math.sin(bearing) * away;
  const y = (await standingHeight(page, x, z)) + eye;
  const towardsY = groundAtSpot + aim - y;
  const view = viewFrom({
    name: `${values.name}-${away.toFixed(1)}`,
    // (the camera looks along (-sin yaw, -cos yaw))
    pose: [x, y, z, Math.atan2(x - toX, z - toZ), Math.atan2(towardsY, away)],
    fieldOfView: Number(values['field-of-view']),
  });
  const file = path.resolve(folder, `${view.name}.png`);
  await drawTo(file, page, view);
  figures.push({ file, caption: `${away.toFixed(1)} m off` });
}
await close();

const sheet = path.resolve(folder, `${values.name}.png`);
await drawSheet(figures, { across: Number(values.across), size }, sheet);
console.log(`${figures.length} pictures, from ${from} m to ${until} m: ${sheet}`);
