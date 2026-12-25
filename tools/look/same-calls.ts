// Do two builds say the very same to the graphics card? Every call to it is written down with all that it is given,
// numbers, shaders, pictures and shapes alike, from the page's first line through some hundred and thirty frames; and at
// the end, all that has been built. For a change that moves code about and is to change nothing: then nothing differs,
// and no picture need be drawn to know that none has changed. (same-draws.ts goes a longer way and asks less, only what
// is drawn: it is for a change that tells the card something else to the same end.)
//
//   node tools/look/same-calls.ts <before>/index.html [<after>/index.html]
//
// The build's own stamp on the screen is left out. What the calls of the last frame were is kept beside the pictures,
// before and after, for a build that does differ: review/calls-before.txt and calls-after.txt.

import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { chromium } from '@playwright/test';
import type { Scene, WebGLRenderer } from 'three';
import { openScenePage } from '../../tests/scene-page.ts';
import { ON_THE_CARD, PAGE_OPTION } from './island-page.ts';

const PHONE = { width: 412, height: 860 };
const KEPT_IN = 'review';

/** x, y, z, yaw, pitch: on the beach, in the grove, at the reef, under the sea, over the islet, at the lagoon. */
const POSES = [
  [3, 3.4, 168, 0, 0.02],
  [45, 4.4, 140, 0.6, 0.05],
  [-1, 0.3, 243, 0, 0],
  [8, -2, 262, 3.4, -0.3],
  [0, 40, 100, 0, -0.5],
  [0, 2.5, 96, 0, -0.1],
] as const;

declare global {
  interface Window {
    /** All that the card has been told so far, as one number, and how many calls it took. */
    __told: { calls: number; sum: number; written: string[] | null };
  }
}

interface Told {
  /** What was told by the end of each frame, by the frame's name. */
  frames: string[];
  built: string[];
  lastFrame: string[];
}

/** Runs in the page before anything else: every call to the card is added up, and nothing is drawn. */
function addUpWhatTheCardIsTold(): void {
  const card = WebGL2RenderingContext.prototype as unknown as Record<string, unknown>;
  const told: Window['__told'] = { calls: 0, sum: 0x811c9dc5, written: null };
  window.__told = told;
  // (a buffer, a shader or a place in one is known by when it was first met)
  const numbers = new WeakMap<object, number>();
  let met = 0;
  function numberOf(thing: object): number {
    const known = numbers.get(thing);
    if (known !== undefined) return known;
    numbers.set(thing, ++met);
    return met;
  }

  const oneNumber = new Float64Array(1);
  const itsBits = new Uint32Array(oneNumber.buffer);
  function add(whole: number): void {
    told.sum = Math.imul(told.sum ^ whole, 0x01000193) >>> 0;
  }
  function addNumber(value: number): void {
    oneNumber[0] = value;
    add(itsBits[0]);
    add(itsBits[1]);
  }
  function addAll(given: unknown): void {
    if (typeof given === 'number') addNumber(given);
    else if (typeof given === 'string') {
      for (let i = 0; i < given.length; i++) add(given.charCodeAt(i));
    } else if (typeof given !== 'object' || given === null) {
      add(given === true ? 1 : given === false ? 2 : 3);
    } else if (ArrayBuffer.isView(given) || Array.isArray(given)) {
      const list = given as unknown as Iterable<unknown> & ArrayLike<unknown>;
      add(list.length);
      for (const each of list) addAll(each);
    } else add(numberOf(given));
  }
  function inWords(given: unknown): string {
    if (ArrayBuffer.isView(given))
      return `[${Array.from(given as unknown as Iterable<number>)
        .slice(0, 8)
        .join()}]`;
    if (typeof given === 'object' && given !== null) return `#${numberOf(given)}`;
    return typeof given === 'string'
      ? given.slice(0, 60)
      : `${given as number | boolean | null | undefined}`;
  }

  for (const [name, { value }] of Object.entries(Object.getOwnPropertyDescriptors(card))) {
    // (what is asked and not told, and may be asked by the clock's own time)
    if (
      typeof value !== 'function' ||
      name === 'constructor' ||
      /^get(Error|Program|Param)/.test(name)
    )
      continue;
    const own = value as (...given: unknown[]) => unknown;
    const draws = /^draw(Elements|Arrays)/.test(name);
    card[name] = function (this: unknown, ...given: unknown[]): unknown {
      told.calls++;
      addAll(name);
      given.forEach(addAll);
      told.written?.push(`${name} ${given.map(inWords).join(' ')}`);
      if (draws) return undefined;
      // (a query about a sea that was not drawn would say that none of it shows)
      if (name === 'getQueryParameter') return 1;
      return own.apply(this, given);
    };
  }
}

/** Runs in the page: goes through the frames, and says what was told by the end of each. */
function goThroughTheFrames(poses: typeof POSES): Told {
  const told = window.__told;
  const frames = [`the opening: ${told.calls} calls, ${told.sum}`];
  function run(name: string, count: number, milliseconds: number): void {
    for (let i = 1; i <= count; i++) {
      const before = told.calls;
      window.__runFrames(1, milliseconds);
      frames.push(`${name}, frame ${i}: ${told.calls - before} calls, ${told.sum}`);
    }
  }
  run('as played', 40, 16);
  for (const pose of poses) {
    window.__cameraPose = [...pose];
    run(`the eye at ${pose.join(', ')}`, 12, 33);
  }
  window.__cameraPose = undefined;
  run('as played again', 5, 80);
  window.__isClockStopped = true;
  window.__wind = 0.9;
  window.__cloudCover = 0.7;
  run('the clock stopped, in wind and cloud', 4, 16);
  window.__isClockStopped = false;
  run('the clock going on', 10, 16);
  told.written = [];
  run('the last', 1, 16);

  // (tests/scene-hooks.d.ts tells only what the tests ask of them)
  const { scene, renderer } = window.__scene as unknown as {
    scene: Scene;
    renderer: WebGLRenderer;
  };
  const built: string[] = [];
  scene.traverse((thing) => {
    const { id, type, name, renderOrder, layers, visible, castShadow, receiveShadow } = thing;
    built.push(
      [
        `${type} ${id} ${name}: drawn ${renderOrder}, layers ${layers.mask}, shown ${visible}`,
        `shadows ${castShadow} ${receiveShadow}, at ${thing.matrixWorld.elements.join()}`,
      ].join(', '),
    );
  });
  built.push(
    `shaders: ${(renderer.info.programs ?? []).map(({ id, name }) => `${id} ${name}`).join(', ')}`,
  );
  built.push(`on the card: ${JSON.stringify(renderer.info.memory)}`);
  return { frames, built, lastFrame: told.written };
}

async function whatIsToldBy(file: string): Promise<Told> {
  const browser = await chromium.launch(ON_THE_CARD);
  const context = await browser.newContext({ viewport: PHONE });
  await context.addInitScript(addUpWhatTheCardIsTold);
  const { page, problems } = await openScenePage(context, path.resolve(file));
  const told = await page.evaluate(goThroughTheFrames, POSES);
  await browser.close();
  if (problems.length > 0) throw new Error(`${file}: ${problems.join('\n')}`);
  return told;
}

/** Says how many lines differ, and shows the first few of them. */
function compare(what: string, before: readonly string[], after: readonly string[]): boolean {
  const count = Math.max(before.length, after.length);
  const differ = Array.from({ length: count }, (_, i) => i).filter((i) => before[i] !== after[i]);
  console.log(`${what}: ${differ.length} of ${count} differ`);
  for (const i of differ.slice(0, 3)) {
    console.log(`  before: ${(before[i] ?? 'none').slice(0, 300)}`);
    console.log(`  after:  ${(after[i] ?? 'none').slice(0, 300)}`);
  }
  return differ.length === 0;
}

const { positionals } = parseArgs({ allowPositionals: true });
if (positionals.length === 0) throw new Error('name the build to compare with');
const [fileBefore, fileAfter = PAGE_OPTION.default] = positionals;
const before = await whatIsToldBy(fileBefore);
const after = await whatIsToldBy(fileAfter);
const areFramesTheSame = compare(
  'the opening and the frames after it',
  before.frames,
  after.frames,
);
const isBuiltTheSame = compare('what is built', before.built, after.built);
if (!areFramesTheSame || !isBuiltTheSame) {
  mkdirSync(KEPT_IN, { recursive: true });
  writeFileSync(path.join(KEPT_IN, 'calls-before.txt'), before.lastFrame.join('\n'));
  writeFileSync(path.join(KEPT_IN, 'calls-after.txt'), after.lastFrame.join('\n'));
  process.exitCode = 1;
}
