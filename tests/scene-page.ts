import { pathToFileURL } from 'node:url';
import type { Browser, BrowserContext, Page } from '@playwright/test';
import type { Moment, ReferenceView } from './reference-views';

// The page's own cloud pictures are 4096 wide, which the software renderer takes far too long over.
const CLOUD_PICTURE_WIDTH = 1024;
// The longest step the frame loop accepts before it starts to clip.
const FRAME_MILLISECONDS = 50;
// The first frame sizes the canvas and the second ends the fly-in.
const FRAMES_TO_START = 2;
// Everything is placed and drawn within one frame; the second is slack for anything a frame late.
const FRAMES_PER_MOMENT = 2;

const SCENE_ASKED_EVERY = 50;
// An island that is not there by then will not come. (A tool, unlike a test, would give up after half a
// minute, which a busy machine takes.)
const SCENE_THERE_WITHIN = 240_000;

const CONTROLS = '#title, #cap, #hint, #joy, #snd, #tod, #menu, .frame-rate';

export interface ScenePage {
  page: Page;
  /** Page errors and console errors: a shader that does not compile is one of these. */
  problems: string[];
}

// Two renders of one view are the same to the last pixel only if the page lives through exactly
// the same frames. So the page's clock is replaced by one the tests step: nothing moves between
// steps, and how long the software renderer takes over a frame does not matter.
// The page must take the time from requestAnimationFrame and performance.now and nowhere else.
function installSteppedClock(): void {
  let waitingFrame: FrameRequestCallback | null = null;
  let now = 0;
  window.requestAnimationFrame = (callback) => {
    waitingFrame = callback;
    return 0;
  };
  performance.now = () => now;
  window.__runFrames = (count, millisecondsEach) => {
    for (let i = 0; i < count; i++) {
      const frame = waitingFrame;
      waitingFrame = null;
      now += millisecondsEach;
      frame?.(now);
    }
  };
}

function collectProblems(page: Page): string[] {
  const problems: string[] = [];
  page.on('pageerror', (error) => problems.push(`page error: ${error.message}`));
  page.on('console', (message) => {
    if (message.type() === 'error') problems.push(`console: ${message.text()}`);
  });
  return problems;
}

/**
 * Opens a build of the page. With `holdsEverything` its program makes all there is at once and keeps the
 * pictures and shapes it has sent to the graphics card, for a test that reads them (let-go-once-sent.ts).
 */
export async function openScenePage(
  context: BrowserContext,
  file: string,
  holdsEverything = false,
): Promise<ScenePage> {
  const page = await context.newPage();
  const problems = collectProblems(page);

  await page.addInitScript(installSteppedClock);
  await page.addInitScript(
    ([cloudPictureWidth, holdsEverything]) => {
      window.__isAutomaticQualityOff = true;
      window.__cloudPictureWidth = cloudPictureWidth;
      window.__holdsEverything = holdsEverything;
    },
    [CLOUD_PICTURE_WIDTH, holdsEverything] as const,
  );

  await page.goto(pathToFileURL(file).href);
  // The page reads some pictures before it builds the island (src/world/plants/photographs.ts),
  // so the island may not be there yet. Asked every so many milliseconds: the usual way of asking,
  // at each of the page's frames, would wait for ever, since the stepped clock gives it no frames.
  await page.waitForFunction(() => '__scene' in window, undefined, {
    polling: SCENE_ASKED_EVERY,
    timeout: SCENE_THERE_WITHIN,
  });
  await page.evaluate(
    ([frames, milliseconds]) => {
      window.__scene.endIntro();
      window.__runFrames(frames, milliseconds);
    },
    [FRAMES_TO_START, FRAME_MILLISECONDS] as const,
  );
  return { page, problems };
}

export async function showMoment(page: Page, view: ReferenceView, moment: Moment): Promise<void> {
  await page.evaluate(
    ({ view, moment, frames, milliseconds }) => {
      const hooks = window.__scene;
      const [x, height, z, yaw, pitch] = view.pose;
      const y = view.heightIsAboveGround ? hooks.groundHeight(x, z) + height : height;

      hooks.stopClockAt(moment.waveTime);
      window.__wind = moment.wind;
      window.__cloudCover = moment.cloudCover;
      if ('dayPhase' in moment.sun) hooks.jumpToTimeOfDay(moment.sun.dayPhase);
      else hooks.fixSunHeight(moment.sun.elevation);
      window.__cameraPose = [x, y, z, yaw, pitch];
      hooks.camera.fov = view.fieldOfView;
      hooks.camera.updateProjectionMatrix();

      window.__runFrames(frames, milliseconds);
    },
    { view, moment, frames: FRAMES_PER_MOMENT, milliseconds: FRAME_MILLISECONDS },
  );
}

export async function takePicture(page: Page, view: ReferenceView): Promise<Buffer> {
  // Transitions and animations in the page's style sheet run on the browser's own clock, which
  // the tests do not step; 'disabled' jumps each to its end.
  return page.screenshot({
    animations: 'disabled',
    style: view.showsControls ? undefined : `${CONTROLS} { display: none !important; }`,
    // A picture waits until the software renderer has drawn every frame run before it: on a small
    // shared machine that is the longest wait there is. So it is bounded by the test's own time
    // and by nothing shorter: the wait a test allows for a control (controls.spec.ts) cut it off
    // on GitHub's machines, and failed every run there.
    timeout: 0,
  });
}

export interface DrawnView {
  /** One picture for each of the view's moments, in order. */
  pictures: Buffer[];
  /** What went wrong in the page while it drew the view, or while it opened for it. */
  problems: string[];
}

export interface PageOfViews {
  draw: (view: ReferenceView) => Promise<DrawnView>;
  close: () => Promise<void>;
}

/**
 * One page that draws several views in turn, since opening it takes longer than drawing them. What a page
 * has lived through shows a little in its pictures (the foam left lying on the sea, how far the stars have
 * turned), so a view is always drawn after the same others: asked for one from the middle of the list, the
 * page first goes through those before it.
 */
export function pageOfViews(
  browser: Browser,
  file: string,
  views: readonly ReferenceView[],
): PageOfViews {
  let scene: ScenePage | null = null;
  let viewsShown = 0;

  return {
    async draw(view) {
      const place = views.indexOf(view);
      if (place < viewsShown)
        throw new Error(`${view.name} is not a view this page has yet to show`);
      scene ??= await openScenePage(await browser.newContext(), file);
      const { page, problems } = scene;

      for (const before of views.slice(viewsShown, place)) {
        for (const moment of before.moments) await showMoment(page, before, moment);
      }
      const pictures: Buffer[] = [];
      for (const moment of view.moments) {
        await showMoment(page, view, moment);
        pictures.push(await takePicture(page, view));
      }
      viewsShown = place + 1;
      return { pictures, problems: problems.splice(0) };
    },
    async close() {
      await scene?.page.context().close();
    },
  };
}
