// Says whether two builds of the page draw the same pictures, dot for dot: what a tidying of the code must prove.
//
//   node tools/look/same-pictures.ts <before.html> <after.html> [--only a,b] [--size 640x400] [--out <folder>] [--part 1/3]
//
// Every one of the tests' reference views at all its moments, and every one of the look's views, drawn from both builds on
// this machine's own graphics card (a quarter of the time the software renderer takes, and the way the page is really
// drawn). What differs is named, the worst first, with how much of it and by how much at the most; --out keeps those side
// by side, the differing dots marked. The run fails if anything differs. (--part 1/3 draws every third picture: three parts run
// at once take half the time.)
//
// The same build does not quite agree with itself: the card rounds a dot here and there by a step or two, and in a low sun
// the edges of leaves come out one of two ways, by when it answers what it was asked. So a step or two is no difference, and
// a view that differs is drawn again a few times over: what comes and goes will match, and what was changed never does.

import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { comparePictures, type PictureDifference } from '../../tests/picture-difference.ts';
import { referenceViews, type Moment, type ReferenceView } from '../../tests/reference-views.ts';
import { showMoment, takePicture } from '../../tests/scene-page.ts';
import { ON_THE_CARD, openIsland, sizeFrom, type OpenIsland } from './island-page.ts';
import { lookViews } from './look-views.ts';

// (what the card is asked, which parts of the sea show, it answers in its own time)
const MILLISECONDS_TO_SETTLE = 40;
// Out of 255.
const ROUNDING = 2;
// (what comes and goes came to 6 dots in a hundred at the most, on a busy machine)
const MOST_TRIES = 6;
const TRIED_AGAIN_UNDER_SHARE = 0.2;

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    only: { type: 'string' },
    size: { type: 'string', default: '640x400' },
    out: { type: 'string' },
    part: { type: 'string', default: '1/1' },
  },
});
if (positionals.length !== 2) throw new Error('say which two built pages to compare');

const wanted = values.only?.split(',');
const views = [...referenceViews, ...Object.values(lookViews).flat()].filter(
  (view) => wanted?.includes(view.name) ?? true,
);

interface Shot {
  name: string;
  view: ReferenceView;
  moment: Moment;
}
const [part, parts] = values.part.split('/').map(Number);
const shots: Shot[] = views
  .flatMap((view) =>
    view.moments.map((moment, which) => ({
      name: view.moments.length > 1 ? `${view.name}-${which}` : view.name,
      view,
      moment,
    })),
  )
  .filter((_, at) => at % parts === part - 1);

async function draw({ page }: OpenIsland, { view, moment }: Shot): Promise<Buffer> {
  await showMoment(page, view, moment);
  await page.waitForTimeout(MILLISECONDS_TO_SETTLE);
  await showMoment(page, view, moment);
  return takePicture(page, view);
}

// (one page of each build for all the views: each view sets all that it depends on)
const size = sizeFrom(values.size);
const islands = await Promise.all(positionals.map((file) => openIsland(file, size, ON_THE_CARD)));
const drawInBoth = (shot: Shot) => Promise.all(islands.map((island) => draw(island, shot)));

/** The least that the two builds' pictures of a view differ by, over as many tries as it takes. */
async function leastDifference(shot: Shot): Promise<PictureDifference> {
  const first = await drawInBoth(shot);
  const before = [first[0]];
  const after = [first[1]];
  let least = comparePictures(before[0], after[0]);
  const mayBeNoise = least.differingPixels < TRIED_AGAIN_UNDER_SHARE * least.comparedPixels;
  const mostTries = mayBeNoise ? MOST_TRIES : 1;
  for (let tries = 1; tries < mostTries && least.largestDifference > ROUNDING; tries++) {
    const [again, afterAgain] = await drawInBoth(shot);
    before.push(again);
    after.push(afterAgain);
    const newPairs = [
      ...before.map((picture) => [picture, afterAgain]),
      ...after.slice(0, -1).map((picture) => [again, picture]),
    ];
    for (const [one, other] of newPairs) {
      const difference = comparePictures(one, other);
      if (difference.differingPixels < least.differingPixels) least = difference;
    }
  }
  return least;
}

const differing: ({ name: string } & PictureDifference)[] = [];
for (const shot of shots) {
  const difference = await leastDifference(shot);
  if (difference.largestDifference > ROUNDING) differing.push({ name: shot.name, ...difference });
}
await Promise.all(islands.map((island) => island.close()));

differing.sort((a, b) => b.differingPixels - a.differingPixels);
for (const { name, differingPixels, comparedPixels, largestDifference, sideBySide } of differing) {
  const share = ((100 * differingPixels) / comparedPixels).toFixed(2);
  console.log(`${name}: ${share}% of the dots differ, by ${largestDifference} of 255 at the most`);
  if (values.out === undefined) continue;
  mkdirSync(values.out, { recursive: true });
  writeFileSync(path.join(values.out, `${name}.png`), sideBySide);
}
console.log(`${shots.length} pictures, ${shots.length - differing.length} the same`);
if (differing.length > 0) process.exitCode = 1;
