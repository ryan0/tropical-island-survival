// Do two builds draw the same things? The eye is taken along a few ways, on foot, swimming, flying and by
// leaps, and what each frame asks of the graphics card is written down and compared. For a change to
// what is made, sorted or picked out for a frame, which is to leave every picture as it was: the reference
// views stand still in fifty places, and this goes through some thirteen hundred frames in a minute, for
// it draws nothing. (A draw is told by how many corners it has and how often it is drawn, not by its shader.)
//
//   node tools/look/same-draws.ts <before>/index.html [<after>/index.html]

import { parseArgs } from 'node:util';
import { showMoment } from '../../tests/scene-page.ts';
import { ON_THE_CARD, openIsland, PAGE_OPTION, USUAL_MOMENT, viewFrom } from './island-page.ts';

type Pose = [x: number, y: number, z: number, yaw: number, pitch: number];

/** So many places along a straight way, turning evenly from the first way of looking to the last. */
function way(from: Pose, to: Pose, steps: number): Pose[] {
  return Array.from(
    { length: steps },
    (_, step) => from.map((at, i) => at + ((to[i] - at) * step) / steps) as Pose,
  );
}

const WAYS: Record<string, Pose[]> = {
  'over the islet, beach to lagoon, 0.2 m a step': way(
    [3, 5, 172, 0, -0.05],
    [-6, 5, 94, 0.3, -0.05],
    380,
  ),
  'along the grove, turning': way([20, 5, 142, 0.6, 0], [80, 5, 120, 6.6, 0], 300),
  'a run, 1 m a step, there and back': [
    ...way([-60, 4, 160, 1.5, 0], [60, 4, 150, 1.5, 0], 120),
    ...way([60, 4, 150, -1.6, 0], [-60, 4, 130, -1.6, 0], 120),
  ],
  'a swim out over the reef, and a dive': [
    ...way([0, 0.25, 215, 3.1, -0.3], [8, 0.25, 262, 3.4, -0.3], 180),
    ...way([8, 0.25, 262, 3.4, -0.3], [20, -3, 285, 2.2, -0.4], 90),
  ],
  'a flight, 3 m a step': way([0, 40, 300, 0, -0.4], [40, 12, -60, 0.4, -0.3], 120),
  leaps: [
    [0, 5, 170, 0, 0],
    [100, 5, 120, 1, 0],
    [0, 5, 96, 0, 0],
    [0, 60, 140, 0, -1.2],
    [0, 5, 170, 0, 0],
    [-1, 1, 243, 0, 0],
    [45, 5, 140, 0.6, 0],
    [45, 5, 139.9, 0.6, 0],
  ],
};

/** Runs in the page. What each frame along a way asks of the graphics card, which hears nothing of it, then or after. */
function drawsAlong(poses: Pose[]): string[][] {
  const card = WebGL2RenderingContext.prototype;
  let asked: string[] = [];
  card.drawElements = (_, corners, __, from) => void asked.push(`${corners} from ${from}`);
  card.drawElementsInstanced = (_, corners, __, from, times) =>
    void asked.push(`${corners} from ${from}, ${times} times`);
  card.drawArraysInstanced = (_, from, corners, times) =>
    void asked.push(`${corners} from ${from}, ${times} times`);
  // (nor the points of spray, which fly by chance)
  card.drawArrays = () => undefined;
  // (a query about a sea that was not drawn would say that none of it shows)
  card.getQueryParameter = () => true;
  return poses.map((pose) => {
    window.__cameraPose = pose;
    asked = [];
    window.__runFrames(1, 16);
    return asked.sort();
  });
}

async function drawsOf(file: string): Promise<Map<string, string[][]>> {
  const { page, close } = await openIsland(file, { width: 412, height: 860 }, ON_THE_CARD);
  // (the clock stands still: what the eye meets then hangs on where it is and on nothing else)
  await showMoment(page, viewFrom({ name: 'the start', pose: WAYS.leaps[0] }), USUAL_MOMENT);
  const draws = new Map<string, string[][]>();
  for (const [name, poses] of Object.entries(WAYS)) {
    draws.set(name, await page.evaluate(drawsAlong, poses));
  }
  await close();
  return draws;
}

/** The draws that are in one frame and not in another, the first few of them. */
function onlyIn(one: readonly string[], other: readonly string[]): string {
  const others = new Set(other);
  const alone = one.filter((draw) => !others.has(draw));
  return alone.length === 0 ? 'none' : alone.slice(0, 5).join('; ');
}

const { positionals } = parseArgs({ allowPositionals: true });
if (positionals.length === 0) throw new Error('name the build to compare with');
const [before, after = PAGE_OPTION.default] = positionals;
const drawsBefore = await drawsOf(before);
const drawsAfter = await drawsOf(after);
for (const [name, framesBefore] of drawsBefore) {
  const framesAfter = drawsAfter.get(name) ?? [];
  const differ = framesBefore.flatMap((draws, frame) =>
    draws.join() === framesAfter[frame].join() ? [] : [frame],
  );
  const counts = framesBefore.map((draws) => draws.length);
  console.log(
    `${name}: ${differ.length} of ${framesBefore.length} frames differ (${Math.min(...counts)} to ${Math.max(...counts)} draws)`,
  );
  if (differ.length === 0) continue;

  const [first] = differ;
  console.log(`  frame ${first}, only before: ${onlyIn(framesBefore[first], framesAfter[first])}`);
  console.log(`  frame ${first}, only after: ${onlyIn(framesAfter[first], framesBefore[first])}`);
  process.exitCode = 1;
}
