import { readFileSync } from 'node:fs';
import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { builtPage } from './pages';
import { askTheReferenceInWords } from './reference-answers';
import { referenceViews, type Moment, type ReferenceView } from './reference-views';
import { recordFinding } from './review-records';
import { openScenePage, showMoment } from './scene-page';

// A picture shows what is in front of the camera at one moment; most of the animals are
// somewhere else, or between leaps. This compares the scene itself instead: where every object
// in it is, whether it is shown, and every copy of everything drawn in copies, in the reference
// build and in the working files, at several moments and as time passes. What has moved is
// reported on the review page; only a scene that cannot be watched fails.

// Nothing here looks at a picture, and the software renderer is quicker over a small one.
test.use({ viewport: { width: 64, height: 64 } });

const STEP_MILLISECONDS = 50;
// A frame may be any length of time away from the last, though no animal moves further in it
// than in a twentieth of a second. So a few long frames reach moments many seconds apart.
const LEAP_MILLISECONDS = 2300;

const NOON: Moment = { waveTime: 20, wind: 0.66, cloudCover: 0.45, sun: { dayPhase: 0.5 } };
const MIDNIGHT: Moment = { ...NOON, sun: { dayPhase: 0 } };
/** On the review page this comes before the sound. */
const ORDER = 0;

interface SceneStates {
  /** One line for each object in the scene, at each of the moments looked at. */
  moments: Record<string, string[]>;
  problems: string[];
}

function theView(name: string): ReferenceView {
  const view = referenceViews.find((candidate) => candidate.name === name);
  if (view === undefined) throw new Error(`the ${name} view is gone`);
  return view;
}

function describeScene(): string[] {
  const NEGATIVE_ZERO = 0x80000000;
  const oneNumber = new Float64Array(1);
  const itsTwoWords = new Uint32Array(oneNumber.buffer);
  // A short stand-in for a long list of numbers: lists that differ anywhere give different ones.
  // The scene holds eight million numbers, so each is taken in as whole words, not byte by byte.
  const digest = (numbers: Iterable<number> | null | undefined): string => {
    if (!numbers) return 'none';
    let hash = 0x811c9dc5;
    if (numbers instanceof Float32Array) {
      const words = new Uint32Array(numbers.buffer, numbers.byteOffset, numbers.length);
      for (const word of words) {
        // A turn of exactly nothing can leave -0 where another way round leaves the 0 it equals.
        hash = Math.imul(hash ^ (word === NEGATIVE_ZERO ? 0 : word), 0x01000193);
      }
    } else {
      for (const number of numbers) {
        oneNumber[0] = number + 0;
        for (const word of itsTwoWords) hash = Math.imul(hash ^ word, 0x01000193);
      }
    }
    return (hash >>> 0).toString(16);
  };

  const lines: string[] = [];
  window.__scene.scene.traverse((object) => {
    const { material } = object;
    const parts = [
      `${lines.length}: ${object.type}`,
      object.visible ? 'shown' : 'hidden',
      `placed ${digest(object.matrixWorld.elements)}`,
      `shape ${digest(object.geometry?.attributes.position?.array)}`,
    ];
    if (object.instanceMatrix !== undefined) {
      parts.push(
        `${object.count} copies placed ${digest(object.instanceMatrix.array)}`,
        `coloured ${digest(object.instanceColor?.array)}`,
      );
    }
    if (material?.type !== undefined) {
      parts.push(`${material.type} ${material.color?.getHex().toString(16)} ${material.opacity}`);
    }
    lines.push(parts.join(', '));
  });
  return lines;
}

async function runFrames(page: Page, count: number, millisecondsEach: number): Promise<void> {
  await page.evaluate(
    ([frames, milliseconds]) => {
      window.__runFrames(frames, milliseconds);
    },
    [count, millisecondsEach] as const,
  );
}

// A second
// and a bit of small steps is long enough for most of them to have set off of their own accord.
// The player is then put a step from the first of them, at eye height: near enough that it runs.
// (Each frame costs the software renderer an eighth of a second, however small the picture.)
async function letTheCrabsWalkThenStandBesideOne(page: Page): Promise<void> {
  await page.evaluate(
    ([frames, milliseconds]) => {
      window.__runFrames(frames, milliseconds);
      const places: Float32Array[] = [];
      window.__scene.scene.traverse((object) => {
        // (drawn in one shape near the eye and in another further off)
        const isCrabs = object.name === 'crabs' || object.name === 'crabs from afar';
        if (isCrabs && object.count !== undefined && object.count > 0 && object.instanceMatrix) {
          places.push(object.instanceMatrix.array);
        }
      });
      if (places.length === 0) throw new Error('no crab is near enough to be drawn');

      const x = places[0][12] + 1.5;
      const z = places[0][14];
      window.__cameraPose = [x, window.__scene.groundHeight(x, z) + 1.6, z, 0, 0];
    },
    [24, STEP_MILLISECONDS] as const,
  );
}

async function watchTheScene(context: BrowserContext, file: string): Promise<SceneStates> {
  const { page, problems } = await openScenePage(context, file, true);
  const moments: Record<string, string[]> = {};
  const look = async (name: string) => {
    moments[name] = await page.evaluate(describeScene);
  };

  await showMoment(page, theView('home-clearing'), NOON);
  await look('at the start, by day');

  await runFrames(page, 3, LEAP_MILLISECONDS);
  await look('seven seconds on');

  await showMoment(page, theView('lagoon-beach'), MIDNIGHT);
  await runFrames(page, 3, LEAP_MILLISECONDS);
  await look('at night, by the lagoon');

  await showMoment(page, theView('ocean-shore'), NOON);
  await letTheCrabsWalkThenStandBesideOne(page);
  await look('after a second of small steps');

  await runFrames(page, 6, STEP_MILLISECONDS);
  await look('with the player beside a crab');

  return { moments, problems };
}

// One line for each moment at which anything is not as the reference build has it.
function whatHasMoved(reference: SceneStates, now: SceneStates): string[] {
  return Object.entries(now.moments).flatMap(([name, lines]) => {
    const before = reference.moments[name];
    const moved = lines.filter((line, index) => line !== before[index]).length;
    if (moved === 0 && before.length === lines.length) return [];
    return [`${name}: ${moved} of ${lines.length} objects differ (${before.length} before)`];
  });
}

test('the scene can be watched as time passes', { tag: '@quick' }, async ({ context, browser }) => {
  const now = await watchTheScene(context, builtPage);
  const question = {
    name: 'scene',
    askedBy: readFileSync(import.meta.filename, 'utf8') + JSON.stringify(referenceViews),
  };
  const reference = await askTheReferenceInWords(browser, question, (page) =>
    watchTheScene(context, page),
  );

  recordFinding(
    {
      order: ORDER,
      name: 'the scene',
      shows: 'where every object is at five moments, by day and by night, as animals move',
    },
    reference === null ? null : whatHasMoved(reference, now),
  );
  for (const [name, lines] of Object.entries(now.moments)) {
    expect(lines.length, `objects in the scene ${name}`).toBeGreaterThan(0);
  }
  expect(now.problems, 'problems in the page').toEqual([]);
});
