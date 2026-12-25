import { describeDevice } from './device.ts';
import { drawFlatOut, measureRefresh, playFor } from './frames.ts';
import { openIsland, type Island } from './island-in-frame.ts';
import { AS_IT_IS, CONDITIONS, PLACES } from './places.ts';
import { measurePrices } from './prices.ts';
import { describeStep, LARGER, type Reading, type Run, type Step } from './run.ts';

// Does what a run of the measuring page has to do, step by step, and writes into the run what it
// finds. Where the page may be taken down at any moment, what is about to be done is told first
// (`about`), and what has been found is told after every step (`found`).

export interface Listener {
  about: (words: string, isStop: boolean) => void;
  found: () => void;
}

// The sea at every stop is at the same moment of the groundswell: its waves are 11 s apart, and
// come in sets that repeat after 99.
const FIRST_MOMENT = 50;
const MOMENTS_APART = 99;
// The first frames after the island is opened, uncounted: the weather goes over to what was
// chosen, the browser compiles the program, the graphics card wakes.
const SECONDS_TO_WARM = 6;
const SECONDS_TO_SETTLE = 1.5;
const SECONDS_PLAYED = 5;
const FRAMES_FLAT_OUT = 48;
// Through the minutes played first, the rate is told of so many seconds at a time.
const SECONDS_TOLD_OF = 30;
// (what a stop takes on a phone that plays at 40 frames a second, and an opening)
const SECONDS_A_STOP = 10;
const SECONDS_AN_OPENING = 30;

/** About how long a run will take, or what is left of it. */
export function minutesLeft({ steps, done, minutesFirst, warming }: Run): number {
  const left = steps.slice(done);
  const openings = new Set(left.map(({ opening }) => opening)).size;
  const first = Math.max(0, minutesFirst * 60 - warming.length * SECONDS_TOLD_OF);
  return Math.ceil((left.length * SECONDS_A_STOP + openings * SECONDS_AN_OPENING + first) / 60);
}

const placeNamed = (name: string) => {
  const place = PLACES.find((each) => each.name === name);
  if (place === undefined) throw new Error(`there is no place called ${name}`);
  return place;
};
const conditionNamed = (name: string) => {
  const condition = [AS_IT_IS, ...CONDITIONS].find((each) => each.name === name);
  if (condition === undefined) throw new Error(`there is no condition called ${name}`);
  return condition;
};

/** Measures one stop, the `nth` since the island was opened. */
async function stop(
  island: Island,
  step: Step,
  nth: number,
  refresh: number,
): Promise<Omit<Reading, 'at'>> {
  const condition = conditionNamed(step.condition);
  const missing = island.set(condition, true);
  island.goTo(placeNamed(step.place), FIRST_MOMENT + MOMENTS_APART * nth);
  const played = await playFor(island, SECONDS_TO_SETTLE, SECONDS_PLAYED, refresh);
  const { draws, triangles } = island.countFrame();
  const flatOut = await drawFlatOut(island, FRAMES_FLAT_OUT);
  let flatOutLarger = null;
  if (condition === AS_IT_IS) {
    island.drawLarger(LARGER);
    flatOutLarger = await drawFlatOut(island, FRAMES_FLAT_OUT);
    island.drawLarger(1);
  }
  island.set(condition, false);
  if (island.isContextLost) throw new Error('the graphics context was lost');
  return { ...step, draws, triangles, played, flatOut, flatOutLarger, missing };
}

/** Does what is left of a run. Throws where the island cannot be opened or the graphics context goes. */
export async function takeSteps(
  run: Run,
  frame: HTMLIFrameElement,
  { about, found }: Listener,
): Promise<void> {
  const begunAt = performance.now();
  const secondsIn = () => (performance.now() - begunAt) / 1000;
  about('the screen and the graphics card by themselves', false);
  const refresh = (run.refresh ??= await measureRefresh());
  run.prices ??= measurePrices();

  let island: Island | null = null;
  let opening = -1;
  let nth = 0;
  while (run.done < run.steps.length) {
    const step = run.steps[run.done];
    if (island === null || step.opening !== opening) {
      island?.close();
      const build = run.builds[step.build];
      about(`opening ${build.name}`, false);
      island = await openIsland(frame, build.address);
      opening = step.opening;
      nth = 0;
      run.openings.push({
        build: step.build,
        label: island.build,
        milliseconds: island.millisecondsToOpen,
      });
      run.device ??= describeDevice(island.gl);
      island.goTo(placeNamed(run.steps[0].place), FIRST_MOMENT - SECONDS_TO_WARM);
      await playFor(island, SECONDS_TO_WARM, 0.5, refresh);
    }
    while (run.warming.length * SECONDS_TOLD_OF < run.minutesFirst * 60) {
      about('playing first, for the phone to warm', false);
      const at = secondsIn();
      const { rate } = await playFor(island, 0, SECONDS_TOLD_OF, refresh);
      if (island.isContextLost) throw new Error('the graphics context was lost');
      run.warming.push({ at, rate });
      found();
    }
    about(describeStep(run, step), true);
    const at = secondsIn();
    run.readings.push({ at, ...(await stop(island, step, nth, refresh)) });
    nth++;
    run.done++;
    found();
  }
  island?.close();
}
