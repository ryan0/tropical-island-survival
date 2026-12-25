import type { Device } from './device.ts';
import type { FlatOut, Played } from './frames.ts';
import { AS_IT_IS } from './places.ts';
import type { Prices } from './prices.ts';
import type { StartTimes } from './watch-the-start.ts';

// One run of the measuring page: what is to be done, how far it has got and what it has found. It
// is plain data, for it is kept between two loads of the page and sent to the computer.
// (`run-in-words.ts` tells it.)

export interface BuildToMeasure {
  name: string;
  address: string;
}

/** One stop: a build, at a place, under a condition. */
export interface Step {
  build: number;
  /** Which opening of a build it belongs to: the builds of a comparison are opened in turns. */
  opening: number;
  place: string;
  condition: string;
}

export interface Reading extends Step {
  /** Seconds since the run began: a phone warms as it goes. */
  at: number;
  draws: number;
  triangles: number;
  played: Played;
  flatOut: FlatOut;
  /** The same with the page's dots `LARGER` times as many each way. */
  flatOutLarger: FlatOut | null;
  /** The switches this build does not have. */
  missing: string[];
}

interface Opening {
  build: number;
  /** What the page's corner says of it. */
  label: string;
  milliseconds: number;
  start: StartTimes;
}

export interface Run {
  id: string;
  /** By the clock on the wall (ms): a run gone on with is as old as it is. */
  begunAt: number;
  builds: BuildToMeasure[];
  steps: Step[];
  /** How many of the steps are behind it. */
  done: number;
  /** Minutes the island is played before anything is measured: a warm phone is another phone. */
  minutesFirst: number;
  /** The rate at the first place through those minutes, `at` so many seconds into the run. */
  warming: { at: number; rate: number }[];
  openings: Opening[];
  readings: Reading[];
  device: Device | null;
  /** What the graphics card charges for each kind of work by itself. */
  prices: Prices | null;
  /** The shortest wait between two frames the page is given, in milliseconds, with nothing drawn. */
  refresh: number | null;
  /** What is being done now. Still there when the page is opened again, it says what ended it. */
  underWay: string | null;
  /** What went wrong, and at what. */
  troubles: string[];
  /** What whoever started it has to say of how the phone was set. */
  notes: string[];
}

export const LARGER = 1.5;
// The first place is come back to after so many stops, and at the end: what the phone gives there
// as the minutes pass is what every other figure is to be read beside.
const STOPS_BETWEEN = 4;

/** The steps for one build: every place, then every condition at the first of them. */
export function stepsForOne(places: readonly string[], conditions: readonly string[]): Step[] {
  const [first, ...others] = places;
  const stop = (place: string, condition: string): Step => ({
    build: 0,
    opening: 0,
    place,
    condition,
  });
  const home = stop(first, AS_IT_IS.name);
  const steps = [home];
  const between = [
    ...others.map((place) => stop(place, AS_IT_IS.name)),
    ...conditions.map((condition) => stop(first, condition)),
  ];
  between.forEach((step, nth) => {
    if (nth > 0 && nth % STOPS_BETWEEN === 0) steps.push(home);
    steps.push(step);
  });
  return [...steps, home];
}

/** Two builds in turns, one, the other, the other, the one: so that the phone's warming tells against neither. */
export function stepsForTwo(places: readonly string[]): Step[] {
  return [0, 1, 1, 0].flatMap((build, opening) =>
    places.map((place) => ({ build, opening, place, condition: AS_IT_IS.name })),
  );
}

export function describeStep(run: Run, step: Step): string {
  const build = run.builds.length > 1 ? `${run.builds[step.build].name}: ` : '';
  return `${build}${step.place}${step.condition === AS_IT_IS.name ? '' : `, ${step.condition}`}`;
}

/** What of a frame goes by the dots, and what does not (ms), from the frames at two sizes. */
export function dotsShare({
  flatOut,
  flatOutLarger,
}: Reading): [dots: number, rest: number] | null {
  if (flatOutLarger === null) return null;
  const dots = (flatOutLarger.frame - flatOut.frame) / (LARGER * LARGER - 1);
  return [dots, flatOut.frame - dots];
}
