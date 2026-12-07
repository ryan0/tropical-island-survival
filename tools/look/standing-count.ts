// Says how many plants stand on the island and how many pairs of them break the rule of space
// (src/world/standing-room.ts): none is the bar.
//
//   node tools/look/standing-count.ts [--page <index.html>]

import path from 'node:path';
import { parseArgs } from 'node:util';
import { chromium } from '@playwright/test';
import playwrightConfig from '../../playwright.config.ts';
import { openScenePage } from '../../tests/scene-page.ts';

const repository = path.resolve(import.meta.dirname, '../..');
const { values } = parseArgs({
  options: { page: { type: 'string', default: path.join(repository, 'dist', 'index.html') } },
});
const browser = await chromium.launch(playwrightConfig.use?.launchOptions);
const context = await browser.newContext({ viewport: { width: 200, height: 200 } });
const { page, problems } = await openScenePage(context, path.resolve(values.page));
const { standing, clashes } = await page.evaluate(() => window.__scene.standing());
console.log(`${standing} plants stand; ${clashes} of them break the rule of space with another`);
await browser.close();
if (problems.length > 0) {
  console.error(problems.join('\n'));
  process.exitCode = 1;
}
