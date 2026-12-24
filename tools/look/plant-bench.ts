// Draws one plant of a kind from the distances a player sees it at, each beside its photograph
// (plant-benches.ts), one sheet a kind:
//
//   node tools/look/plant-bench.ts <folder> [--page <index.html>] [--only hedge,creepers] [--size 900x900]
//
// <folder> gets each view as <bench>-<view>.png and each kind's sheet as <bench>.png. --page is
// the built page to draw (the working files', dist/index.html after `npm run build`, unless
// another is named: a build kept from before a change gives the "before").
//
// The plant drawn is one that stands on the island, among its neighbours and in the island's own
// light: a model alone on a table would show what no player sees. Drawn by the software renderer:
// shape, colour and stills can be trusted; how it moves in the wind cannot be seen here.

import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { chromium } from '@playwright/test';
import playwrightConfig from '../../playwright.config.ts';
import type { ReferenceView } from '../../tests/reference-views.ts';
import { openScenePage, showMoment, takePicture } from '../../tests/scene-page.ts';
import { drawPageToPicture } from './page-picture.ts';
import { plantBenches, type Bench, type BenchView } from './plant-benches.ts';

const repository = path.resolve(import.meta.dirname, '../..');
const PHOTOS = path.join(repository, 'reference-photos');
const MID_AFTERNOON = 0.62;
const DEGREE = Math.PI / 180;
const GAP = 8;

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    page: { type: 'string', default: path.join(repository, 'dist', 'index.html') },
    only: { type: 'string' },
    size: { type: 'string', default: '900x900' },
  },
});
const [width, height] = values.size.split('x').map(Number);
if (!(width > 0 && height > 0)) throw new Error('--size wants dots across by dots down');
if (positionals.length !== 1) throw new Error('say where the pictures are to go');
const [folder] = positionals;
const wanted = values.only?.split(',');
const benches = plantBenches.filter((bench) => wanted?.includes(bench.name) ?? true);
if (benches.length === 0) throw new Error('no bench has any of those names');

interface Specimen {
  x: number;
  y: number;
  z: number;
  /** How many times its model's height it stands. */
  size: number;
  /** How many of its kind there are. */
  ofSoMany: number;
}

/** Runs in the page: the plant of a kind that stands nearest a spot. */
function findSpecimen([kind, nearX, nearZ, lowerThan]: readonly [
  string,
  number,
  number,
  number,
]): Specimen | null {
  // (kept in a list of one or none: what a function passed to `traverse` sets is not followed)
  const nearest: Specimen[] = [];
  let distance = Infinity;
  let ofSoMany = 0;
  const seen = new Set<unknown>();
  window.__scene.scene.traverse((object) => {
    const mesh = object as unknown as {
      isInstancedMesh?: boolean;
      name: string;
      count: number;
      position: { x: number; y: number; z: number };
      instanceMatrix: { array: ArrayLike<number> };
      userData: { standsAt?: ArrayLike<number> };
    };
    if (mesh.isInstancedMesh !== true || mesh.name !== kind) return;
    // (a kind drawn plant by plant holds those in view, and says where all of it stands; a square's
    // simpler shape shares its full shape's instances: each counted once)
    const { standsAt } = mesh.userData;
    const matrices = standsAt ?? mesh.instanceMatrix.array;
    const plants = standsAt === undefined ? mesh.count : standsAt.length / 16;
    if (seen.has(matrices)) return;
    seen.add(matrices);
    ofSoMany += plants;
    for (let i = 0; i < plants; i++) {
      const at = i * 16;
      const x = matrices[at + 12] + mesh.position.x;
      const z = matrices[at + 14] + mesh.position.z;
      const away = Math.hypot(x - nearX, z - nearZ);
      if (away >= distance) continue;
      const aboveGround = matrices[at + 13] + mesh.position.y - window.__scene.groundHeight(x, z);
      if (aboveGround > lowerThan) continue;
      distance = away;
      nearest[0] = {
        x,
        y: matrices[at + 13] + mesh.position.y,
        z,
        size: Math.hypot(matrices[at + 4], matrices[at + 5], matrices[at + 6]),
        ofSoMany: 0,
      };
    }
  });
  return nearest.length === 0 ? null : { ...nearest[0], ofSoMany };
}

/**
 * Runs in the page: leaves every other named kind of plant out of the picture, or (with no kind)
 * puts them all back. A layer the camera does not draw holds them meanwhile.
 */
function showOnly(kind: string | null): void {
  const NOT_DRAWN = 31;
  window.__scene.scene.traverse((object) => {
    const mesh = object as unknown as {
      isInstancedMesh?: boolean;
      name: string;
      layers: { mask: number; set(layer: number): void };
      userData: { layersWhenShown?: number };
    };
    if (mesh.isInstancedMesh !== true || mesh.name === '') return;
    if (kind !== null && !mesh.name.startsWith(kind)) {
      mesh.userData.layersWhenShown ??= mesh.layers.mask;
      mesh.layers.set(NOT_DRAWN);
    } else if (mesh.userData.layersWhenShown !== undefined) {
      mesh.layers.mask = mesh.userData.layersWhenShown;
      mesh.userData.layersWhenShown = undefined;
    }
  });
}

/** The view of a specimen as the tests' page helper draws views. */
function viewOf(
  bench: Bench,
  view: BenchView,
  specimen: Specimen,
  groundAtEye: number,
): ReferenceView {
  const bearing = view.bearing * DEGREE;
  const x = specimen.x + Math.cos(bearing) * view.away;
  const z = specimen.z + Math.sin(bearing) * view.away;
  const y = groundAtEye + view.eye;
  const towardsX = specimen.x - x;
  const towardsY = specimen.y + view.aim - y;
  const towardsZ = specimen.z - z;
  // (the camera looks along (-sin yaw, -cos yaw))
  const yaw = Math.atan2(-towardsX, -towardsZ);
  const pitch = Math.atan2(towardsY, Math.hypot(towardsX, towardsZ));
  return {
    name: `${bench.name}-${view.name}`,
    shows: '',
    pose: [x, y, z, yaw, pitch],
    fieldOfView: view.fieldOfView ?? 50,
    moments: [
      {
        waveTime: 20,
        wind: 0.66,
        cloudCover: view.cloudCover ?? 0.2,
        sun: { dayPhase: view.dayPhase ?? MID_AFTERNOON },
      },
    ],
  };
}

function picture(file: string | undefined, caption: string): string {
  if (file === undefined) return '<figure></figure>';
  return `<figure><img src="${pathToFileURL(file).href}"><figcaption>${caption}</figcaption></figure>`;
}

function photograph(name: string | undefined): string {
  if (name === undefined) return picture(undefined, '');
  const file = path.join(PHOTOS, name);
  if (!existsSync(file)) throw new Error(`there is no photograph ${name}`);
  return picture(file, name);
}

mkdirSync(folder, { recursive: true });
const browser = await chromium.launch(playwrightConfig.use?.launchOptions);
const context = await browser.newContext({ viewport: { width, height } });
const { page, problems } = await openScenePage(context, path.resolve(values.page));

const style = `
  body { margin: 0; padding: ${GAP}px; background: #181818; color: #ddd; font: 15px sans-serif; }
  div { display: grid; grid-template-columns: repeat(2, ${width}px); gap: ${GAP}px; }
  figure { margin: 0; }
  img { width: ${width}px; height: ${height}px; object-fit: contain; background: #000; display: block; }
  figcaption { margin: 4px 0 8px; }`;

for (const bench of benches) {
  const specimen = await page.evaluate(findSpecimen, [
    bench.kind,
    ...bench.near,
    bench.onTheGround === true ? 0.5 : Infinity,
  ] as const);
  if (specimen === null) throw new Error(`no ${bench.kind} stands on the island`);
  console.log(
    `${bench.name}: one of ${specimen.ofSoMany} ${bench.kind}, at ${specimen.x.toFixed(1)}, ${specimen.z.toFixed(1)}, ` +
      `${specimen.size.toFixed(2)} times its model's height`,
  );
  const rows: string[] = [];
  await page.evaluate(showOnly, bench.alone === true ? bench.kind : null);
  for (const benchView of bench.views) {
    const bearing = benchView.bearing * DEGREE;
    const groundAtEye = await page.evaluate(
      ([x, z]) => Math.max(0, window.__scene.groundHeight(x, z)),
      [
        specimen.x + Math.cos(bearing) * benchView.away,
        specimen.z + Math.sin(bearing) * benchView.away,
      ] as const,
    );
    const view = viewOf(bench, benchView, specimen, groundAtEye);
    await showMoment(page, view, view.moments[0]);
    const file = path.resolve(folder, `${view.name}.png`);
    writeFileSync(file, await takePicture(page, view));
    rows.push(
      photograph(benchView.photo),
      picture(
        file,
        `ours, ${benchView.name}: ${benchView.away} m off, the eye ${benchView.eye} m up`,
      ),
    );
  }
  for (const photo of bench.photos ?? []) rows.push(photograph(photo));
  await drawPageToPicture(
    `<style>${style}</style><div>${rows.join('')}</div>`,
    path.join(folder, `${bench.name}.png`),
    2 * width + 3 * GAP,
  );
}
await browser.close();

if (problems.length > 0) {
  console.error(problems.join('\n'));
  process.exitCode = 1;
}
