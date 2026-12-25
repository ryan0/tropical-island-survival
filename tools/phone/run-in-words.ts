import type { Device } from './device.ts';
import { AS_IT_IS, WHO_HOLDS_THE_FRAME } from './places.ts';
import { PRICES_IN_WORDS, type Prices } from './prices.ts';
import { dotsShare, type Reading, type Run, type Step } from './run.ts';
import type { StartTimes } from './watch-the-start.ts';

// A run of the measuring page told in words, for a person and for whoever is handed them: on the
// phone's glass, and in the file beside the figures.

/** The builds of a comparison, for short. */
const LETTERS = ['A', 'B'];
const CARDS_TIMER = 'EXT_disjoint_timer_query_webgl2';
// Chrome on Android gives a page no more than 60 frames a second, whatever the screen can show.
const HELD_AT_60_FROM = 15;
const NAME = 30;

/** A step's name for a line of the table: a condition's stands under the place it was tried at. */
function shortName(run: Run, { build, place, condition }: Step): string {
  if (condition !== AS_IT_IS.name) return `  ${condition}`;
  return run.builds.length > 1 ? `${LETTERS[build]}: ${place}` : place;
}

const one = (value: number | null) => (value === null ? '-' : value.toFixed(1));
const whole = (value: number) => value.toFixed(0);
const clock = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
const columns = (name: string, cells: string[]) =>
  name.padEnd(NAME) + cells.map((cell) => cell.padStart(7)).join('');
const meanOf = (list: readonly number[]) => list.reduce((sum, each) => sum + each, 0) / list.length;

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
  '(A figure below nothing is noise, and says how much of it there is.)',
];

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

function table(run: Run): string[] {
  return run.readings.flatMap((reading) => [
    columns(shortName(run, reading), readingInCells(reading)),
    ...(reading.missing.length > 0
      ? [`   (this build has no switch ${reading.missing.join(', ')})`]
      : []),
    ...(reading.played.pauses > 0 ? [`   (pauses left out: ${reading.played.pauses})`] : []),
  ]);
}

/** Whether the graphics card's own timer could be asked, and whether it answered. */
function cardsTimer(run: Run, { extensions }: Device): string {
  if (!extensions.includes(CARDS_TIMER))
    return "the card's own timer is not offered (chrome://flags/#enable-webgl-developer-extensions may give it)";
  return run.readings.some(({ played }) => played.card !== null)
    ? "the card's own timer answers"
    : "the card's own timer is offered, and has not answered";
}

function keepingOfSamples({ losesSamples }: Device): string {
  return losesSamples
    ? 'the canvas LOSES the samples of its smooth edges when the card changes hands: pale threads round the leaves may flicker'
    : 'the canvas keeps the samples of its smooth edges when the card changes hands';
}

function ceiling(refresh: number): string {
  const rate = whole(1000 / refresh);
  return refresh > HELD_AT_60_FROM
    ? `the page is given ${rate} frames a second at most: whatever is quicker than ${one(refresh)} ms shows as that`
    : `the page is given ${rate} frames a second: Chrome's hold at 60 is off`;
}

/** What the first place gave as the minutes passed. */
function overTime(run: Run): string[] {
  const [first] = run.steps;
  const visits = run.readings.filter(
    ({ place, condition }) => place === first.place && condition === AS_IT_IS.name,
  );
  if (visits.length + run.warming.length < 2) return [];
  const build = (nth: number) => (run.builds.length > 1 ? `${LETTERS[nth]} ` : '');
  return [
    '',
    `${first.place}, as the minutes passed (frames a second as played; ms flat out)`,
    ...run.warming.map(({ at, rate }) => `  ${build(0)}${clock(at)}  ${one(rate).padStart(5)}`),
    ...visits.map(
      ({ build: nth, at, played, flatOut }) =>
        `  ${build(nth)}${clock(at)}  ${one(played.rate).padStart(5)}  ${one(flatOut.frame).padStart(5)}`,
    ),
  ];
}

/**
 * The second build beside the first: how much more or less of a thing, and how far a build is from itself.
 * That is told only once both have had two goes: one build's agreeing with itself says nothing of the other's.
 */
function against(before: readonly number[], after: readonly number[]): string {
  if (before.length < 2 || after.length < 2) return 'too few';
  const was = meanOf(before);
  const apart = Math.max(
    ...[before, after].map((goes) => (100 * (Math.max(...goes) - Math.min(...goes))) / was),
  );
  const change = 100 * (meanOf(after) / was - 1);
  return `${change > -0.5 ? '+' : ''}${whole(Math.abs(change) < 0.5 ? 0 : change)}% (${whole(apart)}%)`;
}

function compareTheTwo(run: Run): string[] {
  const places = [...new Set(run.readings.map(({ place }) => place))];
  const lines = places.flatMap((place) => {
    const [before, after] = [0, 1].map((nth) =>
      run.readings.filter((reading) => reading.place === place && reading.build === nth),
    );
    if (before.length === 0 || after.length === 0) return [];
    const compared = (what: (reading: Reading) => number) =>
      against(before.map(what), after.map(what)).padStart(14);
    return [
      place.padEnd(NAME) +
        compared(({ flatOut }) => flatOut.frame) +
        compared(({ played }) => 1000 / played.rate) +
        compared(({ played }) => played.program),
    ];
  });
  return [
    '',
    "B's time for a frame against A's (in brackets, how far apart two goes at one build were:",
    "a difference smaller than that says nothing; 'too few' until both have had two goes)",
    columns('', []) +
      ['flat out', 'as played', 'the program'].map((head) => head.padStart(14)).join(''),
    ...lines,
  ];
}

/**
 * Whose work a frame is: by how much shorter it is with each thing no longer asked of the card. (A driver
 * leaves out a draw of no corners before it has made ready for it: that work is counted with the corners'.
 * Where a condition was measured more than once its shortest frame is taken: what disturbs a phone only adds.)
 */
function whoHoldsTheFrame(run: Run): string[] {
  const measured = WHO_HOLDS_THE_FRAME.map(({ name }) =>
    run.readings.filter(({ condition }) => condition === name),
  );
  if (measured.some((readings) => readings.length === 0)) return [];
  const [whole, oneDot, noCorners, noDraw] = measured.map((readings) =>
    Math.min(...readings.map(({ flatOut }) => flatOut.frame)),
  );
  const line = (what: string, milliseconds: number) =>
    `${one(milliseconds).padStart(7)}  ${whole > 0 ? String(Math.round((100 * milliseconds) / whole)).padStart(3) : '-'}%  ${what}`;
  return [
    '',
    `Who holds the frame, ${measured[0][0].place} (ms of a frame drawn flat out, ${one(whole)}):`,
    line('the card, colouring dots', whole - oneDot),
    line('the card and its driver, by the corners', oneDot - noCorners),
    line('asking for each draw', noCorners - noDraw),
    line('all else the program works out and says', noDraw),
  ];
}

function describePrices(prices: Prices): string[] {
  return [
    '',
    'What the card charges:',
    ...Object.entries(PRICES_IN_WORDS).map(
      ([name, words]) => `${prices[name as keyof Prices].toFixed(3).padStart(9)} ${words}`,
    ),
  ];
}

function describeStart({ stoodStill, forShaders, forReadBacks }: StartTimes): string {
  const [still, shaders, readBacks] = [stoodStill, forShaders, forReadBacks].map((time) =>
    one(time / 1000),
  );
  return `stood still for ${still} s at a stretch, waited ${shaders} s for shaders and ${readBacks} s for pictures read back`;
}

export function describeRun(run: Run): string {
  const { device, prices, refresh } = run;
  return [
    `THE PHONE'S FRAMES, ${run.id}`,
    ...(device === null
      ? []
      : [
          device.card,
          device.browser,
          `${device.screen} · ${device.processors} processors, pace ${one(device.processorsPace)} ms`,
          cardsTimer(run, device),
          keepingOfSamples(device),
        ]),
    ...(refresh === null ? [] : [ceiling(refresh)]),
    ...run.notes,
    ...run.openings.map(
      ({ build, label, milliseconds, start }) =>
        `${run.builds.length > 1 ? `${LETTERS[build]} is ` : ''}${run.builds[build].name} (${label}): ` +
        `opened in ${one(milliseconds / 1000)} s; ${describeStart(start)}`,
    ),
    ...run.troubles.map((trouble) => `TROUBLE: ${trouble}`),
    ...(run.underWay === null ? [] : [`(it was at: ${run.underWay})`]),
    ...(run.builds.length > 1 ? compareTheTwo(run) : []),
    ...overTime(run),
    '',
    columns('', HEADINGS),
    ...table(run),
    '',
    ...WHAT_THEY_SAY,
    ...whoHoldsTheFrame(run),
    ...(prices === null ? [] : describePrices(prices)),
  ].join('\n');
}
