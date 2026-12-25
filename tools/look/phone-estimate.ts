// Guesses the phone's frame from what this machine can count: at the places the phone is measured at,
// how many milliseconds a build's frame would take on the Pixel 10.
//
//   node tools/look/phone-estimate.ts <index.html> [<another index.html> ...]
//   node tools/look/phone-estimate.ts --readings
//
// It is a sum of four things (phones-frame.ts), whose prices are fitted afresh each time to the
// readings kept in phone-readings.ts. --readings shows how near it comes to them, each one guessed from
// all the others. How far to trust it is in docs/research/testing-for-phones.md: **use it to
// see what a frame is made of, and to compare two builds; not in place of a reading.**
//
// It counts on this machine's graphics card, and is not put out by what else is drawing there.

import path from 'node:path';
import { parseArgs } from 'node:util';
import { PLACES } from '../phone/places.ts';
import { READINGS } from './phone-readings.ts';
import { errorOf, estimate, fit, partsOf, readAs } from './phones-frame.ts';
import { whatFramesAsk, type Standing } from './what-a-frame-asks.ts';

// The weather and the moment the measuring page has (tools/phone).
const WEATHER = { wind: 0.66, cloudCover: 0.45, dayPhase: 0.42, at: 50 };

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { readings: { type: 'boolean', default: false } },
});

const cells = (list: readonly (string | number)[]) =>
  list.map((cell) => (typeof cell === 'number' ? cell.toFixed(1) : cell).padStart(8)).join('');
const NAME = 30;

function showReadings(): void {
  console.log(''.padEnd(NAME) + cells(['read', 'guessed', 'off']));
  const errors = READINGS.map((reading) => {
    const prices = fit(READINGS.filter((other) => other !== reading));
    const error = errorOf(prices, reading);
    const guessed = estimate(prices, reading.asked, reading.sharper);
    console.log(
      `${reading.build} ${reading.place}`.padEnd(NAME) +
        cells([readAs(reading), guessed, `${(100 * error).toFixed(0)}%`]),
    );
    return error;
  });
  const usual = Math.sqrt(errors.reduce((sum, error) => sum + error ** 2, 0) / errors.length);
  console.log(`\nusually off by ${(100 * usual).toFixed(0)}% (each guessed from the others)`);
}

async function estimateBuild(file: string): Promise<void> {
  const prices = fit(READINGS);
  const standings: Standing[] = PLACES.map(({ name, x, z, yaw, pitch, height, over }) => ({
    name,
    pose: [x, height, z, yaw, pitch],
    aboveGround: over === 'ground',
    ...WEATHER,
  }));
  const asked = await whatFramesAsk(path.resolve(file), standings);
  console.log(`\n${file} (milliseconds on the phone)`);
  console.log(''.padEnd(NAME) + cells(['whole', 'always', 'draws', 'corners', 'dots']));
  asked.forEach((each, i) => {
    console.log(
      standings[i].name.padEnd(NAME) + cells([estimate(prices, each), ...partsOf(prices, each)]),
    );
  });
}

if (values.readings) showReadings();
else if (positionals.length === 0) throw new Error('say which built page to estimate');
for (const file of positionals) await estimateBuild(file);
