// Counts what a whole frame draws, in some views: its triangles and its draws, with the picture
// of what is under the sea, the shadows and the screen taken together.
//
//   node tools/look/frame-counts.ts '<views>' [--page <index.html>] [--switches "the deep drawn twice"]
//
// <views> is JSON: [{ "name": "wading in the lagoon", "pose": [0, 0.9, 101, 0, -0.3] }, ...],
// each pose x, y, z, yaw, pitch as the reference views give theirs, with "aboveGround": true where
// its y is a height above the ground. --switches turns on switches of the debug panel by their
// labels: run once with a cost switch and once without, to count what the switch saves.
//
// (The debug panel's own count is of the frame's last drawing alone, as three.js keeps it. And a
// count is not a frame rate: it says how much is handed to the graphics card, which the phone
// must still be asked the cost of. docs/DEVICE_NOTES.md.)

import { parseArgs } from 'node:util';
import { showMoment } from '../../tests/scene-page.ts';
import { setTheDebugPanel } from './debug-panel.ts';
import {
  listFrom,
  openIsland,
  PAGE_OPTION,
  spotsFrom,
  USUAL_MOMENT,
  viewFrom,
} from './island-page.ts';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { page: PAGE_OPTION, switches: { type: 'string' } },
});
if (positionals.length !== 1) throw new Error('say which views to count, as JSON');

const { page, close } = await openIsland(values.page, { width: 800, height: 450 });
await setTheDebugPanel(page, listFrom(values.switches));

for (const spot of spotsFrom(positionals[0])) {
  await showMoment(page, viewFrom(spot), USUAL_MOMENT);
  const drawn = await page.evaluate(() => {
    const { info } = window.__scene.renderer;
    info.autoReset = false;
    info.reset();
    window.__runFrames(1, 33);
    const counted = { triangles: info.render.triangles, draws: info.render.calls };
    info.autoReset = true;
    return counted;
  });
  const thousands = String(Math.round(drawn.triangles / 1000)).padStart(5);
  console.log(`${spot.name.padEnd(32)}${thousands} thousand triangles in ${drawn.draws} draws`);
}
await close();
