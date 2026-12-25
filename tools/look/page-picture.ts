import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from '@playwright/test';
import type { Size } from './island-page.ts';

/**
 * Draws a page of HTML to a picture, as long as the page is. The page is kept beside the picture
 * (a page made from a string may not read pictures off the disk, and it is worth opening anyway).
 */
export async function drawPageToPicture(
  html: string,
  picture: string,
  width: number,
): Promise<void> {
  const pageFile = path.join(path.dirname(picture), `${path.parse(picture).name}.html`);
  writeFileSync(pageFile, `<!doctype html><meta charset="utf-8">${html}`);
  const browser = await chromium.launch();
  // (The picture is as tall as the page: a short window keeps a short page from being padded out.)
  const page = await browser.newPage({ viewport: { width, height: 10 } });
  await page.goto(pathToFileURL(path.resolve(pageFile)).href, { waitUntil: 'load' });
  await page.screenshot({ path: picture, fullPage: true });
  await browser.close();
}

/** A picture on a sheet and the words under it; null leaves its place empty. */
export type Figure = { file: string; caption: string } | null;

const GAP = 8;

/** Lays pictures out in rows on one sheet, each fitted whole into a box of one size. */
export async function drawSheet(
  figures: readonly Figure[],
  { across, size }: { across: number; size: Size },
  sheet: string,
): Promise<void> {
  const style = `
    body { margin: 0; padding: ${GAP}px; background: #181818; color: #ddd; font: 15px sans-serif; }
    div { display: grid; grid-template-columns: repeat(${across}, ${size.width}px); gap: ${GAP}px; }
    figure { margin: 0; }
    img { width: ${size.width}px; height: ${size.height}px; object-fit: contain; background: #000; display: block; }
    figcaption { margin: 4px 0 8px; }`;
  const laidOut = figures.map((figure) => {
    if (figure === null) return '<figure></figure>';
    const { file, caption } = figure;
    return `<figure><img src="${pathToFileURL(file).href}"><figcaption>${caption}</figcaption></figure>`;
  });
  await drawPageToPicture(
    `<style>${style}</style><div>${laidOut.join('')}</div>`,
    sheet,
    across * (size.width + GAP) + GAP,
  );
}
