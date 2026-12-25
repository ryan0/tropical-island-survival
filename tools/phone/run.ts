import type { Device } from './device.ts';
import type { FlatOut, Played } from './frames.ts';
import { AS_IT_IS } from './places.ts';
import { PRICES_IN_WORDS, type Prices } from './prices.ts';

// One run of the measuring page: what is to be done, how far it has got, what it has found, and
// that in words. It is plain data, for it is kept between two loads of the page and sent to the
// computer.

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

export interface Opening {
  build: number;
  /** What the page's corner says of it. */
  label: string;
  milliseconds: number;
  /** What of the weather its menu does not have. */
  missing: string[];
}

export interface Run {
  id: string;
  builds: BuildToMeasure[];
  steps: Step[];
  /** How many of the steps are behind it. */
  done: number;
  openings: Opening[];
  readings: Reading[];
  device: Device | null;
  /** What the graphics card charges for each kind of work by itself. */
  prices: Prices | null;
  /** One refresh of the screen, in milliseconds, with nothing drawn. */
  refresh: number | null;
  /** What is being done now. Still there when the page is opened again, it says what ended it. */
  underWay: string | null;
  /** What went wrong, and at what. */
  troubles: string[];
}

export const LARGER = 1.5;

/** The steps for one build: every place, then every condition at the first of them, which is also the last. */
export function stepsForOne(places: readonly string[], conditions: readonly string[]): Step[] {
  const [first] = places;
  const as = (place: string, condition: string): Step => ({
    build: 0,
    opening: 0,
    place,
    condition,
  });
  return [
    ...places.map((place) => as(place, AS_IT_IS.name)),
    ...(conditions.length > 0 ? [as(first, AS_IT_IS.name)] : []),
    ...conditions.map((condition) => as(first, condition)),
    as(first, AS_IT_IS.name),
  ];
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

/** The builds of a comparison, for short. */
const LETTERS = ['A', 'B'];
/** A step's name for a line of the table: a condition's stands under the place it was tried at. */
function shortName(run: Run, { build, place, condition }: Step): string {
  if (condition !== AS_IT_IS.name) return `  ${condition}`;
  return run.builds.length > 1 ? `${LETTERS[build]}: ${place}` : place;
}

const one = (value: number | null) => (value === null ? '-' : value.toFixed(1));
const whole = (value: number) => value.toFixed(0);
const NAME = 30;
const columns = (name: string, cells: string[]) =>
  name.padEnd(NAME) + cells.map((cell) => cell.padStart(7)).join('');
const meanOf = (list: readonly number[]) => list.reduce((sum, each) => sum + each, 0) / list.length;

/** What of a frame goes by the dots, and what does not (ms), from the frames at two sizes. */
export function dotsShare({
  flatOut,
  flatOutLarger,
}: Reading): [dots: number, rest: number] | null {
  if (flatOutLarger === null) return null;
  const dots = (flatOutLarger.frame - flatOut.frame) / (LARGER * LARGER - 1);
  return [dots, flatOut.frame - dots];
}

function readingInCells(reading: Reading): string[] {
  const { played, flatOut } = reading;
  const share = dotsShare(reading);
  return [
    one(played.rate),
    whole(played.late),
    whole(played.oneInTwenty),
    one(played.program),
    one(played.card),
    one(flatOut.frame),
    one(flatOut.program),
    one(share?.[0] ?? null),
    String(reading.draws),
    whole(reading.triangles / 1000),
  ];
}

function describePrices(prices: Prices): string[] {
  return Object.entries(PRICES_IN_WORDS).map(
    ([name, words]) => `${prices[name as keyof Prices].toFixed(2).padStart(9)} ${words}`,
  );
}

const HEADINGS = [
  'a sec',
  'late%',
  '1in20',
  'prog',
  'card',
  'flat',
  'prog',
  'dots',
  'draws',
  'k tri',
];
const WHAT_THEY_SAY = [
  'As played: frames a second; late ones in a hundred; the wait one in twenty is longer than; what the',
  'program spent on a frame; what the card did, where it tells. Flat out, with no ceiling: a whole frame,',
  "the program's share, and what goes by the number of dots. Then draws, and thousands of triangles. All in ms.",
];

function compareTheTwo(run: Run): string[] {
  const names = [...new Set(run.readings.map(({ place }) => place))];
  const middles = (place: string, build: number) =>
    run.readings
      .filter((reading) => reading.place === place && reading.build === build)
      .map((reading) => [reading.flatOut.frame, 1000 / reading.played.rate]);
  return [
    '',
    'B against A (in brackets, how far apart the two goes at one build were)',
    ...names.flatMap((place) => {
      const [before, after] = [middles(place, 0), middles(place, 1)];
      if (before.length === 0 || after.length === 0) return [];
      const compared = (which: 0 | 1) => {
        const was = meanOf(before.map((each) => each[which]));
        const is = meanOf(after.map((each) => each[which]));
        const apart = Math.max(
          ...[before, after].map((goes) => {
            const values = goes.map((each) => each[which]);
            return (100 * (Math.max(...values) - Math.min(...values))) / was;
          }),
        );
        const change = 100 * (is / was - 1);
        return `${change >= 0 ? '+' : ''}${change.toFixed(0)}% (${apart.toFixed(0)}%)`;
      };
      return [`${place.padEnd(NAME)} flat out ${compared(0).padEnd(12)} as played ${compared(1)}`];
    }),
  ];
}

/** The run in words, for a person and for whoever is handed them. */
export function describeRun(run: Run): string {
  const lines = [`PHONE'S FRAMES, ${run.id}`];
  const { device } = run;
  if (device !== null) {
    lines.push(
      device.card,
      device.browser,
      `${device.screen} · ${device.processors} processors, pace ${one(device.processorsPace)} ms · ` +
        `a refresh is ${one(run.refresh)} ms`,
    );
  }
  for (const { build, label, milliseconds, missing } of run.openings) {
    lines.push(
      `${run.builds.length > 1 ? `${LETTERS[build]} is ` : ''}${run.builds[build].name} (${label}): opened in ${(milliseconds / 1000).toFixed(1)} s` +
        (missing.length > 0 ? `; its menu has not ${missing.join(' nor ')}` : ''),
    );
  }
  for (const trouble of run.troubles) lines.push(`TROUBLE: ${trouble}`);
  if (run.underWay !== null) lines.push(`(it was at: ${run.underWay})`);
  lines.push('', columns('', HEADINGS));
  for (const reading of run.readings) {
    lines.push(columns(shortName(run, reading), readingInCells(reading)));
    if (reading.missing.length > 0)
      lines.push(`   (this build has no switch ${reading.missing.join(', ')})`);
    if (reading.played.pauses > 0) lines.push(`   (${reading.played.pauses} pauses left out)`);
  }
  if (run.builds.length === 2) lines.push(...compareTheTwo(run));
  lines.push('', ...WHAT_THEY_SAY);
  if (run.prices !== null) lines.push('', 'What the card charges:', ...describePrices(run.prices));
  return lines.join('\n');
}
