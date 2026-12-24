// Times whole frames on this machine's own graphics card, builds against each other.
//
//   node tools/look/card-time.ts '<views>' <name>=<index.html> <name>=<index.html> ... [--turns 8] [--sideways] [--larger 1] [--at 20]
//
// (--larger: so many times the phone's size each way. This card colours a phone's few dots in no time, and what
// a change to a colouring is worth shows only in many more: at three times the size, 24 December 2026.)
// (--at: the moment on the waves' clock. What a breaking wave costs is timed while one breaks: off home on
// the reef at 59.6, on the beach there at 50.)
// <views> is JSON, as frame-by-kind.ts takes it: [{ "name": "hedge",
// "pose": [7.2, 1.7, 154.6, 0, -0.25], "aboveGround": true }, ...]. Give the first build twice, under
// two names: what it differs from itself by is what the figures are worth (a tenth, at the worst).
//
// The tests draw by software, whose timings have misled every time they were trusted. The test
// browser reaches a real card too, asked rightly, and the card times its own work. It is a
// desktop's: it finds corners cheap and the phone's finds them dear, so its figures say which way
// a change goes and whether it is large, and not what the phone will show.
//
// A card runs slower when it has little to do, and its memory's clock steps by twos: read as they
// came, one build was "56% dearer" than itself (21 December 2026). So the card is kept busy the
// whole while, the builds are taken in turn, forwards and back, and readings are kept apart by the
// clock the memory ran at (by nvidia-smi: another maker's card would want its own). And a frame is
// held back a little from the one before: sent one on the heels of another, each frame's time took
// in some of its neighbour's, the more so the quicker the build's own program ran, and two builds that
// ask the very same of the card, call for call, came out 0.70 and 1.13 ms. (Two milliseconds were not
// enough: on 24 December 2026 a change to the program alone, which draws the same call for call, read as
// 35 in a hundred dearer for the card. At six it reads as nothing. At twelve the memory's clock falls.)

import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { chromium, type Page } from '@playwright/test';
import type { WebGLRenderer } from 'three';
import type { ReferenceView } from '../../tests/reference-views.ts';
import { openScenePage, showMoment } from '../../tests/scene-page.ts';

const ON_THE_CARD = [
  '--use-gl=angle',
  '--use-angle=gl-egl',
  '--ignore-gpu-blocklist',
  '--enable-gpu',
];
// An upright phone's page, at the sharpness the island is drawn at on one; or, with --sideways, the
// same phone held across, which sees more than twice as much of the island at once.
const UPRIGHT = { width: 412, height: 860 };
const SIDEWAYS = { width: 860, height: 412 };
const PHONES_SHARPNESS = 1.5;
const FIELD_OF_VIEW = 72;
const MILLISECONDS_A_TURN = 400;
const HELD_BACK = 6;

interface TimedView {
  name: string;
  pose: ReferenceView['pose'];
  aboveGround?: boolean;
}

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    turns: { type: 'string', default: '8' },
    sideways: { type: 'boolean', default: false },
    larger: { type: 'string', default: '1' },
    at: { type: 'string', default: '20' },
  },
});
const [viewsAsJson, ...named] = positionals;
if (named.length === 0) throw new Error('say which views, as JSON, and which builds, as name=page');
const views = JSON.parse(viewsAsJson) as TimedView[];
const turns = Number(values.turns);
const PHONE = values.sideways ? SIDEWAYS : UPRIGHT;
const larger = Number(values.larger);
const PAGE = { width: Math.round(PHONE.width * larger), height: Math.round(PHONE.height * larger) };

/** Runs in the page: draws frames for so long, one after another, and gives the card's time for each (ms). */
async function drawAndTime([milliseconds, heldBack, { width, height }, sharpness]: readonly [
  number,
  number,
  { width: number; height: number },
  number,
]): Promise<number[]> {
  const { renderer } = window.__scene as unknown as { renderer: WebGLRenderer };
  if (renderer.getPixelRatio() !== sharpness) {
    renderer.setPixelRatio(sharpness);
    renderer.setSize(width, height);
  }
  const gl = renderer.getContext() as WebGL2RenderingContext;
  const timer = gl.getExtension('EXT_disjoint_timer_query_webgl2') as {
    TIME_ELAPSED_EXT: number;
  } | null;
  if (timer === null) throw new Error('the graphics card does not time its work');
  const FRAMES_AHEAD = 6;
  const waiting: WebGLQuery[] = [];
  const times: number[] = [];
  const until = Date.now() + milliseconds;
  while (Date.now() < until || waiting.length > 0) {
    const query =
      Date.now() < until && waiting.length < FRAMES_AHEAD
        ? (gl.createQuery() as WebGLQuery | null)
        : null;
    if (query === null) {
      await new Promise((resolve) => setTimeout(resolve, 0));
    } else {
      gl.beginQuery(timer.TIME_ELAPSED_EXT, query);
      window.__runFrames(1, 1000 / 60);
      gl.endQuery(timer.TIME_ELAPSED_EXT);
      gl.flush();
      waiting.push(query);
      // (the page's own clock is the test's, and may stand still: Date is the real one)
      const nextAt = Date.now() + heldBack;
      while (Date.now() < nextAt);
    }
    while (
      waiting.length > 0 &&
      (gl.getQueryParameter(waiting[0], gl.QUERY_RESULT_AVAILABLE) as boolean)
    ) {
      times.push((gl.getQueryParameter(waiting[0], gl.QUERY_RESULT) as number) / 1e6);
      gl.deleteQuery(waiting[0]);
      waiting.shift();
    }
  }
  return times;
}

const memorysClock = () =>
  execFileSync('nvidia-smi', ['--query-gpu=clocks.mem', '--format=csv,noheader,nounits'])
    .toString()
    .trim();
const pause = (milliseconds: number) => new Promise((resolve) => setTimeout(resolve, milliseconds));
const middleOf = (list: readonly number[]) =>
  [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)];

const browser = await chromium.launch({ args: ON_THE_CARD });
const builds: { name: string; page: Page }[] = [];
for (const each of named) {
  const [name, file] = each.split('=');
  const context = await browser.newContext({ viewport: PAGE });
  const { page, problems } = await openScenePage(context, path.resolve(file));
  if (problems.length > 0) throw new Error(`${name}: ${problems[0]}`);
  builds.push({ name, page });
}
for (const { name, pose, aboveGround } of views) {
  const moment = {
    waveTime: Number(values.at),
    wind: 0.66,
    cloudCover: 0.2,
    sun: { dayPhase: 0.42 },
  };
  const view: ReferenceView = {
    name,
    shows: 'a view whose frames are timed',
    pose,
    heightIsAboveGround: aboveGround ?? false,
    fieldOfView: FIELD_OF_VIEW,
    moments: [moment],
  };
  for (const { page } of builds) await showMoment(page, view, moment);

  const byClock = new Map<string, number[][]>();
  for (let turn = 0; turn < turns; turn++) {
    for (let place = 0; place < builds.length; place++) {
      const which = turn % 2 === 0 ? place : builds.length - 1 - place;
      const drawing = builds[which].page.evaluate(drawAndTime, [
        MILLISECONDS_A_TURN,
        HELD_BACK,
        PAGE,
        PHONES_SHARPNESS,
      ] as const);
      await pause(MILLISECONDS_A_TURN / 2);
      const clockBefore = memorysClock();
      await pause(MILLISECONDS_A_TURN / 4);
      const clock = memorysClock();
      const times = await drawing;
      if (clock !== clockBefore) continue;
      const readings = byClock.get(clock) ?? builds.map(() => []);
      byClock.set(clock, readings);
      // (its first half is the card coming up to speed)
      readings[which].push(middleOf(times.slice(Math.floor(times.length / 2))));
    }
  }
  for (const [clock, readings] of byClock) {
    const first = readings[0].length > 0 ? middleOf(readings[0]) : NaN;
    const line = builds.map((build, which) => {
      if (readings[which].length === 0) return `${build.name} not read`;
      const middle = middleOf(readings[which]);
      const beside =
        which === 0 || Number.isNaN(first) ? '' : ` (${((middle / first - 1) * 100).toFixed(0)}%)`;
      return `${build.name} ${middle.toFixed(2)} ms${beside}, ${readings[which].length} times`;
    });
    console.log(`${name.padEnd(16)} memory at ${clock} MHz: ${line.join('; ')}`);
  }
}
await browser.close();
