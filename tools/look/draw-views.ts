// Draws the look's views (look-views.ts) from a build of the page, one picture each:
//
//   node tools/look/draw-views.ts <folder> [--page <index.html>] [--group colour] [--only a,b] [--size 1600x900] [--later 0.6]
//
// <folder> is where the pictures go, each named for its view. --page is the built page to draw:
// the working files' (dist/index.html, after `npm run build`) unless another is named, such as a
// reference build kept by the checks (node_modules/.cache/reference-builds/<commit>.html), which
// is how "before" pictures are made. --group is one of look-views.ts's groups (colour is the
// default) or all. --size is the pictures' size in dots: a phone's shape and small unless given;
// the pairs and the fly-round are for looking at as large as Ryan sees the game (README.md).
// --later draws each view a second time, that many seconds of
// the waves' clock on, as <view>-later.png: a still cannot show one thing sliding over another,
// and two a moment apart can (README.md).
//
// The pictures are drawn by the software renderer, as the tests' are: colour and stills can be
// trusted, motion and frame rate cannot.

import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { drawTo, openIsland, PAGE_OPTION, sizeFrom } from './island-page.ts';
import { lookViews, type ViewGroup } from './look-views.ts';

// A phone held sideways is about this shape; the tests' own pictures are square.
const USUAL_SIZE = '1000x560';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    page: PAGE_OPTION,
    group: { type: 'string', default: 'colour' },
    only: { type: 'string' },
    size: { type: 'string', default: USUAL_SIZE },
    later: { type: 'string' },
  },
});
if (positionals.length !== 1) throw new Error('say where the pictures are to go');
const [folder] = positionals;

function viewsOf(group: string) {
  if (group === 'all') return Object.values(lookViews).flat();
  if (!(group in lookViews)) throw new Error(`there is no group of views called '${group}'`);
  return lookViews[group as ViewGroup];
}

const wanted = values.only?.split(',');
const views = viewsOf(values.group).filter((view) => wanted?.includes(view.name) ?? true);
if (views.length === 0) throw new Error('no view has any of those names');

mkdirSync(folder, { recursive: true });
// One page draws every view: each view sets all that it depends on.
const { page, close } = await openIsland(values.page, sizeFrom(values.size));
for (const view of views) {
  const [moment] = view.moments;
  await drawTo(path.join(folder, `${view.name}.png`), page, view);
  if (values.later !== undefined) {
    const later = { ...moment, waveTime: moment.waveTime + Number(values.later) };
    await drawTo(path.join(folder, `${view.name}-later.png`), page, view, later);
  }
  console.log(view.name);
}
await close();
