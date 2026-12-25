import { describeDevice } from './device.ts';
import { drawFlatOut, measureRefresh, playFor } from './frames.ts';
import { openIsland, type Island } from './island-in-frame.ts';
import { keepScreenLit } from './keep-awake.ts';
import { keep, lastRunKept, send } from './kept-run.ts';
import { AS_IT_IS, CONDITIONS, PLACES } from './places.ts';
import { measurePrices } from './prices.ts';
import {
  describeRun,
  describeStep,
  LARGER,
  stepsForOne,
  stepsForTwo,
  type BuildToMeasure,
  type Run,
  type Step,
} from './run.ts';

// A page for the phone, opened by one address and run by one tap: it flies the island to the
// places that matter, measures the frames at each (frames.ts), and hands what it found to the
// computer. README.md says how it is used.
//
// `?go` starts it without the tap; `builds`, `places` and `conditions` say what to measure, each a
// list with bars between its names ("shore, looking out|the grove").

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
// (what a step takes on a phone that plays at 40 frames a second, and an opening)
const SECONDS_A_STEP = 10;
const SECONDS_AN_OPENING = 30;
// Every condition of the debug panel's, but for those that say least; the page has them all.
const CONDITIONS_NOT_TICKED = ['wave mesh in one colour', 'foam stands still', 'no shadows'];

function element(id: string): HTMLElement {
  const found = document.getElementById(id);
  if (found === null) throw new Error(`the page has no #${id}`);
  return found;
}
const asked = new URLSearchParams(location.search);
const askedFor = (what: string) => asked.get(what)?.split('|') ?? null;
const island = element('island') as HTMLIFrameElement;
const addressField = element('address') as HTMLInputElement;

/** A tick for each name, those asked for in the page's address ticked, or else those that begin so. */
function offer(into: HTMLElement, names: readonly string[], ticked: readonly string[]): void {
  for (const name of names) {
    const label = document.createElement('label');
    const box = document.createElement('input');
    box.type = 'checkbox';
    box.value = name;
    box.checked = ticked.includes(name);
    label.append(box, ` ${name}`);
    into.append(label);
  }
}
const tickedIn = (box: HTMLElement) =>
  [...box.querySelectorAll('input')].filter(({ checked }) => checked).map(({ value }) => value);

async function buildsOffered(): Promise<BuildToMeasure[]> {
  const beside: BuildToMeasure = { name: 'the island beside this page', address: './' };
  try {
    const answer = await fetch('/phone/builds');
    if (!answer.ok) return [beside];
    return (await answer.json()) as BuildToMeasure[];
  } catch {
    return [beside];
  }
}

function minutesFor(steps: readonly Step[]): number {
  const openings = new Set(steps.map(({ opening }) => opening)).size;
  return Math.ceil((steps.length * SECONDS_A_STEP + openings * SECONDS_AN_OPENING) / 60);
}

function showWhatIsUnderWay(run: Run, words: string): void {
  const left = minutesFor(run.steps.slice(run.done));
  const line = element('under-way');
  line.hidden = false;
  line.textContent = `${run.done + 1} of ${run.steps.length} · ${words} · about ${left} min left · do not touch`;
}

/** Writes down what is about to be done, where the next load finds it. */
function begin(run: Run, words: string): void {
  run.underWay = words;
  keep(run);
  showWhatIsUnderWay(run, words);
}

async function takeStep(
  run: Run,
  step: Step,
  opened: Island,
  nth: number,
  since: number,
): Promise<void> {
  const place = PLACES.find(({ name }) => name === step.place);
  const condition = [AS_IT_IS, ...CONDITIONS].find(({ name }) => name === step.condition);
  if (place === undefined || condition === undefined)
    throw new Error(`there is no ${describeStep(run, step)}`);
  const refresh = run.refresh ?? 1000 / 60;

  const missing = opened.set(condition, true);
  opened.goTo(place, FIRST_MOMENT + MOMENTS_APART * nth);
  const at = (performance.now() - since) / 1000;
  const played = await playFor(opened, SECONDS_TO_SETTLE, SECONDS_PLAYED, refresh);
  const { draws, triangles } = opened.countFrame();
  const flatOut = await drawFlatOut(opened, FRAMES_FLAT_OUT);
  let flatOutLarger = null;
  if (condition === AS_IT_IS && !opened.isContextLost) {
    opened.drawLarger(LARGER);
    flatOutLarger = await drawFlatOut(opened, FRAMES_FLAT_OUT);
    opened.drawLarger(1);
  }
  opened.set(condition, false);
  if (opened.isContextLost) throw new Error('the graphics context was lost');
  run.readings.push({
    ...step,
    at,
    draws,
    triangles,
    played,
    flatOut,
    flatOutLarger,
    missing,
  });
}

/** Does what is left of a run. Throws where the island cannot be opened or the graphics context goes. */
async function takeSteps(run: Run): Promise<void> {
  const since = performance.now();
  let opened: Island | null = null;
  let opening = -1;
  let nth = 0;
  begin(run, 'the screen and the graphics card by themselves');
  run.refresh ??= await measureRefresh();
  run.prices ??= measurePrices();
  while (run.done < run.steps.length) {
    const step = run.steps[run.done];
    if (opened === null || step.opening !== opening) {
      opened?.close();
      const build = run.builds[step.build];
      begin(run, `opening ${build.name}`);
      opened = await openIsland(island, build.address);
      opening = step.opening;
      nth = 0;
      const missing = opened.chooseWeather();
      run.openings.push({
        build: step.build,
        label: opened.build,
        milliseconds: opened.millisecondsToOpen,
        missing,
      });
      run.device ??= describeDevice(opened.gl);
      opened.goTo(PLACES[0], FIRST_MOMENT - SECONDS_TO_WARM);
      await playFor(opened, SECONDS_TO_WARM, 0.5, run.refresh);
    }
    begin(run, describeStep(run, step));
    await takeStep(run, step, opened, nth, since);
    nth++;
    run.done++;
    keep(run);
    // (not waited for: a slow network is not to be measured)
    void send(run);
  }
  opened?.close();
}

async function showFound(run: Run, howItEnded: string): Promise<void> {
  element('before').hidden = true;
  element('under-way').hidden = true;
  island.hidden = true;
  element('after').hidden = false;
  element('how-it-ended').textContent = howItEnded;
  element('found').textContent = describeRun(run);
  const file = await send(run);
  element('where-it-went').textContent =
    file === null
      ? 'There is no computer listening: copy the results and send them.'
      : `The computer has them, in ${file}.`;
  document.title = howItEnded;
}

async function measure(run: Run): Promise<void> {
  element('before').hidden = true;
  island.hidden = false;
  await keepScreenLit(element('awake') as HTMLVideoElement);
  try {
    await takeSteps(run);
    run.underWay = null;
    keep(run);
    await showFound(run, 'Done. Thank you.');
  } catch (error) {
    run.troubles.push(
      `at "${run.underWay ?? 'the start'}": ${error instanceof Error ? error.message : String(error)}`,
    );
    keep(run);
    await showFound(
      run,
      'It stopped. Close Chrome (swipe it away), open this page again, and press "go on with it".',
    );
  }
}

function newRun(builds: BuildToMeasure[]): Run {
  const places = tickedIn(element('places'));
  const conditions = tickedIn(element('conditions'));
  return {
    id: new Date().toISOString().slice(0, 19).replaceAll(':', '-'),
    builds,
    steps: builds.length === 2 ? stepsForTwo(places) : stepsForOne(places, conditions),
    done: 0,
    openings: [],
    readings: [],
    device: null,
    prices: null,
    refresh: null,
    underWay: null,
    troubles: [],
  };
}

const offered = await buildsOffered();
const buildsAsked = askedFor('builds');
offer(
  element('builds'),
  offered.map(({ address }) => address),
  buildsAsked ?? [offered[0].address],
);
for (const label of element('builds').querySelectorAll('label')) {
  const { name } = offered[[...element('builds').children].indexOf(label)];
  label.lastChild?.replaceWith(` ${name}`);
}
offer(
  element('places'),
  PLACES.map(({ name }) => name),
  askedFor('places') ?? PLACES.map(({ name }) => name),
);
offer(
  element('conditions'),
  CONDITIONS.map(({ name }) => name),
  askedFor('conditions') ??
    CONDITIONS.map(({ name }) => name).filter((name) => !CONDITIONS_NOT_TICKED.includes(name)),
);
// (a build asked for in the page's address need not be one of those offered)
addressField.value =
  buildsAsked?.find((address) => !offered.some((build) => build.address === address)) ?? '';

function buildsTicked(): BuildToMeasure[] {
  const ticked = tickedIn(element('builds'));
  const another = addressField.value.trim();
  const builds = offered.filter(({ address }) => ticked.includes(address));
  if (another !== '') builds.push({ name: another, address: another });
  return builds.slice(0, 2);
}

const last = lastRunKept();
if (last !== null && last.underWay !== null) {
  // (it neither finished nor stopped by itself: the page was taken down)
  if (
    last.troubles.length === 0 ||
    !last.troubles.some((trouble) => trouble.includes(last.underWay ?? ''))
  )
    last.troubles.push(`at "${last.underWay}": the page ended`);
  element('last').textContent =
    `The last run ended before it was done, at "${last.underWay}". What it had measured is kept.`;
  const goOn = element('go-on');
  goOn.hidden = false;
  goOn.addEventListener('click', () => {
    // (not to be ended by the same step again)
    if (last.underWay === describeStep(last, last.steps[last.done])) last.done++;
    void measure(last);
  });
  void send(last);
}
const start = element('start');
const sayHowLong = () => {
  start.textContent = `start (about ${minutesFor(newRun(buildsTicked()).steps)} minutes)`;
};
sayHowLong();
element('before').addEventListener('change', sayHowLong);
start.addEventListener('click', () => {
  void measure(newRun(buildsTicked()));
});
element('again').addEventListener('click', () => {
  location.reload();
});
element('copy').addEventListener('click', () => {
  const found = element('found');
  // (a page that came over http is given no clipboard: the words are marked, to be copied by hand)
  const { clipboard } = navigator as { clipboard?: Clipboard };
  if (clipboard === undefined) getSelection()?.selectAllChildren(found);
  else void clipboard.writeText(found.textContent);
});
if (asked.has('go')) await measure(newRun(buildsTicked()));
