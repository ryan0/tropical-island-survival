import { findBuilds } from './builds.ts';
import { keepScreenLit } from './keep-awake.ts';
import { keep, lastRunKept, send } from './kept-run.ts';
import { CONDITIONS, PLACES, PLACES_COMPARED, WHO_HOLDS_THE_FRAME } from './places.ts';
import { describeRun } from './run-in-words.ts';
import { describeStep, stepsForOne, stepsForTwo, type BuildToMeasure, type Run } from './run.ts';
import { minutesLeft, takeSteps } from './take-steps.ts';

// A page for the phone, opened by one address and run by one tap: it flies the island to the
// places that matter, measures the frames at each (frames.ts), and hands what it found to the
// computer. README.md says how it is used; this file is its buttons and its words.
//
// `?go` starts it without the tap, with what is ticked: `builds`, `places` and `conditions` say
// what is, each a list with bars between its names ("shore, looking out|the grove"); `first` is
// the minutes to play before anything is measured, and `notes` is told with the results.

const MINUTES_FIRST = 5;
const CONDITIONS_NOT_TICKED = ['wave mesh in one colour', 'foam stands still', 'no shadows'];
const ALL_PLACES = PLACES.map(({ name }) => name);
const USUAL_CONDITIONS = CONDITIONS.map(({ name }) => name).filter(
  (name) => !CONDITIONS_NOT_TICKED.includes(name),
);

function element(id: string): HTMLElement {
  const found = document.getElementById(id);
  if (found === null) throw new Error(`the page has no #${id}`);
  return found;
}
const field = (id: string) => element(id) as HTMLInputElement;
const asked = new URLSearchParams(location.search);
const askedFor = (what: string) => asked.get(what)?.split('|') ?? null;
const frame = element('island') as HTMLIFrameElement;
const builds = await findBuilds();

/** A box to tick for each choice. */
function offer(
  into: HTMLElement,
  choices: readonly { name: string; value: string }[],
  ticked: readonly string[],
): void {
  for (const { name, value } of choices) {
    const label = document.createElement('label');
    const box = document.createElement('input');
    box.type = 'checkbox';
    box.value = value;
    box.checked = ticked.includes(value);
    label.append(box, ` ${name}`);
    into.append(label);
  }
}
const tickedIn = (box: HTMLElement) =>
  [...box.querySelectorAll('input')].filter(({ checked }) => checked).map(({ value }) => value);

function buildsTicked(): BuildToMeasure[] {
  const ticked = tickedIn(element('builds'));
  const another = field('address').value.trim();
  const chosen = builds.all.filter(({ address }) => ticked.includes(address));
  // (two at the most)
  return [...chosen, ...(another === '' ? [] : [{ name: another, address: another }])].slice(0, 2);
}

function newRun(
  toMeasure: BuildToMeasure[],
  places: readonly string[],
  conditions: readonly string[],
): Run {
  return {
    id: new Date().toISOString().slice(0, 19).replaceAll(':', '-'),
    begunAt: Date.now(),
    builds: toMeasure,
    steps: toMeasure.length === 2 ? stepsForTwo(places) : stepsForOne(places, conditions),
    done: 0,
    minutesFirst: Number(asked.get('first') ?? (field('first').checked ? MINUTES_FIRST : 0)),
    warming: [],
    openings: [],
    readings: [],
    device: null,
    prices: null,
    refresh: null,
    underWay: null,
    troubles: [],
    notes: askedFor('notes') ?? [],
  };
}

const runComparing = () => newRun([builds.before ?? builds.now, builds.now], PLACES_COMPARED, []);
const runOfOne = () => newRun([builds.now], ALL_PLACES, USUAL_CONDITIONS);
// (each twice, some way apart: one disturbed reading would name the wrong one)
const runAskingWhoHoldsIt = () =>
  newRun(
    [builds.now],
    ALL_PLACES.slice(0, 1),
    [...WHO_HOLDS_THE_FRAME, ...WHO_HOLDS_THE_FRAME].map(({ name }) => name),
  );
const runChosen = () =>
  newRun(buildsTicked(), tickedIn(element('places')), tickedIn(element('conditions')));

function showWhatIsUnderWay(run: Run, words: string, isStop: boolean): void {
  const line = element('under-way');
  line.hidden = false;
  // (for whoever follows the run from a computer: over-cable.ts)
  line.dataset.isStop = isStop ? 'yes' : 'no';
  line.textContent = `${run.done + 1} of ${run.steps.length} · ${words} · about ${minutesLeft(run)} min left · do not touch`;
}

async function showFound(run: Run, howItEnded: string): Promise<void> {
  element('before').hidden = true;
  element('under-way').hidden = true;
  frame.hidden = true;
  element('after').hidden = false;
  element('found').textContent = describeRun(run);
  const file = await send(run);
  element('where-it-went').textContent =
    file === null
      ? 'There is no computer listening: copy the results and send them.'
      : `The computer has them, in ${file}.`;
  element('how-it-ended').textContent = howItEnded;
}

async function measure(run: Run): Promise<void> {
  element('before').hidden = true;
  frame.hidden = false;
  await keepScreenLit(element('awake') as HTMLVideoElement);
  try {
    await takeSteps(run, frame, {
      about(words, isStop) {
        run.underWay = words;
        keep(run);
        showWhatIsUnderWay(run, words, isStop);
      },
      found() {
        keep(run);
        // (not waited for: a slow network is not to be measured)
        void send(run);
      },
    });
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

/** If the last run neither finished nor was given up: what it had found is sent, and it can be gone on with. */
function offerToGoOn(): void {
  const last = lastRunKept();
  const underWay = last?.underWay ?? null;
  if (last === null || underWay === null) return;
  // (one that stopped by itself has said why; the other was taken down with its page)
  if (!last.troubles.some((trouble) => trouble.includes(underWay)))
    last.troubles.push(`at "${underWay}": the page ended`);
  element('last').textContent =
    `The last run ended before it was done, at "${underWay}". What it had measured is kept.`;
  const goOn = element('go-on');
  goOn.hidden = false;
  goOn.addEventListener('click', () => {
    // (not to be ended by the same stop again)
    if (underWay === describeStep(last, last.steps[last.done])) last.done++;
    void measure(last);
  });
  void send(last);
}

const named = (name: string) => ({ name, value: name });
const buildsAsked = askedFor('builds');
offer(
  element('builds'),
  builds.all.map(({ name, address }) => ({ name, value: address })),
  buildsAsked ?? [builds.now.address],
);
offer(element('places'), ALL_PLACES.map(named), askedFor('places') ?? ALL_PLACES);
offer(
  element('conditions'),
  CONDITIONS.map(({ name }) => named(name)),
  askedFor('conditions') ?? USUAL_CONDITIONS,
);
// (a build asked for in the page's address need not be one of those offered)
field('address').value =
  buildsAsked?.find((address) => !builds.all.some((build) => build.address === address)) ?? '';

const starts = [
  {
    id: 'compare',
    words: `compare ${builds.now.name} with ${builds.before?.name ?? ''}`,
    runs: runComparing,
  },
  { id: 'one', words: `measure ${builds.now.name}, place by place`, runs: runOfOne },
  { id: 'who', words: 'say who holds the frame', runs: runAskingWhoHoldsIt },
  { id: 'chosen', words: 'measure what is ticked', runs: runChosen },
];
const sayHowLong = () => {
  for (const { id, words, runs } of starts)
    element(id).textContent = `${words} (about ${minutesLeft(runs())} minutes)`;
};
for (const { id, runs } of starts) {
  element(id).addEventListener('click', () => {
    void measure(runs());
  });
}
element('compare').hidden = builds.before === null;
element('before').addEventListener('change', sayHowLong);
sayHowLong();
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
offerToGoOn();
if (asked.has('go')) await measure(runChosen());
