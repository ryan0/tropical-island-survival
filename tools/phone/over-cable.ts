// Measures the frames of a phone on a cable from this computer, by one command: starts a dev
// server, opens the measuring page (measure.html) in the phone's Chrome, tells how it goes, and
// leaves what was found in phone-readings/.
//
//   node tools/phone/over-cable.ts [--builds "/phone/builds/dist/index.html|/"] [--places "the grove"]
//     [--conditions "no plants|no shadows"] [--first 5] [--past-60] [--pictures] [--trace 5] [--port 9222]
//
// --builds, --places, --conditions and --first (minutes to play before measuring) as in the page's
// own address (measure.ts); two builds are measured in turns. --past-60 takes off Chrome's hold at 60
// frames a second, and asks it for the graphics card's own timer, by starting it afresh with
// switches of its own; it is put back afterwards. For that
// chrome://flags/#enable-command-line-on-non-rooted-devices must be on, on the phone, and the
// phone's Smooth Display. --pictures takes a picture at each stop, as the phone shows it. --trace writes down
// what every process of Chrome's does for so many seconds at the first stop, for
// https://ui.perfetto.dev to show; the writing down slows it, so that stop's figures are not to be
// used. --port speaks to a Chrome that listens there already, a desktop's for one, and leaves the
// cable out of it.

import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { setTimeout as pause } from 'node:timers/promises';
import { parseArgs } from 'node:util';
import { createServer } from 'vite';
import {
  answersAt,
  evaluate,
  openPage,
  pageAt,
  takePicture,
  takeTrace,
  type Wire,
} from './browser-by-wire.ts';
import { NotReady, phoneOnCable, type PhoneOnCable } from './phone-on-cable.ts';
import { READINGS_FOLDER } from './readings-server.ts';

const repository = path.resolve(import.meta.dirname, '../..');
const PAGE = 'tools/phone/measure.html';
const LOOKED_AT_EVERY = 250;
const PAST_60 = [
  '--disable-features=ThrottleMainFrameTo60Hz',
  '--enable-webgl-developer-extensions',
];
const PAST_60_SAID =
  "started by the cable with the hold at 60 asked off, and the card's own timer asked for";

const { values } = parseArgs({
  options: {
    builds: { type: 'string' },
    places: { type: 'string' },
    conditions: { type: 'string' },
    first: { type: 'string' },
    'past-60': { type: 'boolean', default: false },
    pictures: { type: 'boolean', default: false },
    trace: { type: 'string' },
    port: { type: 'string' },
  },
});

const textOf = async (wire: Wire, id: string) =>
  String(await evaluate(wire, `document.getElementById('${id}')?.textContent ?? ''`));
const keptAs = (name: string) => path.join(repository, READINGS_FOLDER, name);

/** What is wanted of a stop, taken in the second and a half before its frames are counted. */
async function keepWhatIsWanted(wire: Wire, stop: number, begunAt: string): Promise<void> {
  await pause(LOOKED_AT_EVERY);
  const name = `${begunAt}-stop-${String(stop).padStart(2, '0')}`;
  if (values.pictures) writeFileSync(keptAs(`${name}.png`), await takePicture(wire));
  if (values.trace !== undefined && stop === 1) {
    writeFileSync(keptAs(`${name}-trace.json`), await takeTrace(wire, Number(values.trace)));
    console.log(
      `${READINGS_FOLDER}/${name}-trace.json: open it at https://ui.perfetto.dev (it has slowed this stop)`,
    );
  }
}

/** Tells how the run goes until it has ended. */
async function follow(wire: Wire): Promise<void> {
  const begunAt = new Date().toISOString().slice(0, 16).replace(':', '-');
  let lastSaid = '';
  let stops = 0;
  for (;;) {
    const ended = await textOf(wire, 'how-it-ended');
    if (ended !== '') {
      console.log(`\n${ended}\n${await textOf(wire, 'where-it-went')}\n`);
      console.log(await textOf(wire, 'found'));
      return;
    }
    const says = await textOf(wire, 'under-way');
    if (says !== lastSaid) {
      lastSaid = says;
      console.log(says);
      if ((await evaluate(wire, `document.getElementById('under-way').dataset.isStop`)) === 'yes')
        await keepWhatIsWanted(wire, ++stops, begunAt);
    }
    await pause(LOOKED_AT_EVERY);
  }
}

async function run(): Promise<void> {
  const cable: PhoneOnCable | null = values.port === undefined ? phoneOnCable() : null;
  if (values.port !== undefined && !(await answersAt(Number(values.port))))
    throw new NotReady(`No Chrome listens at port ${values.port}.`);
  if (cable !== null) console.log(`${cable.model}: ${cable.warmth()}`);
  if (cable === null && values['past-60'])
    throw new NotReady(
      '--past-60 is for a phone: start the Chrome at that port with switches of its own.',
    );

  const server = await createServer({ root: repository, logLevel: 'warn' });
  await server.listen();
  const putChromeBack = values['past-60'] ? cable?.startChromeWith(PAST_60) : undefined;
  const putBack = () => {
    putChromeBack?.();
    cable?.letGo();
  };
  // (stopped by hand, it still puts things back)
  process.once('SIGINT', () => {
    putBack();
    process.exit(130);
  });
  try {
    const { port: serversPort } = server.config.server;
    const base = server.resolvedUrls?.local[0] ?? `http://localhost:${serversPort}/`;
    const asked = new URLSearchParams({ go: '' });
    if (values['past-60']) asked.set('notes', PAST_60_SAID);
    for (const what of ['builds', 'places', 'conditions', 'first'] as const) {
      const list = values[what];
      if (list !== undefined) asked.set(what, list);
    }
    const address = `${base}${PAGE}`;
    let port = Number(values.port);
    if (cable === null) {
      await openPage(port, `${address}?${asked.toString()}`);
    } else {
      cable.bringServer(Number(new URL(base).port));
      cable.open(`${address}?${asked.toString()}`);
      // (Chrome listens once it runs)
      await pause(2000);
      port = cable.chromesPort();
    }
    const wire = await pageAt(port, address);
    await follow(wire);
    wire.close();
    if (cable !== null) console.log(cable.warmth());
  } finally {
    putBack();
    await server.close();
  }
}

try {
  await run();
} catch (error) {
  if (!(error instanceof NotReady)) throw error;
  console.error(error.message);
  process.exitCode = 1;
}
