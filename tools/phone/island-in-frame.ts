import { askOnly } from '../../src/core/who-holds-the-frame.ts';
import type { PlaceToMeasure, Condition } from './places.ts';
import { watchTheStart, type StartTimes, type WatchedWindow } from './watch-the-start.ts';

// A build of the island opened in a frame of the measuring page, with its clock in our hands: the
// page asks for its frames through `requestAnimationFrame` and takes the time from
// `performance.now`, and nowhere else, which the tests step it by too (tests/scene-page.ts). So any
// build can be measured as it is, an old one as well as today's, and two of them live through the
// same seconds of the same sea.

/** What the script put into the island's page gives us (`takeTheClock`). */
interface HeldClock {
  /** Draws the page's next frame, so many milliseconds after its last, and gives what the program spent on it. */
  drawFrame(millisecondsOn: number): number;
  /** Whether the page has asked for a frame: it does once the island is built. */
  hasFrameToDraw(): boolean;
}

interface Uniform {
  value: number;
}

/** As much of the island's page as is asked of it (src/core/test-hooks.ts). */
interface IslandWindow extends WatchedWindow {
  document: Document;
  addEventListener: Window['addEventListener'];
  __clock: HeldClock;
  __isAutomaticQualityOff?: boolean;
  __cameraPose?: [x: number, y: number, z: number, yaw: number, pitch: number];
  __wind?: number;
  __cloudCover?: number;
  __scene?: {
    endIntro(): void;
    jumpToTimeOfDay(dayPhase: number): void;
    groundHeight(x: number, z: number): number;
    waveHeight(x: number, z: number, waveTime: number): number;
    scene: { traverse(visit: (object: { material?: unknown }) => void): void };
    renderer: {
      getContext(): WebGL2RenderingContext;
      resetState(): void;
      getPixelRatio(): number;
      setPixelRatio(ratio: number): void;
      info: { autoReset: boolean; reset(): void; render: { calls: number; triangles: number } };
    };
  };
}

interface Counts {
  draws: number;
  triangles: number;
}

export interface Island {
  readonly gl: WebGL2RenderingContext;
  /** How long the page took from being asked for to its first frame drawn. */
  readonly millisecondsToOpen: number;
  /** What it waited for meanwhile. */
  readonly start: StartTimes;
  /** What the page says of itself in its corner: which build it is. */
  readonly build: string;
  readonly isContextLost: boolean;
  /** Draws a frame, so many milliseconds after the last, and gives what the program spent on it. */
  drawFrame(millisecondsOn: number): number;
  /** Puts the eye at a place, at a moment on the waves' clock. */
  goTo(place: PlaceToMeasure, waveTime: number): void;
  /** Draws so many times the page's own dots each way. */
  drawLarger(times: number): void;
  /** What a whole frame draws, the picture under the sea with it: the middle one of a few, for now and then the shadows are drawn afresh. */
  countFrame(): Counts;
  /** Puts a condition on or takes it off again; says which switches the build does not have. */
  set(condition: Condition, isOn: boolean): string[];
  close(): void;
}

const DAY_PHASE = 0.42;
// The usual breeze, about 20 km/h, and a few clouds: the same at every stop and in every build.
const WIND = 0.66;
const CLOUD_COVER = 0.45;
const LONG_PRESS_MILLISECONDS = 1600;
const STEP = 1000 / 60;
const FRAMES_COUNTED = 5;
// A phone on the home network fetches the working files one by one; and the island is some seconds in the building.
const LONGEST_WAIT_TO_OPEN = 120_000;

const pause = (milliseconds: number) => new Promise((resolve) => setTimeout(resolve, milliseconds));

/**
 * Runs in the island's page before anything of its own. (It is put there as text: it may use
 * nothing from outside itself.)
 */
function takeTheClock(): void {
  const page = window as unknown as IslandWindow;
  const trueNow = performance.now.bind(performance);
  let waiting: FrameRequestCallback | null = null;
  // (till the first frame the page's time is the true time: it times its own building)
  let pagesTime: number | null = null;
  let begunAt = 0;
  window.requestAnimationFrame = (callback) => {
    waiting = callback;
    return 1;
  };
  performance.now = () => (pagesTime === null ? trueNow() : pagesTime + trueNow() - begunAt);
  page.__isAutomaticQualityOff = true;
  page.__clock = {
    hasFrameToDraw: () => waiting !== null,
    drawFrame(millisecondsOn) {
      const frame = waiting;
      waiting = null;
      begunAt = trueNow();
      pagesTime = (pagesTime ?? begunAt) + millisecondsOn;
      frame?.(pagesTime);
      return trueNow() - begunAt;
    },
  };
}

/** The page at an address, with our script before its own and none of the dev server's. */
async function pageWithOurClock(address: string): Promise<string> {
  const answer = await fetch(address, { cache: 'no-store' });
  if (!answer.ok) throw new Error(`${address} answered ${answer.status}`);
  const page = await answer.text();
  const head = page.indexOf('<head>');
  if (head < 0) throw new Error(`${address} is no page`);
  const from = head + '<head>'.length;
  return [
    page.slice(0, from),
    `<base href="${address}"><script>(${watchTheStart.toString()})();(${takeTheClock.toString()})()</script>`,
    // (the dev server's own script would load the page again whenever a file is saved)
    page.slice(from).replace(/<script type="module" src="\/@vite\/client"><\/script>/, ''),
  ].join('');
}

/** The number every shader of the island's shares under a name, as the program writes it. */
function sharedUniform(page: IslandWindow, name: string): Uniform {
  let found: Uniform | undefined;
  page.__scene?.scene.traverse(({ material }) => {
    const { uniforms } = (material ?? {}) as { uniforms?: Record<string, Uniform | undefined> };
    found ??= uniforms?.[name];
  });
  if (found === undefined) throw new Error(`no shader of this build has ${name}`);
  return found;
}

export async function openIsland(frame: HTMLIFrameElement, address: string): Promise<Island> {
  const askedAt = performance.now();
  frame.srcdoc = await pageWithOurClock(new URL(address, location.href).href);
  await new Promise((resolve) => {
    frame.addEventListener('load', resolve, { once: true });
  });
  const page = frame.contentWindow as unknown as IslandWindow;
  const { document } = page;
  const problems: string[] = [];
  page.addEventListener('error', ({ message }) => problems.push(message));
  page.addEventListener('unhandledrejection', ({ reason }) => problems.push(String(reason)));
  // (it draws its first frame once it is built, and builds nothing before it has read its pictures)
  while (page.__scene === undefined || !page.__clock.hasFrameToDraw()) {
    const problem = problems.at(0);
    if (problem !== undefined) throw new Error(problem);
    const pagesError = document.getElementById('err');
    if (pagesError?.style.display === 'flex') throw new Error(pagesError.textContent);
    if (performance.now() - askedAt > LONGEST_WAIT_TO_OPEN) throw new Error('it did not open');
    await pause(50);
  }
  const { __clock: clock, __scene: scene } = page;
  const { renderer } = scene;
  scene.endIntro();
  page.__wind = WIND;
  page.__cloudCover = CLOUD_COVER;
  clock.drawFrame(STEP);
  clock.drawFrame(STEP);
  const uTime = sharedUniform(page, 'uTime');
  const gl = renderer.getContext();
  const ownRatio = renderer.getPixelRatio();
  const millisecondsToOpen = performance.now() - askedAt;
  // (a stretch it stood still for is told of once it is over)
  await pause(50);
  const start = { ...page.__start };

  let at: PlaceToMeasure | null = null;
  function drawFrame(millisecondsOn: number): number {
    if (at !== null) {
      const { x, z, yaw, pitch, height, over } = at;
      const surface =
        over === 'ground' ? scene.groundHeight(x, z) : scene.waveHeight(x, z, uTime.value);
      page.__cameraPose = [x, surface + height, z, yaw, pitch];
    }
    return clock.drawFrame(millisecondsOn);
  }

  /** The corner button, held: it opens the debug panel, and shuts it again. */
  async function holdCornerButton(): Promise<void> {
    const button = document.getElementById('tod');
    button?.dispatchEvent(new PointerEvent('pointerdown'));
    await pause(LONG_PRESS_MILLISECONDS);
    button?.dispatchEvent(new PointerEvent('pointerup'));
  }
  // (once opened the panel is there, though shut, and its switches can be pressed)
  await holdCornerButton();
  await holdCornerButton();
  const buttonNamed = (label: string) =>
    [...document.querySelectorAll('button')].find(({ textContent }) => textContent === label);
  const style = document.createElement('style');
  document.head.append(style);
  let askAllAgain: (() => void) | null = null;

  return {
    gl,
    millisecondsToOpen,
    start,
    build: document.querySelector('.build-label')?.textContent ?? 'an unnamed build',
    get isContextLost() {
      return gl.isContextLost();
    },
    drawFrame,

    goTo(place, waveTime) {
      at = place;
      scene.jumpToTimeOfDay(DAY_PHASE);
      drawFrame(Math.max(STEP, (waveTime - uTime.value) * 1000));
    },

    drawLarger(times) {
      renderer.setPixelRatio(ownRatio * times);
    },

    countFrame() {
      const counted: Counts[] = [];
      renderer.info.autoReset = false;
      while (counted.length < FRAMES_COUNTED) {
        renderer.info.reset();
        drawFrame(STEP);
        counted.push({
          draws: renderer.info.render.calls,
          triangles: renderer.info.render.triangles,
        });
      }
      renderer.info.autoReset = true;
      counted.sort((a, b) => a.triangles - b.triangles);
      return counted[Math.floor(FRAMES_COUNTED / 2)];
    },

    set(condition, isOn) {
      style.textContent = isOn ? (condition.style ?? '') : '';
      askAllAgain?.();
      askAllAgain =
        isOn && condition.asksOnly !== undefined ? askOnly(condition.asksOnly, renderer) : null;
      const missing: string[] = [];
      for (const label of condition.switches ?? []) {
        const button = buttonNamed(label);
        if (button === undefined) missing.push(label);
        else button.click();
      }
      return missing;
    },

    close() {
      frame.srcdoc = '';
    },
  };
}
