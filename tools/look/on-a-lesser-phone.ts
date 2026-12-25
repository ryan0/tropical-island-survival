// Opens the page as phones we do not have would, as far as that can be done here, and says what
// they would refuse.
//
//   node tools/look/on-a-lesser-phone.ts [<index.html>] [--phone all] [--slower 4] [--half <folder>] [--on-the-card]
//
// The page is told the limits of the phones named in PHONES (or of one: --phone) and is held to
// them: how many pictures a shader reads, how much its corners hand on, how much it is told, how
// large a picture may be, and what the browser there does not offer. It fails if anything is
// over. It says how much memory the page has the graphics card keep, and how the page takes the
// loss of it.
//
// --slower: the page's own program so many times slower, as Chrome's tools slow it, and how long
// the page then takes to open. (docs/research/testing-for-phones.md says how many times a phone is.)
// --half: every sum of every fragment shader rounded as a half float is, as a card does with what
// is marked mediump; each view as it is and so drawn is put into the folder, side by side. No shader
// asks for that now: it shows which could.
//
// It draws by software, and needs no graphics card; --on-the-card draws by this machine's, in a
// tenth of the time. It cannot say how fast a phone is, nor find a
// fault of a phone's own driver (docs/DEVICE_NOTES.md has three): only the phone can.

import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { chromium, type BrowserContext } from '@playwright/test';
import playwrightConfig from '../../playwright.config.ts';
import { comparePictures } from '../../tests/picture-difference.ts';
import { openScenePage, showMoment, takePicture } from '../../tests/scene-page.ts';
import { referenceViews } from '../../tests/reference-views.ts';
import { halveTheSums } from './half-the-numbers.ts';
import { holdToLimits, measureShaders, type Limits, type Seen } from './lesser-phone.ts';

const repository = path.resolve(import.meta.dirname, '../..');
const PAGE = { width: 412, height: 860 };
const LONGEST_WAIT = 120_000;
const MEGABYTE = 2 ** 20;
const ON_THE_CARD = {
  args: ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu'],
};

// Where each comes from: docs/research/testing-for-phones.md, "What common phones allow".
const PHONES: Record<string, Limits> = {
  'Pixel 10 (PowerVR), from Chrome 160': {
    pictures: 13,
    picturesInCorners: 13,
    handedOn: 15,
    told: 256,
    toldCorners: 256,
    pictureSize: 8192,
    samples: 4,
    extensionsMissing: ['EXT_disjoint_timer_query_webgl2', 'WEBGL_compressed_texture_s3tc'],
  },
  'the least a phone in use reports (Android)': {
    pictures: 16,
    picturesInCorners: 16,
    handedOn: 15,
    told: 256,
    toldCorners: 256,
    pictureSize: 4096,
    samples: 4,
    extensionsMissing: [
      'EXT_disjoint_timer_query_webgl2',
      'OES_texture_float_linear',
      'WEBGL_compressed_texture_s3tc',
    ],
  },
  'an iPhone (Safari)': {
    pictures: 16,
    picturesInCorners: 16,
    handedOn: 30,
    told: 1024,
    toldCorners: 1024,
    pictureSize: 8192,
    samples: 4,
    extensionsMissing: [
      'EXT_disjoint_timer_query_webgl2',
      'OES_texture_float_linear',
      'WEBGL_compressed_texture_s3tc',
    ],
  },
};

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    phone: { type: 'string', default: 'all' },
    slower: { type: 'string' },
    half: { type: 'string' },
    'on-the-card': { type: 'boolean', default: false },
  },
});
const file = path.resolve(positionals.at(0) ?? path.join(repository, 'dist', 'index.html'));

/** What the page asks for that this phone does not give. */
async function askTooMuch(limits: Limits): Promise<string[]> {
  const context = await newContext();
  await context.addInitScript(holdToLimits, limits);
  const { page, problems } = await openScenePage(context, file);
  const shaders = await page.evaluate(measureShaders);
  const seen = await page.evaluate(
    () => (window as unknown as { __seenByPhone: Seen }).__seenByPhone,
  );
  const most = (what: 'pictures' | 'picturesInCorners' | 'handedOn' | 'told' | 'toldCorners') =>
    shaders.reduce((worst, shader) => (shader[what] > worst[what] ? shader : worst));
  const tooMuch = [...problems, ...seen.refused];
  for (const [what, words] of [
    ['pictures', 'pictures read by a fragment shader'],
    ['picturesInCorners', 'pictures read by a corner shader'],
    ['handedOn', 'lots of four handed from corner to dot'],
    ['told', 'lots of four told to a fragment shader'],
    ['toldCorners', 'lots of four told to a corner shader'],
  ] as const) {
    const worst = most(what);
    const line = `${words}: ${worst[what]} of ${limits[what]} (${worst.name})`;
    console.log(`  ${line}`);
    if (worst[what] > limits[what]) tooMuch.push(line);
  }
  console.log(`  the largest picture: ${seen.largestPicture} of ${limits.pictureSize} dots across`);
  const megabytes = (bytes: number) => Math.round(bytes / MEGABYTE);
  console.log(
    `  the card is asked to keep ${megabytes(seen.pictureBytes)} MB of pictures and ${megabytes(seen.cornerBytes)} MB of corners (${megabytes(seen.mostBytes)} MB at the most)`,
  );
  await context.close();
  return tooMuch;
}

/** What the page says once the graphics context is taken from it. */
async function loseTheContext(): Promise<string> {
  const { page } = await openScenePage(await newContext(), file);
  const before = await page.evaluate(() => document.body.innerText);
  await page.evaluate(() => {
    const gl = window.__scene.renderer.getContext();
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  });
  await page.waitForTimeout(500);
  const after = await page.evaluate(() => document.body.innerText);
  const said = after.split('\n').filter((line) => line !== '' && !before.includes(line));
  return said.length === 0 ? 'nothing' : said.join(' / ');
}

async function openSlowed(times: number): Promise<number> {
  const context = await newContext();
  context.on('page', (page) => {
    void context
      .newCDPSession(page)
      .then((session) => session.send('Emulation.setCPUThrottlingRate', { rate: times }));
  });
  const from = Date.now();
  await openScenePage(context, file);
  const took = Date.now() - from;
  await context.close();
  return took;
}

/** Draws the first moment of some views as the page is, and with its sums in halves; keeps the two side by side. */
async function drawInHalves(folder: string): Promise<void> {
  mkdirSync(folder, { recursive: true });
  const views = referenceViews.filter(({ inQuickCheck }) => inQuickCheck);
  const [whole, halves] = await Promise.all(
    [false, true].map(async (inHalves) => {
      const context = await newContext({ width: 420, height: 420 });
      if (inHalves) await context.addInitScript(halveTheSums);
      const { page, problems } = await openScenePage(context, file);
      const pictures: Buffer[] = [];
      for (const view of views) {
        await showMoment(page, view, view.moments[0]);
        pictures.push(await takePicture(page, view));
      }
      for (const problem of problems) console.log(`  ${problem.slice(0, 400)}`);
      await context.close();
      return pictures;
    }),
  );
  views.forEach(({ name }, i) => {
    const { clearlyDifferingPixels, comparedPixels, largestDifference, sideBySide } =
      comparePictures(whole[i], halves[i]);
    writeFileSync(path.join(folder, `${name}.png`), sideBySide);
    const share = (100 * clearlyDifferingPixels) / comparedPixels;
    console.log(
      `${name.padEnd(16)} ${share.toFixed(1)}% of the dots differ clearly, by ${largestDifference} of 255 at the most`,
    );
  });
}

/** A page of its own, which may be a minute in opening. */
async function newContext(viewport = PAGE): Promise<BrowserContext> {
  const context = await browser.newContext({ viewport });
  context.setDefaultTimeout(LONGEST_WAIT);
  return context;
}

const browser = await chromium.launch(
  values['on-the-card'] ? ON_THE_CARD : playwrightConfig.use?.launchOptions,
);
if (values.half !== undefined) {
  await drawInHalves(path.resolve(values.half));
} else if (values.slower !== undefined) {
  for (const times of [1, Number(values.slower)]) {
    const took = await openSlowed(times);
    console.log(`${times} times slower: ${(took / 1000).toFixed(1)} s to open`);
  }
} else {
  const tooMuch: string[] = [];
  for (const [phone, limits] of Object.entries(PHONES)) {
    if (values.phone !== 'all' && !phone.includes(values.phone)) continue;
    console.log(phone);
    tooMuch.push(...(await askTooMuch(limits)).map((line) => `${phone}: ${line}`));
  }
  console.log(`with its graphics context lost, the page says: ${await loseTheContext()}`);
  if (tooMuch.length > 0) {
    console.error(`\nTOO MUCH:\n${tooMuch.join('\n')}`);
    process.exitCode = 1;
  }
}
await browser.close();
