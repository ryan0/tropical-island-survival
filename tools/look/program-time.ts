// Measures the program's own time for a frame: its JavaScript, not the graphics card's work, by
// the browser's profiler, over frames stepped at one spot with the day running; and names the
// functions that take most of it.
//
//   node tools/look/program-time.ts [--page <index.html>] [--pose "x,y,z,yaw,pitch"]
//     [--frames 150] [--top 14]
//
// The pose is as a reference view's, its height above the ground; the default is the hedge,
// where the plants' sittings count from (docs/ROADMAP_HISTORY.md, "The fourth sitting").
//
// What it can say: whether the program does more or less work for a frame from one build to the
// next, and where. What it cannot: what a frame costs the phone. The test renderer's own
// timings have misled every time they were trusted (docs/DEVICE_NOTES.md), and this is the
// desktop's processor besides: read it as a count of work, build against build, from one spot.

import path from 'node:path';
import { parseArgs } from 'node:util';
import { chromium } from '@playwright/test';
import playwrightConfig from '../../playwright.config.ts';
import type { ReferenceView } from '../../tests/reference-views.ts';
import { openScenePage, showMoment } from '../../tests/scene-page.ts';

const repository = path.resolve(import.meta.dirname, '../..');
const AT_THE_HEDGE = '7.2,1.7,154.6,0,-0.25';
const FRAME = 1000 / 60;
// (shaders built and the pools of near things filled before the profiler starts)
const FRAMES_TO_WARM = 20;
const MICROSECONDS_A_SAMPLE = 200;

const { values } = parseArgs({
  options: {
    page: { type: 'string', default: path.join(repository, 'dist/index.html') },
    pose: { type: 'string', default: AT_THE_HEDGE },
    frames: { type: 'string', default: '150' },
    top: { type: 'string', default: '14' },
  },
});
const pose = values.pose.split(',').map(Number);
if (pose.length !== 5 || pose.some(Number.isNaN)) {
  throw new Error('--pose is five numbers: x, height above the ground, z, yaw, pitch');
}
const frames = Number(values.frames);
const moment = { waveTime: 20, wind: 0.66, cloudCover: 0.2, sun: { dayPhase: 0.5 } };
const view: ReferenceView = {
  name: 'program-time',
  shows: 'the spot the program is timed from',
  pose: [pose[0], pose[1], pose[2], pose[3], pose[4]],
  heightIsAboveGround: true,
  fieldOfView: 60,
  moments: [moment],
};

const browser = await chromium.launch(playwrightConfig.use?.launchOptions);
const context = await browser.newContext({ viewport: { width: 480, height: 270 } });
const { page } = await openScenePage(context, path.resolve(values.page));
await showMoment(page, view, moment);
// (the tests hold the clock still; with it running, every frame does a frame's work)
await page.evaluate(
  ({ count, milliseconds }) => {
    window.__isClockStopped = false;
    window.__runFrames(count, milliseconds);
  },
  { count: FRAMES_TO_WARM, milliseconds: FRAME },
);

const session = await context.newCDPSession(page);
await session.send('Profiler.enable');
await session.send('Profiler.setSamplingInterval', { interval: MICROSECONDS_A_SAMPLE });
await session.send('Profiler.start');
await page.evaluate(
  ({ count, milliseconds }) => {
    window.__runFrames(count, milliseconds);
  },
  { count: frames, milliseconds: FRAME },
);
const { profile } = await session.send('Profiler.stop');
await browser.close();

// Each sample is the function the processor was in: its time goes to that function alone.
const samples = profile.samples ?? [];
const microsecondsASample = (profile.endTime - profile.startTime) / Math.max(1, samples.length);
const timeIn = new Map<number, number>();
for (const node of samples) timeIn.set(node, (timeIn.get(node) ?? 0) + microsecondsASample);

let thePagesOwn = 0;
let theBrowsers = 0;
const byFunction = new Map<string, number>();
for (const node of profile.nodes) {
  const time = timeIn.get(node.id) ?? 0;
  const { functionName, url, lineNumber } = node.callFrame;
  if (functionName === '(idle)') continue;
  const isThePages = url.startsWith('file:');
  if (isThePages) thePagesOwn += time;
  else theBrowsers += time;
  const name = isThePages
    ? `${functionName === '' ? '(a function with no name)' : functionName}, line ${lineNumber + 1}`
    : `[the browser: ${functionName}]`;
  byFunction.set(name, (byFunction.get(name) ?? 0) + time);
}

const millisecondsAFrame = (microseconds: number) => (microseconds / 1000 / frames).toFixed(2);
console.log(
  `${frames} frames from ${values.pose}: the page's own code ${millisecondsAFrame(thePagesOwn)} ms a frame; ` +
    `the browser's (drawing calls, garbage, the rest) ${millisecondsAFrame(theBrowsers)} ms a frame`,
);
const most = [...byFunction.entries()].sort((a, b) => b[1] - a[1]).slice(0, Number(values.top));
for (const [name, time] of most) console.log(`   ${millisecondsAFrame(time)} ms  ${name}`);
