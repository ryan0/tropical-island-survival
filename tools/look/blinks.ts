// Finds what is wrong in motion alone: dots that blink, and patches that change at once.
//
//   node tools/look/blinks.ts <folder> [--page <index.html>] [--paths <paths.json>] [--path "surf"]
//     [--frames 90] [--size 880x495]
//
// No still shows an edge that crawls, two surfaces that fight for one dot, or a thing that is there
// from one frame to the next. So the island is played as a player sees it, sixty frames a second,
// with the eye moving, and every frame is held against the ones round it:
//
//   blinks  a dot that differs from the frame before AND from the frame after, the same way, while
//           those two agree: z-fighting, a crawling edge, sparkle. Counted for each frame.
//   jumps   a patch (40 dots square) that changes far more in one frame than in any of the frames
//           near it: a swap of shapes, a light that steps, a splash that is there at once.
//
// The numbers say where to look and are no verdict. Detail that streams past a walking eye blinks,
// and so does glitter; a trunk that passes a hand from the eye jumps. Hold a build against another on
// the same path, and look at the pictures: <folder>/<path>.png has the worst patches of each path,
// each as three frames in a row, and where it is. A creep (a few centimetres a second) tells crawling
// edges from detail that only streams past.
//
// The clock is set frame by frame, so that two builds are held against each other on the same frames
// of the same waves. What is eased by the clock's own running (the shadows' and the clouds' next
// drawing) shows only with "clockRuns": true: the clock then goes on from its own time, and not from
// the path's.

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { chromium } from '@playwright/test';
import { openScenePage } from '../../tests/scene-page.ts';

const repository = path.resolve(import.meta.dirname, '../..');

interface EyePath {
  name: string;
  /** Where it starts: x, z. */
  at: [number, number];
  /** How high over the ground, or over the sea where that is higher (m); or, with `y`, how high at all. */
  up?: number;
  y?: number;
  /** The eye looks along (-sin yaw, -cos yaw). */
  yaw: number;
  pitch?: number;
  /** How it goes: ahead, to the right and up (m/s), and how it turns (radians a second). */
  go?: [number, number, number];
  turn?: number;
  day?: number;
  time?: number;
  wind?: number;
  cover?: number;
  clockRuns?: boolean;
}

const PATHS: EyePath[] = [
  { name: 'beach inland', at: [5, 162], yaw: 0, go: [1.4, 0, 0] },
  { name: 'beach inland, creeping', at: [5, 162], yaw: 0, go: [0.03, 0, 0] },
  { name: 'grove, creeping', at: [44, 120], yaw: 0.9, go: [0.03, 0, 0], day: 0.35 },
  { name: 'clearing turned about in', at: [0, 128], yaw: 0, turn: 1.6 },
  { name: 'surf', at: [0, 164], yaw: 3.0, pitch: -0.08, time: 16.5 },
  { name: 'wading out', at: [0, 176], up: 1.2, yaw: 3.14, pitch: -0.25, go: [1.0, 0, 0] },
  { name: 'reef wave', at: [0, 268], up: 1.2, yaw: 3.14, time: 56 },
  { name: 'under the reef', at: [0, 240], y: -2.2, yaw: 2.9, pitch: -0.1, go: [1.0, 0, 0] },
  { name: 'up from under water', at: [10, 235], y: -2.5, yaw: 0.8, pitch: 0.7, go: [0.03, 0, 0] },
  { name: 'over home', at: [0, 210], y: 40, yaw: 0, pitch: -0.4, go: [8, 0, 0] },
  { name: 'shadows at a low sun', at: [0, 163], yaw: 1.57, day: 0.7, clockRuns: true },
];

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    page: { type: 'string', default: path.join(repository, 'dist/index.html') },
    paths: { type: 'string' },
    path: { type: 'string' },
    frames: { type: 'string', default: '90' },
    size: { type: 'string', default: '880x495' },
  },
});
if (positionals.length === 0) throw new Error('give a folder to write into');
const [folder] = positionals;
const [width, height] = values.size.split('x').map(Number);
const frameCount = Number(values.frames);
const allPaths =
  values.paths === undefined
    ? PATHS
    : (JSON.parse(readFileSync(values.paths, 'utf8')) as EyePath[]);
const paths = allPaths.filter((each) => values.path === undefined || each.name === values.path);
mkdirSync(folder, { recursive: true });

// (On this machine's own card: the tests' renderer, which is a program, takes seconds over every frame.)
const browser = await chromium.launch({
  args: ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu'],
});
const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1 });
const { page, problems } = await openScenePage(context, path.resolve(values.page));

for (const eyePath of paths) {
  const found = await page.evaluate(
    ({ eyePath, frameCount, width, height }) => {
      // ---- Play it, and keep every frame ----

      const scene = window.__scene;
      const gl = scene.renderer.getContext();
      const { pitch = -0.05, go = [0, 0, 0], turn = 0, time = 50, clockRuns = false } = eyePath;
      const second = 1 / 60;
      let [x, z] = eyePath.at;
      let yaw = eyePath.yaw;
      let risen = 0;
      const standThere = (): void => {
        const over = Math.max(scene.groundHeight(x, z), 0) + (eyePath.up ?? 1.7);
        window.__cameraPose = [x, (eyePath.y ?? over) + risen, z, yaw, pitch];
      };
      window.__wind = eyePath.wind ?? 0.4;
      window.__cloudCover = eyePath.cover ?? 0.4;
      scene.jumpToTimeOfDay(eyePath.day ?? 0.5);
      scene.stopClockAt(time);
      standThere();
      window.__runFrames(60, 1000 * second);
      if (clockRuns) window.__isClockStopped = false;
      const frames: Uint8Array[] = [];
      for (let frame = 0; frame < frameCount; frame++) {
        if (!clockRuns) scene.stopClockAt(time + frame * second);
        x += (-Math.sin(yaw) * go[0] + Math.cos(yaw) * go[1]) * second;
        z += (-Math.cos(yaw) * go[0] - Math.sin(yaw) * go[1]) * second;
        risen += go[2] * second;
        yaw += turn * second;
        standThere();
        window.__runFrames(1, 1000 * second);
        const dots = new Uint8Array(width * height * 4);
        gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, dots);
        frames.push(dots);
      }
      window.__isClockStopped = true;

      // ---- Hold each against the ones round it, patch by patch ----

      /** A patch is so many dots square. */
      const PATCH = 40;
      /** A dot blinks if it leaves its neighbours in time by more than this, of 1020 (red, twice green, blue). */
      const BLINKS_BY = 80;
      /** A patch jumps if its dots change by this on average, of 255, and by so much more than in the frames near it. */
      const JUMPS_BY = 2.5;
      const JUMPS_OVER_OTHERS = 1.8;
      const columns = Math.floor(width / PATCH);
      const patches = columns * Math.floor(height / PATCH);
      const light = (dots: Uint8Array, at: number): number =>
        dots[at] + 2 * dots[at + 1] + dots[at + 2];
      const blinksOf = new Float32Array(patches);
      const blinkedMost = new Uint16Array(patches);
      const blinkedMostAt = new Uint16Array(patches);
      const changes: Float32Array[] = [];
      let blinks = 0;
      for (let frame = 1; frame < frameCount; frame++) {
        const before = frames[frame - 1];
        const now = frames[frame];
        const after = frame + 1 < frameCount ? frames[frame + 1] : now;
        const changed = new Float32Array(patches);
        const blinked = new Uint16Array(patches);
        for (let patch = 0; patch < patches; patch++) {
          const left = (patch % columns) * PATCH;
          const low = Math.floor(patch / columns) * PATCH;
          for (let dot = 0; dot < PATCH * PATCH; dot++) {
            const at = 4 * ((low + Math.floor(dot / PATCH)) * width + left + (dot % PATCH));
            const was = light(before, at);
            const is = light(now, at);
            const willBe = light(after, at);
            changed[patch] += Math.abs(is - was) / (PATCH * PATCH * 4);
            const leaves = Math.min(Math.abs(is - was), Math.abs(is - willBe));
            if ((is - was) * (is - willBe) <= 0 || leaves <= BLINKS_BY) continue;
            if (Math.abs(was - willBe) < 0.4 * leaves) blinked[patch]++;
          }
          blinksOf[patch] += blinked[patch];
          blinks += blinked[patch];
          if (blinked[patch] <= blinkedMost[patch]) continue;
          blinkedMost[patch] = blinked[patch];
          blinkedMostAt[patch] = frame;
        }
        changes.push(changed);
      }

      interface Found {
        what: string;
        patch: number;
        frame: number;
        by: number;
      }
      const jumps: Found[] = [];
      for (let step = 3; step < changes.length - 2; step++) {
        for (let patch = 0; patch < patches; patch++) {
          const by = changes[step][patch];
          if (by < JUMPS_BY) continue;
          let nearby = 0;
          for (let away = 2; away <= 6; away++) {
            if (step >= away) nearby = Math.max(nearby, changes[step - away][patch]);
            if (step + away < changes.length)
              nearby = Math.max(nearby, changes[step + away][patch]);
          }
          if (by <= JUMPS_OVER_OTHERS * nearby + 1) continue;
          const what = `jumps by ${by.toFixed(1)}, near it ${nearby.toFixed(1)}`;
          jumps.push({ what, patch, frame: step + 1, by: by - nearby });
        }
      }

      // ---- The worst of each, no two of them side by side ----

      const isNear = (one: Found, other: Found): boolean =>
        Math.abs((one.patch % columns) - (other.patch % columns)) < 3 &&
        Math.abs(Math.floor(one.patch / columns) - Math.floor(other.patch / columns)) < 3;
      const worstOf = (all: Found[], most: number): Found[] => {
        const kept: Found[] = [];
        for (const each of all.sort((a, b) => b.by - a.by)) {
          if (kept.length < most && !kept.some((other) => isNear(each, other))) kept.push(each);
        }
        return kept;
      };
      const blinking: Found[] = [];
      for (let patch = 0; patch < patches; patch++) {
        if (blinksOf[patch] === 0) continue;
        const by = blinksOf[patch] / frameCount;
        const what = `${by.toFixed(1)} dots blink a frame`;
        blinking.push({ what, patch, frame: blinkedMostAt[patch], by });
      }
      const shown = [...worstOf(blinking, 4), ...worstOf(jumps, 6)];

      // ---- And their pictures: the frame before, the frame, the one after, and where in the view ----

      const CUT = 110;
      const LARGER = 2 * CUT;
      const VIEW = 440;
      const canvas = document.createElement('canvas');
      canvas.width = 3 * (LARGER + 5) + VIEW;
      canvas.height = Math.max(1, shown.length) * (LARGER + 22);
      const pen = canvas.getContext('2d');
      if (pen === null) throw new Error('no canvas to draw on');
      pen.imageSmoothingEnabled = false;
      pen.font = '14px sans-serif';
      pen.fillStyle = '#ffffff';
      const whole = document.createElement('canvas');
      whole.width = width;
      whole.height = height;
      const wholePen = whole.getContext('2d');
      if (wholePen === null) throw new Error('no canvas to draw on');
      const putFrame = (frame: number): void => {
        const picture = new ImageData(width, height);
        const dots = frames[Math.max(0, Math.min(frameCount - 1, frame))];
        for (let row = 0; row < height; row++) {
          const from = 4 * (height - 1 - row) * width;
          picture.data.set(dots.subarray(from, from + 4 * width), 4 * row * width);
        }
        for (let at = 3; at < picture.data.length; at += 4) picture.data[at] = 255;
        wholePen.putImageData(picture, 0, 0);
      };
      shown.forEach(({ what, patch, frame }, row) => {
        const top = row * (LARGER + 22);
        const middleX = ((patch % columns) + 0.5) * PATCH;
        const middleY = height - (Math.floor(patch / columns) + 0.5) * PATCH;
        const left = Math.max(0, Math.min(width - CUT, middleX - CUT / 2));
        const high = Math.max(0, Math.min(height - CUT, middleY - CUT / 2));
        for (let which = 0; which < 3; which++) {
          putFrame(frame - 1 + which);
          pen.drawImage(
            whole,
            ...([left, high, CUT, CUT] as const),
            ...([which * (LARGER + 5), top, LARGER, LARGER] as const),
          );
        }
        putFrame(frame);
        const smaller = VIEW / width;
        const viewLeft = 3 * (LARGER + 5);
        pen.drawImage(whole, viewLeft, top, VIEW, height * smaller);
        pen.strokeStyle = '#ff00aa';
        pen.strokeRect(
          viewLeft + left * smaller,
          top + high * smaller,
          CUT * smaller,
          CUT * smaller,
        );
        pen.fillText(`${what}: frame ${frame}, at ${middleX}, ${middleY}`, 6, top + LARGER + 15);
      });
      return {
        blinks: blinks / frameCount,
        jumps: jumps.length,
        worst: shown.map(({ what, frame }) => `${what} (frame ${frame})`),
        picture: canvas.toDataURL('image/png').split(',')[1],
      };
    },
    { eyePath, frameCount, width, height },
  );
  writeFileSync(path.join(folder, `${eyePath.name}.png`), Buffer.from(found.picture, 'base64'));
  console.log(
    `${eyePath.name.padEnd(26)} ${found.blinks.toFixed(0).padStart(6)} dots blink a frame, ${found.jumps} jumps; worst: ${found.worst.slice(0, 1).concat(found.worst.slice(4, 5)).join('; ')}`,
  );
}
if (problems.length > 0) console.log(problems.join('\n'));
await browser.close();
