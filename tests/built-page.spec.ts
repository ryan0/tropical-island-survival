import { execFileSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { expect, test, type Page } from '@playwright/test';
import packageJson from '../package.json' with { type: 'json' };
import { builtPage, projectRoot } from './pages';

const pageUrl = pathToFileURL(builtPage).href;
/** The page has built itself within this many milliseconds, in the software renderer on a small shared machine. */
const BUILT_WITHIN = 120_000;

test('the build is one HTML file', () => {
  expect(readdirSync(path.dirname(builtPage), { recursive: true })).toEqual(['index.html']);
});

// Both look at one page as it comes, opened once.
test.describe(() => {
  test.describe.configure({ mode: 'default' });

  const requestedUrls: string[] = [];
  const errors: string[] = [];
  let page: Page;

  test.beforeAll(async ({ browser }) => {
    page = await browser.newPage();
    page.on('request', (request) => requestedUrls.push(request.url()));
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text());
    });

    await page.goto(pageUrl);
    // The page reads its photographs and only then builds itself, which the browser's "loaded"
    // does not wait for: the label, the last thing put on the page, may come seconds after it.
    // (It was waited for five seconds, and came in time only while the photographs were read
    // before the page was called loaded: with two more of them it did not.)
    await expect(page.locator('.build-label')).toBeVisible({ timeout: BUILT_WITHIN });
  });
  test.afterAll(() => page.close());

  test('the page loads nothing but itself', () => {
    expect(requestedUrls).toEqual([pageUrl]);
    expect(errors).toEqual([]);
  });

  test('the page shows its version and the commit it was built from', async () => {
    const headCommit = execFileSync('git', ['rev-parse', '--short=7', 'HEAD'], {
      cwd: projectRoot,
      encoding: 'utf8',
    }).trim();

    const label = await page.locator('.build-label').innerText();

    expect(label.replace(/-dirty$/, '')).toBe(`v${packageJson.version} · ${headCommit}`);
  });
});
