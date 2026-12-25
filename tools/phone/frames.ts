import type { Island } from './island-in-frame.ts';

// Two ways of drawing the island's frames, each with its own question.
//
// *As played*, a frame to each refresh of the screen: what a player gets, everything the browser
// does with the picture afterwards included. But a phone that has time to spare shows 60 and no
// more, and the card's own work is not told apart from the waiting.
//
// *Flat out*, one frame on the heels of another, none of them shown, each waited for by reading
// one dot of it back: what a frame takes of the program and the graphics card together, with no
// ceiling. (The two work side by side when the island is played, and here one after the other: so
// this is more than the wait between two frames as played, and compares builds, places and switches
// rather than foretelling a rate.) Drawn once at the page's own size and once larger, it also says
// how much of a frame goes by the dots, and how much by the corners and the calls.

export interface Played {
  /** Frames a second. */
  rate: number;
  /** Late frames in a hundred: those that missed a refresh of the screen or more. */
  late: number;
  /** The wait for a frame, in milliseconds: the middle one, one in twenty waits longer, and the longest. */
  middle: number;
  oneInTwenty: number;
  longest: number;
  /** What the program spent on a frame, in milliseconds, on average. */
  program: number;
  /** What the graphics card says it spent on a frame, in milliseconds, where the browser tells. */
  card: number | null;
  frames: number;
  /** Waits of a second and more, which are the phone's doing (the page hidden, the screen dark). */
  pauses: number;
}

export interface FlatOut {
  /** The middle frame, start to finish, in milliseconds. */
  frame: number;
  /** The program's share of it. */
  program: number;
  /** A frame at the first quarter and at the third: how far the middle one is to be trusted. */
  quarters: [number, number];
  frames: number;
}

interface CardsTimer {
  TIME_ELAPSED_EXT: number;
  GPU_DISJOINT_EXT: number;
}

const A_PAUSE = 1000;
// (a device so slow that every frame is a pause is let go after so many)
const MOST_PAUSES = 8;
const LATE_FROM_REFRESHES = 1.5;
// The sea moves on by so much between two frames drawn flat out: near what it does on a phone.
const FLAT_OUT_STEP = 25;
// The browser is given a turn every so often, and shows a frame then: the next is not counted.
const LONGEST_WITHOUT_A_TURN = 150;
const LONGEST_FLAT_OUT = 8000;
const TIMERS_WAITING = 4;

const nextRefresh = () => new Promise<number>((resolve) => requestAnimationFrame(resolve));
const ordered = (list: readonly number[]) => [...list].sort((a, b) => a - b);
const partWay = (inOrder: readonly number[], share: number) =>
  inOrder[Math.min(inOrder.length - 1, Math.floor(inOrder.length * share))];
const middleOf = (list: readonly number[]) => partWay(ordered(list), 0.5);
const meanOf = (list: readonly number[]) =>
  list.reduce((sum, each) => sum + each, 0) / Math.max(1, list.length);

/** How long one refresh of the screen takes, with nothing drawn (ms): 60 a second are 16.7. */
export async function measureRefresh(): Promise<number> {
  const waits: number[] = [];
  let last = await nextRefresh();
  while (waits.length < 60) {
    const now = await nextRefresh();
    waits.push(now - last);
    last = now;
  }
  return middleOf(waits);
}

/** Times the graphics card's own work, frame by frame, where the browser allows it. */
function createCardsClock(gl: WebGL2RenderingContext) {
  const timer = gl.getExtension('EXT_disjoint_timer_query_webgl2') as CardsTimer | null;
  const waiting: WebGLQuery[] = [];
  const times: number[] = [];

  function collect(): void {
    if (timer === null) return;
    while (waiting.length > 0) {
      const [query] = waiting;
      if (gl.getQueryParameter(query, gl.QUERY_RESULT_AVAILABLE) !== true) return;
      const isDisturbed = gl.getParameter(timer.GPU_DISJOINT_EXT) === true;
      const nanoseconds = gl.getQueryParameter(query, gl.QUERY_RESULT) as number;
      if (!isDisturbed) times.push(nanoseconds / 1e6);
      gl.deleteQuery(query);
      waiting.shift();
    }
  }

  return {
    time(draw: () => void): void {
      collect();
      if (timer === null || waiting.length >= TIMERS_WAITING) {
        draw();
        return;
      }
      const query = gl.createQuery();
      gl.beginQuery(timer.TIME_ELAPSED_EXT, query);
      draw();
      gl.endQuery(timer.TIME_ELAPSED_EXT);
      waiting.push(query);
    },
    middle: () => (times.length === 0 ? null : middleOf(times)),
  };
}

/** Draws a frame to each refresh for so long, after so long uncounted. */
export async function playFor(
  island: Island,
  secondsBefore: number,
  seconds: number,
  refresh: number,
): Promise<Played> {
  const clock = createCardsClock(island.gl);
  const waits: number[] = [];
  const programs: number[] = [];
  let pauses = 0;
  let last = await nextRefresh();
  let elapsed = 0;
  while (
    elapsed < (secondsBefore + seconds) * 1000 &&
    pauses < MOST_PAUSES &&
    !island.isContextLost
  ) {
    const now = await nextRefresh();
    const wait = now - last;
    last = now;
    if (wait >= A_PAUSE) {
      pauses++;
      continue;
    }
    elapsed += wait;
    if (elapsed <= secondsBefore * 1000) {
      island.drawFrame(wait);
      continue;
    }
    waits.push(wait);
    clock.time(() => {
      programs.push(island.drawFrame(wait));
    });
  }
  const inOrder = ordered(waits);
  const late = waits.filter((wait) => wait > refresh * LATE_FROM_REFRESHES).length;
  return {
    rate: 1000 / meanOf(waits),
    late: (100 * late) / waits.length,
    middle: partWay(inOrder, 0.5),
    oneInTwenty: partWay(inOrder, 0.95),
    longest: inOrder[inOrder.length - 1],
    program: meanOf(programs),
    card: clock.middle(),
    frames: waits.length,
    pauses,
  };
}

/** Waits until the graphics card has drawn all it has been asked for, by asking it for one dot. */
function waitForTheCard(gl: WebGL2RenderingContext, dot: Uint8Array): void {
  const bound = gl.getParameter(gl.READ_FRAMEBUFFER_BINDING) as WebGLFramebuffer | null;
  if (bound !== null) gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
  gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, dot);
  if (bound !== null) gl.bindFramebuffer(gl.READ_FRAMEBUFFER, bound);
}

/** Draws so many frames one after another, each finished before the next is begun. */
export async function drawFlatOut(island: Island, count: number): Promise<FlatOut> {
  const dot = new Uint8Array(4);
  const wholes: number[] = [];
  const programs: number[] = [];
  const begunAt = performance.now();
  while (wholes.length < count && performance.now() - begunAt < LONGEST_FLAT_OUT) {
    await nextRefresh();
    if (island.isContextLost) break;
    const turnBegan = performance.now();
    island.drawFrame(FLAT_OUT_STEP);
    waitForTheCard(island.gl, dot);
    do {
      const frameBegan = performance.now();
      programs.push(island.drawFrame(FLAT_OUT_STEP));
      waitForTheCard(island.gl, dot);
      wholes.push(performance.now() - frameBegan);
    } while (performance.now() - turnBegan < LONGEST_WITHOUT_A_TURN && wholes.length < count);
  }
  const inOrder = ordered(wholes);
  return {
    frame: partWay(inOrder, 0.5),
    program: middleOf(programs),
    quarters: [partWay(inOrder, 0.25), partWay(inOrder, 0.75)],
    frames: wholes.length,
  };
}
