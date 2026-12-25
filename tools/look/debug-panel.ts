// The debug panel, set by a tool as a hand would set it.

import type { Page } from '@playwright/test';

// The corner button opens the panel when held for 1.3 s, on the browser's own clock.
const LONG_PRESS_MILLISECONDS = 1600;

async function holdTheCornerButton(page: Page): Promise<void> {
  await page.locator('#tod').dispatchEvent('pointerdown');
  await page.waitForTimeout(LONG_PRESS_MILLISECONDS);
  await page.locator('#tod').dispatchEvent('pointerup');
}

/** Turns on the panel's switches so labelled, and sets its sliders as `label=level`. */
export async function setTheDebugPanel(
  page: Page,
  switches: readonly string[],
  levels: readonly string[] = [],
): Promise<void> {
  if (switches.length === 0 && levels.length === 0) return;

  await holdTheCornerButton(page);
  // (the levels, and the switch kept with them, are folded away behind this one)
  await page.getByRole('button', { name: 'levels', exact: true }).click();
  for (const label of switches)
    await page.getByRole('button', { name: label, exact: true }).click();
  for (const each of levels) {
    const [label, level] = each.split('=').map((part) => part.trim());
    // (by its whole label: 'ripples bend' is also the end of 'fine ripples bend')
    const slider = page
      .locator('.debug-slider', { hasText: new RegExp(`^${label} [0-9.]+$`) })
      .locator('input');
    await slider.evaluate((input: HTMLInputElement, value) => {
      input.value = value;
      input.dispatchEvent(new Event('input'));
    }, level);
  }
  // (closed again, as it is when the game is played: it would be in every picture)
  await holdTheCornerButton(page);
}
