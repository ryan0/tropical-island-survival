// What the tools that open the island share: which build they open, in which browser and at what size; and the spots
// and the moment that frames are counted and timed from.

import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { chromium, type BrowserContext, type LaunchOptions, type Page } from '@playwright/test';
import playwrightConfig from '../../playwright.config.ts';
import { builtPage } from '../../tests/pages.ts';
import type { Moment, ReferenceView } from '../../tests/reference-views.ts';
import { openScenePage, showMoment, takePicture, type ScenePage } from '../../tests/scene-page.ts';

/** As the tests draw: by a program, which any machine can run and which always draws the same. */
export const BY_SOFTWARE = playwrightConfig.use?.launchOptions;

/**
 * This machine's own graphics card, which the test browser reaches too, asked rightly. And with the samples of a
 * canvas's dots in Chrome's keeping (the last): left in the driver's, as they otherwise are, an edge's were lost in one frame
 * in thirteen, and one build did not agree with itself (src/core/lost-samples.ts).
 */
export const ON_THE_CARD: LaunchOptions = {
  args: [
    '--use-gl=angle',
    '--use-angle=gl-egl',
    '--ignore-gpu-blocklist',
    '--enable-gpu',
    '--webgl-antialiasing-mode=explicit',
  ],
};

/** The option --page: the working files' page (after `npm run build`), unless another is named. */
export const PAGE_OPTION = { type: 'string', default: builtPage } as const;

export interface Size {
  width: number;
  height: number;
}

/** A size as the options write it: 1280x720. */
export function sizeFrom(written: string): Size {
  const [width, height] = written.split('x').map(Number);
  if (!(width > 0 && height > 0)) {
    throw new Error(`a size is dots across by dots down, as 1280x720, and not '${written}'`);
  }
  return { width, height };
}

/** A list as the options write it: "one thing, another". */
export function listFrom(written: string | undefined): string[] {
  return written?.split(',').map((each) => each.trim()) ?? [];
}

export interface OpenIsland extends ScenePage {
  context: BrowserContext;
  /** Closes the browser, and says what went wrong in the page, if anything did: the tool then fails. */
  close: () => Promise<void>;
}

/** Opens a build of the island, in a browser of its own. (`holdsEverything`: tests/scene-page.ts.) */
export async function openIsland(
  file: string,
  size: Size,
  launchOptions: LaunchOptions | undefined = BY_SOFTWARE,
  holdsEverything = false,
): Promise<OpenIsland> {
  const browser = await chromium.launch(launchOptions);
  const context = await browser.newContext({ viewport: size });
  const { page, problems } = await openScenePage(context, path.resolve(file), holdsEverything);
  return {
    page,
    problems,
    context,
    async close() {
      await browser.close();
      if (problems.length === 0) return;
      console.error(problems.join('\n'));
      process.exitCode = 1;
    },
  };
}

/** Shows a view as it is at a moment, and keeps the picture. */
export async function drawTo(
  file: string,
  page: Page,
  view: ReferenceView,
  moment: Moment = view.moments[0],
): Promise<void> {
  await showMoment(page, view, moment);
  writeFileSync(file, await takePicture(page, view));
}

/** The height of the ground at a spot, or of the sea where that is higher. */
export function standingHeight(page: Page, x: number, z: number): Promise<number> {
  return page.evaluate(([atX, atZ]) => Math.max(0, window.__scene.groundHeight(atX, atZ)), [
    x,
    z,
  ] as const);
}

/** The usual breeze at noon, with little cloud: what frames are counted at. */
export const USUAL_MOMENT: Moment = {
  waveTime: 20,
  wind: 0.66,
  cloudCover: 0.2,
  sun: { dayPhase: 0.5 },
};

/** A spot to count or time a frame from, as the tools are given them in JSON. */
export interface Spot {
  name: string;
  /** x, y, z, yaw, pitch, as a reference view's. */
  pose: ReferenceView['pose'];
  /** Whether its y is a height above the ground. */
  aboveGround?: boolean;
  fieldOfView?: number;
}

export function spotsFrom(json: string): Spot[] {
  return JSON.parse(json) as Spot[];
}

/** A pose as the options write it: "7.2,1.7,154.6,0,-0.25". */
export function poseFrom(written: string): Spot['pose'] {
  const [x, y, z, yaw, pitch, ...more] = written.split(',').map(Number);
  if ([x, y, z, yaw, pitch].some((each) => !Number.isFinite(each)) || more.length > 0) {
    throw new Error(`a pose is five numbers, x,y,z,yaw,pitch, and not '${written}'`);
  }
  return [x, y, z, yaw, pitch];
}

/** The view from a spot, at one moment. */
export function viewFrom(spot: Spot, moment: Moment = USUAL_MOMENT): ReferenceView {
  return {
    name: spot.name,
    shows: 'a spot that a frame is counted or timed from',
    pose: spot.pose,
    heightIsAboveGround: spot.aboveGround ?? false,
    fieldOfView: spot.fieldOfView ?? 60,
    moments: [moment],
  };
}
