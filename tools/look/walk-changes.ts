// Finds what is seen to change as the eye walks: the squares of plants that swap one shape for
// another, or come and go, a step on.
//
//   node tools/look/walk-changes.ts <folder> [--page <index.html>] [--walk "along the hedge"]
//     [--metres 40] [--step 0.5] [--back <as the step>] [--size 800x500] [--top 12]
//
// A still cannot show a swap, and two stills chosen by hand miss most of them: the fourth
// sitting's savings passed pairs of stills, shuffled, and on the phone "many of the transitions
// from less to more detail... [are] far too noticeable and jarring" (Ryan, 7 December 2026). Nor
// can two frames a step apart: the whole picture slides with the eye, and a swap is lost in it.
// So the eye is walked, a step at a time, with the wind and the clock held still, and at each
// step the same view is drawn twice: with the shapes as they were chosen a step back, and as
// they are chosen now (the page lets a tool part the two: `__shapesChosenFrom`). What differs
// between the two pictures is what that step swapped, and nothing else; what is brought in by
// degrees in a shader goes by where the eye is, is the same in both, and rightly does not show.
// And at every step the scene says which kinds had squares change shape or count.
//
// --back is how far back along the walk the first picture's shapes are chosen from, where that
// is not the step: what changes in one frame is what jars, and what changes a little in every
// frame does not, so the way back should be the way the eye goes between two changes that happen
// at once (the pools of near things are filled again every 0.2 m: near-instances.ts), however far
// apart the spots looked at are. A square that dissolves from one shape to another over three
// metres changes by that much of itself over the way back, which is then counted with the rest.
//
// It prints, for each kind, how often it changed and how much of the picture changed with it,
// worst first, and writes <folder>/<walk>/changes.json with every step, and the two pictures of
// every step at which anything changed, for a sheet of the worst.

import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { chromium } from '@playwright/test';
import playwrightConfig from '../../playwright.config.ts';
import type { ReferenceView } from '../../tests/reference-views.ts';
import { openScenePage, showMoment, takePicture } from '../../tests/scene-page.ts';

const repository = path.resolve(import.meta.dirname, '../..');

interface Walk {
  /** Where it starts: x, z. */
  from: [number, number];
  /** The eye looks along (-sin yaw, -cos yaw), and walks that way. */
  yaw: number;
  pitch: number;
}

const WALKS: Record<string, Walk> = {
  'along the hedge': { from: [-20, 154], yaw: 1.2, pitch: -0.1 },
  'in from the beach': { from: [3, 168], yaw: 0, pitch: -0.1 },
  'to a lone shrub': { from: [-76, -10.2], yaw: Math.PI / 2, pitch: -0.05 },
  'through the grove': { from: [44, 104], yaw: 2.4, pitch: 0 },
  'in from the lagoon': { from: [5, 66], yaw: Math.PI, pitch: 0 },
};
/** The eye's height over the ground (m), walking. */
const EYE_HEIGHT = 1.7;
/** A dot has changed if any of its three colours moved by more than this, of 255. */
const CHANGED_BY = 8;

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    page: { type: 'string', default: path.join(repository, 'dist/index.html') },
    walk: { type: 'string' },
    metres: { type: 'string', default: '40' },
    step: { type: 'string', default: '0.5' },
    back: { type: 'string' },
    size: { type: 'string', default: '800x500' },
    top: { type: 'string', default: '12' },
  },
});
if (positionals.length === 0) throw new Error('give a folder to write into');
const [folder] = positionals;
const [width, height] = values.size.split('x').map(Number);
const step = Number(values.step);
const steps = Math.round(Number(values.metres) / step);
const back = values.back === undefined ? step : Number(values.back);
const walks = values.walk === undefined ? Object.keys(WALKS) : [values.walk];

/** What is drawn of each kind: for each of its shapes (by its corners), how many of it. */
type Drawn = Record<string, Record<string, number>>;

interface Step {
  at: [number, number];
  /** How much of the picture the step's swaps changed: the share of its dots that differ clearly, in hundredths. */
  changedShare: number;
  /** The part of the picture that changed, as shares of it: left, top, right, bottom. */
  where: [number, number, number, number];
  /** The kinds whose squares changed shape or count at this step. */
  changed: string[];
}

const browser = await chromium.launch(playwrightConfig.use?.launchOptions);
const context = await browser.newContext({ viewport: { width, height } });
const { page } = await openScenePage(context, path.resolve(values.page));
const holder = await context.newPage();
const moment = { waveTime: 20, wind: 0, cloudCover: 0.2, sun: { dayPhase: 0.5 } };

/** Holds one picture against another of the same view. */
async function heldAgainst(
  one: Buffer,
  other: Buffer,
): Promise<Pick<Step, 'changedShare' | 'where'>> {
  return holder.evaluate(
    async ({ pictures, changedBy }) => {
      const dots: Uint8ClampedArray[] = [];
      let across = 0;
      let down = 0;
      for (const base64 of pictures) {
        const image = new Image();
        image.src = `data:image/png;base64,${base64}`;
        await image.decode();
        const canvas = document.createElement('canvas');
        canvas.width = across = image.width;
        canvas.height = down = image.height;
        const pen = canvas.getContext('2d');
        if (pen === null) throw new Error('no canvas to hold a picture on');
        pen.drawImage(image, 0, 0);
        dots.push(pen.getImageData(0, 0, across, down).data);
      }
      let changed = 0;
      let left = across;
      let top = down;
      let right = 0;
      let bottom = 0;
      for (let dot = 0; dot < across * down; dot++) {
        const at = dot * 4;
        const by = Math.max(
          Math.abs(dots[0][at] - dots[1][at]),
          Math.abs(dots[0][at + 1] - dots[1][at + 1]),
          Math.abs(dots[0][at + 2] - dots[1][at + 2]),
        );
        if (by <= changedBy) continue;
        changed++;
        const column = dot % across;
        const row = Math.floor(dot / across);
        left = Math.min(left, column);
        right = Math.max(right, column + 1);
        top = Math.min(top, row);
        bottom = Math.max(bottom, row + 1);
      }
      return {
        changedShare: (100 * changed) / (across * down),
        where:
          changed === 0 ? [0, 0, 0, 0] : [left / across, top / down, right / across, bottom / down],
      };
    },
    { pictures: [one.toString('base64'), other.toString('base64')], changedBy: CHANGED_BY },
  );
}

async function whatIsDrawn(): Promise<Drawn> {
  return page.evaluate(() => {
    const drawn: Record<string, Record<string, number>> = {};
    const scene = window.__scene.scene as unknown as {
      traverse(visit: (each: Record<string, never>) => void): void;
    };
    scene.traverse((each) => {
      const mesh = each as unknown as {
        isInstancedMesh?: boolean;
        visible: boolean;
        name: string;
        count: number;
        geometry: { index: { count: number } | null; attributes: { position: { count: number } } };
        instanceMatrix: { array: ArrayLike<number> };
      };
      if (mesh.isInstancedMesh !== true || !mesh.visible || mesh.count === 0) return;
      const corners = String(mesh.geometry.index?.count ?? mesh.geometry.attributes.position.count);
      const kind = mesh.name === '' ? '(unnamed)' : mesh.name;
      drawn[kind] ??= {};
      drawn[kind][corners] = (drawn[kind][corners] ?? 0) + mesh.count;
      // (a pool of the nearest holds as many after a filling as before it, and other ones: where
      // they stand, summed, tells one filling from the next)
      if (!mesh.name.endsWith(', near')) return;
      let stands = 0;
      for (let instance = 0; instance < mesh.count; instance++) {
        stands += mesh.instanceMatrix.array[instance * 16 + 12] * 31;
        stands += mesh.instanceMatrix.array[instance * 16 + 14] * 17;
      }
      drawn[kind].stands = Math.round(stands * 10);
    });
    return drawn;
  });
}

/** Has the shapes chosen as from a spot, or as from the eye. */
async function chooseShapesFrom(
  spot: readonly [number, number, number] | undefined,
): Promise<void> {
  await page.evaluate((from) => {
    window.__shapesChosenFrom = from;
  }, spot);
}

for (const name of walks) {
  if (!(name in WALKS)) {
    throw new Error(`no walk called ${name}: ${Object.keys(WALKS).join(', ')}`);
  }
  const walk = WALKS[name];
  const into = path.join(folder, name.replaceAll(' ', '-'));
  mkdirSync(into, { recursive: true });
  const walked: Step[] = [];
  for (let taken = 0; taken <= steps; taken++) {
    const x = walk.from[0] - Math.sin(walk.yaw) * taken * step;
    const z = walk.from[1] - Math.cos(walk.yaw) * taken * step;
    const viewFrom = (alongX: number, alongZ: number): ReferenceView => ({
      name,
      shows: name,
      pose: [alongX, EYE_HEIGHT, alongZ, walk.yaw, walk.pitch],
      heightIsAboveGround: true,
      fieldOfView: 60,
      moments: [moment],
    });
    const view = viewFrom(x, z);
    // Where the eye was the way back along the walk: it is put there, so that everything is as
    // it was there, and then here with the shapes still chosen from there.
    await chooseShapesFrom(undefined);
    await showMoment(
      page,
      viewFrom(x + Math.sin(walk.yaw) * back, z + Math.cos(walk.yaw) * back),
      moment,
    );
    const eyeBefore = await page.evaluate(() => {
      const { position } = window.__scene.camera;
      return [position.x, position.y, position.z] as [number, number, number];
    });
    // The view as it was chosen from there, and as it is chosen from here.
    await chooseShapesFrom(eyeBefore);
    await showMoment(page, view, moment);
    const asBefore = await takePicture(page, view);
    const drawnBefore = await whatIsDrawn();
    await chooseShapesFrom(undefined);
    await showMoment(page, view, moment);
    const asNow = await takePicture(page, view);
    const drawnNow = await whatIsDrawn();
    const changed = [...new Set([...Object.keys(drawnNow), ...Object.keys(drawnBefore)])].filter(
      (kind) => JSON.stringify(drawnNow[kind] ?? {}) !== JSON.stringify(drawnBefore[kind] ?? {}),
    );
    const held = await heldAgainst(asBefore, asNow);
    if (changed.length > 0) {
      const numbered = String(taken).padStart(3, '0');
      writeFileSync(path.join(into, `${numbered}-as-a-step-back.png`), asBefore);
      writeFileSync(path.join(into, `${numbered}-as-now.png`), asNow);
    }
    walked.push({ at: [x, z], ...held, changed });
  }
  writeFileSync(
    path.join(into, 'changes.json'),
    JSON.stringify(
      walked.map((each, at) => ({ step: at, ...each })),
      null,
      1,
    ),
  );

  const byKind = new Map<string, number[]>();
  for (const each of walked) {
    for (const kind of each.changed) {
      // (a step at which several kinds swapped is each one's, shared out evenly: which of them
      // the eye saw is for the pictures to say)
      const share = each.changedShare / each.changed.length;
      byKind.set(kind, [...(byKind.get(kind) ?? []), share]);
    }
  }
  const all = walked.reduce((sum, each) => sum + each.changedShare, 0);
  console.log(
    `\n== ${name}: ${steps} steps of ${step} m, the shapes of ${back} m back; swaps changed ${(all / steps).toFixed(2)} hundredths of the picture a step`,
  );
  for (const [kind, each] of [...byKind].sort(
    (a, b) =>
      b[1].reduce((sum, share) => sum + share, 0) - a[1].reduce((sum, share) => sum + share, 0),
  )) {
    const sum = each.reduce((total, share) => total + share, 0);
    console.log(
      `   ${kind.padEnd(20)} at ${String(each.length).padStart(2)} steps: ${sum.toFixed(2)} hundredths in all, ${Math.max(...each).toFixed(2)} at worst`,
    );
  }
  const worst = walked
    .map((each, taken) => ({ taken, ...each }))
    .sort((a, b) => b.changedShare - a.changedShare)
    .slice(0, Number(values.top));
  console.log('   the worst steps:');
  for (const each of worst) {
    console.log(
      `   step ${String(each.taken).padStart(3)}: ${each.changedShare.toFixed(2)}  ${each.changed.join(', ') || '(nothing changed shape)'}`,
    );
  }
}
await browser.close();
