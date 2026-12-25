// What the page does between being opened and showing the island: the longest wait a player has.
//
//   node tools/look/start-time.ts [--page <index.html>] [--against "<index.html>, …"] [--runs 3] [--slower 4] [--top 25]
//     [--calls "hgt, gardenMounds"] [--on-the-card] [--keep start.cpuprofile]
//
// It says, of the middle one of so many openings: the processor's time the page's program takes until the island
// stands (which other work on the machine lengthens less than it does the clock's); when the first thing and the
// first frame were on the screen; the longest the page stood still at a stretch; which system took how much, as
// main.ts builds them; and the functions that took most of it. --calls says how often a function is asked, which
// is the same at every run. --keep writes the whole profile, for the browser's own tools to show. --against opens
// other builds in turns with the first, and says no more than how long each took.
//
// What it cannot say is a phone's time: --slower has Chrome slow the program down, and the phone's own
// is on its screen in the measuring page (tools/phone). By software (unless --on-the-card) the picture is a
// small one, and when things are on the screen says nothing.

import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { chromium, type CDPSession } from '@playwright/test';
import { BY_SOFTWARE, listFrom, ON_THE_CARD, PAGE_OPTION } from './island-page.ts';

const PHONE = {
  viewport: { width: 412, height: 860 },
  deviceScaleFactor: 2.625,
  isMobile: true,
  hasTouch: true,
};
/** By software the picture is small: how large it is changes nothing that the program does. */
const SMALL = { viewport: { width: 64, height: 64 } };
const MICROSECONDS_A_SAMPLE = 500;
const ISLAND_THERE_WITHIN = 240_000;

const { values } = parseArgs({
  options: {
    page: PAGE_OPTION,
    runs: { type: 'string', default: '3' },
    slower: { type: 'string', default: '1' },
    top: { type: 'string', default: '25' },
    calls: { type: 'string' },
    against: { type: 'string' },
    keep: { type: 'string' },
    'on-the-card': { type: 'boolean', default: false },
  },
});

const isOnTheCard = values['on-the-card'];
const CLOUD_PICTURE_BY_SOFTWARE = 1024;

interface Moments {
  /** Milliseconds from the opening. */
  firstOnScreen: number;
  islandThere: number;
  firstFrame: number;
  /** The times the page stood still for longer than a twentieth of a second: when, and for how long. */
  stoodStill: [from: number, milliseconds: number][];
}

/** Runs in the page before anything else: notes when things happen. */
function noteMoments(): void {
  const stoodStill: Moments['stoodStill'] = [];
  new PerformanceObserver((list) => {
    for (const { startTime, duration } of list.getEntries()) stoodStill.push([startTime, duration]);
  }).observe({ type: 'longtask', buffered: true });
  const moments: Partial<Moments> = { stoodStill };
  (window as unknown as { __moments: Partial<Moments> }).__moments = moments;
  const usual = window.requestAnimationFrame.bind(window);
  let drawn = 0;
  window.requestAnimationFrame = (callback) =>
    usual((time) => {
      callback(time);
      if (drawn++ === 0) {
        moments.islandThere = performance.now();
        // (the picture is on the screen once the next frame begins)
        usual(() => {
          moments.firstFrame = performance.now();
          moments.firstOnScreen =
            performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? NaN;
        });
      }
    });
}

async function openEmpty() {
  const browser = await chromium.launch(isOnTheCard ? ON_THE_CARD : BY_SOFTWARE);
  const page = await browser.newPage(isOnTheCard ? PHONE : SMALL);
  await page.addInitScript(noteMoments);
  if (!isOnTheCard) {
    await page.addInitScript((width) => {
      window.__cloudPictureWidth = width;
    }, CLOUD_PICTURE_BY_SOFTWARE);
  }
  return { browser, page };
}

async function processorTime(session: CDPSession): Promise<number> {
  const { metrics } = await session.send('Performance.getMetrics');
  return 1000 * (metrics.find(({ name }) => name === 'ThreadTime')?.value ?? NaN);
}

type Profile = Awaited<ReturnType<typeof readProfile>>;
async function readProfile(session: CDPSession) {
  const { profile } = await session.send('Profiler.stop');
  return profile;
}

interface Opening {
  moments: Moments;
  processor: number;
  profile: Profile;
}

async function open(file: string): Promise<Opening> {
  const { browser, page } = await openEmpty();
  const session = await page.context().newCDPSession(page);
  await session.send('Performance.enable');
  await session.send('Emulation.setCPUThrottlingRate', { rate: Number(values.slower) });
  await session.send('Profiler.enable');
  await session.send('Profiler.setSamplingInterval', { interval: MICROSECONDS_A_SAMPLE });
  await session.send('Profiler.start');
  await page.goto(pathToFileURL(path.resolve(file)).href, { waitUntil: 'commit' });
  await page.waitForFunction(
    () => (window as unknown as { __moments: Partial<Moments> }).__moments.firstFrame !== undefined,
    undefined,
    { polling: 100, timeout: ISLAND_THERE_WITHIN },
  );
  const processor = await processorTime(session);
  const profile = await readProfile(session);
  const moments = await page.evaluate(
    () => (window as unknown as { __moments: Moments }).__moments,
  );
  await browser.close();
  return { moments, processor, profile };
}

/** What main.ts calls for all of the sea at once: its parts are told one by one, as main.ts's own are. */
const PUTS_THE_SEA_TOGETHER = 'createSea';

/** Milliseconds by function: its own, and those of the systems main.ts calls, with all they call. */
function whereItWent(profile: Profile) {
  const samples = profile.samples ?? [];
  const steps = profile.timeDeltas ?? [];
  const own = new Map<number, number>();
  samples.forEach((node, i) => own.set(node, (own.get(node) ?? 0) + steps[i] / 1000));
  const callFrames = new Map(profile.nodes.map(({ id, callFrame }) => [id, callFrame]));
  function callFrameOf(id: number) {
    const callFrame = callFrames.get(id);
    if (callFrame === undefined)
      throw new Error('a profile that names a function it does not hold');
    return callFrame;
  }
  const parents = new Map(
    profile.nodes.flatMap(({ id, children }) => (children ?? []).map((child) => [child, id])),
  );
  const isThePages = (id: number) => callFrameOf(id).url.startsWith('file:');
  const byFunction = new Map<string, number>();
  const bySystem = new Map<string, number>();
  for (const [id, time] of own) {
    const { functionName, lineNumber } = callFrameOf(id);
    const name = isThePages(id)
      ? `${functionName === '' ? 'no name' : functionName}, line ${lineNumber + 1}`
      : `[the browser: ${functionName}]`;
    if (functionName === '(idle)') continue;
    byFunction.set(name, (byFunction.get(name) ?? 0) + time);
    // Up to the function that the page's own top level called, or that put the sea together.
    let at: number | undefined = id;
    let system = name;
    while (at !== undefined) {
      const { functionName } = callFrameOf(at);
      if (isThePages(at) && functionName !== '' && functionName !== PUTS_THE_SEA_TOGETHER)
        system = functionName;
      at = parents.get(at);
    }
    bySystem.set(system, (bySystem.get(system) ?? 0) + time);
  }
  return { byFunction, bySystem };
}

function tell(title: string, times: Map<string, number>, count: number): void {
  console.log(title);
  const most = [...times].sort(([, a], [, b]) => b - a).slice(0, count);
  for (const [name, time] of most) console.log(`${time.toFixed(0).padStart(8)} ms  ${name}`);
}

async function countCalls(names: readonly string[]): Promise<void> {
  const { browser, page } = await openEmpty();
  const session = await page.context().newCDPSession(page);
  await session.send('Profiler.enable');
  await session.send('Profiler.startPreciseCoverage', { callCount: true, detailed: false });
  await page.goto(pathToFileURL(path.resolve(values.page)).href, { waitUntil: 'commit' });
  await page.waitForFunction(
    () => (window as unknown as { __moments: Partial<Moments> }).__moments.firstFrame !== undefined,
    undefined,
    { polling: 100, timeout: ISLAND_THERE_WITHIN },
  );
  const { result } = await session.send('Profiler.takePreciseCoverage');
  await browser.close();
  const functions = result.flatMap((script) => script.functions);
  for (const name of names) {
    const calls = functions
      .filter(({ functionName }) => functionName === name)
      .map(({ ranges }) => ranges[0].count);
    console.log(`${name.padEnd(24)} asked ${calls.join(' and ')} times`);
  }
}

async function compare(files: readonly string[]): Promise<void> {
  const openings = files.map((): Opening[] => []);
  for (let i = 0; i < Number(values.runs); i++) {
    for (const [which, file] of files.entries()) openings[which].push(await open(file));
  }
  const fromTheLeast = (times: readonly number[]) =>
    [...times]
      .sort((a, b) => a - b)
      .map(seconds)
      .join(', ');
  for (const [which, file] of files.entries()) {
    console.log(file);
    const worked = openings[which].map(({ processor }) => processor);
    console.log(`  the processor worked, from the least: ${fromTheLeast(worked)} s`);
    if (!isOnTheCard) continue;
    const there = openings[which].map(({ moments }) => moments.firstFrame);
    console.log(`  the island on the screen at: ${fromTheLeast(there)} s`);
  }
}

const seconds = (milliseconds: number) => (milliseconds / 1000).toFixed(2);

if (values.calls !== undefined) {
  await countCalls(listFrom(values.calls));
} else if (values.against !== undefined) {
  await compare([values.page, ...listFrom(values.against)]);
} else {
  const openings: Opening[] = [];
  for (let i = 0; i < Number(values.runs); i++) openings.push(await open(values.page));
  const inOrder = openings.sort((a, b) => a.processor - b.processor);
  const middle = inOrder[Math.floor(inOrder.length / 2)];
  const { moments, processor, profile } = middle;
  console.log(
    `the processor worked ${seconds(processor)} s (each run: ${inOrder.map((each) => seconds(each.processor)).join(', ')})`,
  );
  console.log(
    `on the screen: the first thing at ${seconds(moments.firstOnScreen)} s, the island at ${seconds(moments.firstFrame)} s`,
  );
  const longest = [...moments.stoodStill].sort(([, a], [, b]) => b - a).slice(0, 5);
  console.log(
    `stood still for ${longest.map(([from, still]) => `${seconds(still)} s (from ${seconds(from)})`).join(', ')}`,
  );
  if (values.keep !== undefined) writeFileSync(values.keep, JSON.stringify(profile));
  const { byFunction, bySystem } = whereItWent(profile);
  tell('by system, with all it calls:', bySystem, Number(values.top));
  tell('by function, its own time:', byFunction, Number(values.top));
}
