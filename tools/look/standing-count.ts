// Says how many plants stand on the island and how many pairs of them break the rule of space
// (src/world/standing-room.ts): none is the bar.
//
//   node tools/look/standing-count.ts [--page <index.html>]

import { parseArgs } from 'node:util';
import { openIsland, PAGE_OPTION } from './island-page.ts';

const { values } = parseArgs({ options: { page: PAGE_OPTION } });
const { page, close } = await openIsland(values.page, { width: 200, height: 200 });
const { standing, clashes } = await page.evaluate(() => window.__scene.standing());
console.log(`${standing} plants stand; ${clashes} of them break the rule of space with another`);
await close();
