// Cuts leaves, rosettes and bark out of photographs into the pictures the plants are drawn with
// (cut-recipes.ts says what from where):
//
//   node tools/plant-pictures/cut-pictures.ts [--only naupaka-rosettes] [--look <folder>]
//
// Each sheet is written to src/world/plants/pictures/ as WebP, and CREDITS.md is written afresh
// from the photographs the sheets use. --look also writes each sheet over a loud ground, where a
// ragged edge or a hole shows, and each cut's square of its photograph beside what was kept.
//
// The work is done in a browser's canvas (the tests' own browser), which reads JPEG and writes
// WebP: nothing is installed for it.

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { chromium, type Page } from '@playwright/test';
import { writeCredits } from '../credits.ts';
import { sheets, sources, type Cut, type Sheet } from './cut-recipes.ts';

const repository = path.resolve(import.meta.dirname, '../..');
const PHOTOS = path.join(repository, 'reference-photos');
const PICTURES = path.join(repository, 'src/world/plants/pictures');
const WEBP_QUALITY = 0.88;

const { values } = parseArgs({
  options: { only: { type: 'string' }, look: { type: 'string' } },
});
const wanted = values.only?.split(',');
const chosen = sheets.filter((sheet) => wanted?.includes(sheet.name) ?? true);
if (chosen.length === 0) throw new Error('no sheet has any of those names');

function asDataUrl(file: string): string {
  const kind = file.endsWith('.png') ? 'png' : 'jpeg';
  return `data:image/${kind};base64,${readFileSync(file).toString('base64')}`;
}

interface CutInPage extends Cut {
  photograph: string;
  /** The picture that is its mask, for a cut that has one. */
  maskPhotograph?: string;
}

interface SheetDrawn {
  /** The sheet as WebP, and over a loud ground as PNG: both as data URLs. */
  webp: string;
  look: string;
  /** The mean colour of what was kept, red, green, blue from 0 to 255: what its tone is set from. */
  mean: [number, number, number];
}

/** Runs in the page: draws a sheet from its cuts. */
async function drawSheet([size, cuts, quality, joinedAtRows, lapsDown, lapsAcross]: readonly [
  readonly [number, number],
  CutInPage[],
  number,
  number[],
  number,
  number,
]): Promise<SheetDrawn> {
  // Each cut is worked on at this many times its size in the sheet, and then drawn down, which
  // softens its edge.
  const FINER = 2;
  // (drawn so many rows taller than it will be, where its foot is to be lapped into its head)
  const sheet = document.createElement('canvas');
  sheet.width = size[0] + lapsAcross;
  sheet.height = size[1] + lapsDown;
  const onSheet = sheet.getContext('2d');
  if (onSheet === null) throw new Error('no canvas');

  /**
   * A blade scanned on black, straightened: followed row by row from a dot of it, each row's
   * run of it drawn out to the whole width, and written as what it is made of (cut-recipes.ts,
   * `blade-on-black`). It is worked on at the scan's own size, where its hair of a tip is still
   * a dot or two across.
   */
  function straightenedBlade(cut: CutInPage, photograph: HTMLImageElement): HTMLCanvasElement {
    const across = cut.side;
    const down = cut.tall ?? cut.side;
    const box = document.createElement('canvas');
    box.width = across;
    box.height = down;
    const onBox = box.getContext('2d');
    if (onBox === null) throw new Error('no canvas');
    onBox.fillStyle = '#000';
    onBox.fillRect(0, 0, across, down);
    onBox.translate(across / 2, down / 2);
    onBox.rotate(((cut.turn ?? 0) * Math.PI) / 180);
    onBox.drawImage(photograph, -cut.middle[0], -cut.middle[1]);
    onBox.setTransform(1, 0, 0, 1, 0, 0);
    const { data } = onBox.getImageData(0, 0, across, down);
    // (the scan's ground is black, and a JPEG's black is not quite)
    const isBlade = (x: number, y: number): boolean => {
      const i = (y * across + x) * 4;
      return Math.max(data[i], data[i + 1], data[i + 2]) > 44;
    };
    // The row's run of blade that laps a stretch of the row most, if any comes within `reach`
    // dots of it.
    const runBy = (y: number, from: number, to: number, reach: number): [number, number] | null => {
      let best: [number, number] | null = null;
      let bestLap = -reach - 1;
      for (let x = 0; x < across; x++) {
        if (!isBlade(x, y)) continue;
        let end = x;
        while (end < across && isBlade(end, y)) end++;
        const lap = Math.min(end, to) - Math.max(x, from);
        if (lap > bestLap) {
          bestLap = lap;
          best = [x, end];
        }
        x = end;
      }
      return best;
    };
    const runs: ([number, number] | null)[] = new Array<[number, number] | null>(down).fill(null);
    const middleRow = Math.floor(down / 2);
    const first = runBy(middleRow, Math.floor(across / 2) - 1, Math.floor(across / 2) + 1, across);
    if (first === null) throw new Error(`${cut.from}: no blade at the middle of its box`);
    runs[middleRow] = first;
    for (const step of [-1, 1]) {
      let last = first;
      for (let y = middleRow + step; y >= 0 && y < down; y += step) {
        const next = runBy(y, last[0], last[1], 2);
        if (next === null) break;
        runs[y] = next;
        last = next;
      }
    }
    // A row past either end of the blade is as the blade's last row.
    const firstRow = runs.findIndex((run) => run !== null);
    const lastRow = down - 1 - [...runs].reverse().findIndex((run) => run !== null);
    const rowOf = (y: number) => Math.min(lastRow, Math.max(firstRow, y));
    const runAt = (y: number): [number, number] => runs[rowOf(y)] ?? first;

    const light = (i: number) => data[i] * 0.3 + data[i + 1] * 0.6 + data[i + 2] * 0.1;
    // How far a dot is living blade: a green one has a twentieth more green than red and
    // upwards (the scan's grass is a yellow green), a dried one a twentieth less and downwards.
    const living = (i: number) => {
      const greener = (data[i + 1] - data[i]) / Math.max(1, data[i + 1]);
      const share = Math.min(1, Math.max(0, (greener + 0.06) / 0.11));
      return share * share * (3 - 2 * share);
    };
    // (a run's outermost dots are half black: they are left out of a run wide enough to spare them)
    const inset = (run: [number, number]): [number, number] =>
      run[1] - run[0] > 4 ? [run[0] + 1, run[1] - 1] : run;
    let lightOfLiving = 0;
    let livingDots = 0;
    let lightOfDead = 0;
    let deadDots = 0;
    for (let y = firstRow; y <= lastRow; y++) {
      const [from, to] = inset(runAt(y));
      for (let x = from; x < to; x++) {
        const i = (y * across + x) * 4;
        const share = living(i);
        lightOfLiving += light(i) * share;
        livingDots += share;
        lightOfDead += light(i) * (1 - share);
        deadDots += 1 - share;
      }
    }
    const meanLiving = lightOfLiving / Math.max(1, livingDots);
    const meanDead = lightOfDead / Math.max(1, deadDots);
    // (a blade all of one kind has no mean of the other: its own stands for it)
    const meanOf = (share: number) =>
      (deadDots < 1 ? meanLiving : meanDead) * (1 - share) +
      (livingDots < 1 ? meanDead : meanLiving) * share;

    const WIDE = 64;
    const straight = document.createElement('canvas');
    straight.width = WIDE;
    straight.height = down;
    const onStraight = straight.getContext('2d');
    if (onStraight === null) throw new Error('no canvas');
    const strip = onStraight.createImageData(WIDE, down);
    for (let y = 0; y < down; y++) {
      const row = rowOf(y);
      const [from, to] = inset(runAt(y));
      // (a hair of a tip is a dot or two of blade mixed with black: its lightest dot is its colour)
      let lightest = (row * across + from) * 4;
      for (let x = from; x < to; x++) {
        const i = (row * across + x) * 4;
        if (light(i) > light(lightest)) lightest = i;
      }
      for (let x = 0; x < WIDE; x++) {
        const at = from + ((x + 0.5) / WIDE) * (to - from);
        const i = to - from <= 4 ? lightest : (row * across + Math.min(to - 1, Math.floor(at))) * 4;
        const share = living(i);
        const lightBesideItsKind = Math.min(255, (128 * light(i)) / Math.max(1, meanOf(share)));
        const o = (y * WIDE + x) * 4;
        strip.data[o] = lightBesideItsKind;
        strip.data[o + 1] = share * 255;
        strip.data[o + 2] = lightBesideItsKind;
        strip.data[o + 3] = 255;
      }
    }
    onStraight.putImageData(strip, 0, 0);
    console.log(
      `${cut.from} at ${cut.middle.join(',')}: rows ${firstRow} to ${lastRow} of ${down}, ` +
        `${Math.round((100 * livingDots) / Math.max(1, livingDots + deadDots))}% living`,
    );
    return straight;
  }

  /**
   * A whole tuft from a scan's sheet, clear where the sheet's mask is, and written as what it
   * is made of (cut-recipes.ts, `tuft-with-its-mask`), at the scan's own size.
   */
  function tuftByItsMask(
    cut: CutInPage,
    photograph: HTMLImageElement,
    mask: HTMLImageElement,
  ): HTMLCanvasElement {
    const across = cut.side;
    const down = cut.tall ?? cut.side;
    const boxOf = (picture: HTMLImageElement): Uint8ClampedArray => {
      const box = document.createElement('canvas');
      box.width = across;
      box.height = down;
      const onBox = box.getContext('2d');
      if (onBox === null) throw new Error('no canvas');
      onBox.fillStyle = '#000';
      onBox.fillRect(0, 0, across, down);
      onBox.drawImage(picture, across / 2 - cut.middle[0], down / 2 - cut.middle[1]);
      return onBox.getImageData(0, 0, across, down).data;
    };
    const colour = boxOf(photograph);
    const shown = boxOf(mask);
    // Only the tuft: what the box holds of the sheet's other things stands apart from it, and
    // drawn with it was "small upright orange dashes... on bare sand". A dot is the tuft's if
    // it can be reached from the middle of the box's foot through dots of the mask, stepping
    // over gaps of a dot or two (a thin blade's mask is broken where it is faint).
    const dotsInBox = across * down;
    const STEPS_OVER = 2;
    const isTufts = new Uint8Array(dotsInBox);
    const reached: number[] = [];
    const reach = (x: number, y: number): void => {
      if (x < 0 || x >= across || y < 0 || y >= down) return;
      const dot = y * across + x;
      if (isTufts[dot] === 1 || shown[dot * 4] < 100) return;
      isTufts[dot] = 1;
      reached.push(dot);
    };
    for (let x = Math.floor(across * 0.3); x < across * 0.7; x++) {
      for (let y = Math.floor(down * 0.8); y < down; y++) reach(x, y);
    }
    for (let dot = reached.pop(); dot !== undefined; dot = reached.pop()) {
      const x = dot % across;
      const y = Math.floor(dot / across);
      for (let stepY = -STEPS_OVER; stepY <= STEPS_OVER; stepY++) {
        for (let stepX = -STEPS_OVER; stepX <= STEPS_OVER; stepX++) reach(x + stepX, y + stepY);
      }
    }
    const tuft = document.createElement('canvas');
    tuft.width = across;
    tuft.height = down;
    const onTuft = tuft.getContext('2d');
    if (onTuft === null) throw new Error('no canvas');
    const dots = onTuft.createImageData(across, down);
    // (the sheet's colour is its blades' multiplied by its mask: divided by it, it is theirs)
    const own = (i: number, channel: number) =>
      Math.min(255, (colour[i + channel] * 255) / Math.max(1, shown[i]));
    const light = (i: number) => own(i, 0) * 0.3 + own(i, 1) * 0.6 + own(i, 2) * 0.1;
    const living = (i: number) => {
      const greener = (own(i, 1) - own(i, 0)) / Math.max(1, own(i, 1));
      const share = Math.min(1, Math.max(0, (greener + 0.06) / 0.11));
      return share * share * (3 - 2 * share);
    };
    let lightOfLiving = 0;
    let livingDots = 0;
    let lightOfDead = 0;
    let deadDots = 0;
    for (let i = 0; i < colour.length; i += 4) {
      if (shown[i] < 128 || isTufts[i / 4] === 0) continue;
      const share = living(i);
      lightOfLiving += light(i) * share;
      livingDots += share;
      lightOfDead += light(i) * (1 - share);
      deadDots += 1 - share;
    }
    const meanLiving = lightOfLiving / Math.max(1, livingDots);
    const meanDead = lightOfDead / Math.max(1, deadDots);
    for (let i = 0; i < colour.length; i += 4) {
      // (where the mask is faint, what is left of the colour after a JPEG is noise)
      if (isTufts[i / 4] === 0) continue;
      const share = living(i);
      const lightBesideItsKind = Math.min(
        255,
        (128 * light(i)) / Math.max(1, meanDead + (meanLiving - meanDead) * share),
      );
      dots.data[i] = lightBesideItsKind;
      dots.data[i + 1] = share * 255;
      dots.data[i + 2] = lightBesideItsKind;
      dots.data[i + 3] = shown[i];
    }
    onTuft.putImageData(dots, 0, 0);
    console.log(
      `${cut.from} at ${cut.middle.join(',')}: ` +
        `${Math.round((100 * livingDots) / Math.max(1, livingDots + deadDots))}% living`,
    );
    return tuft;
  }

  const photographs = new Map<string, HTMLImageElement>();
  for (const cut of cuts) {
    for (const source of [cut.photograph, cut.maskPhotograph]) {
      if (source === undefined || photographs.has(source)) continue;
      const image = new Image();
      image.src = source;
      await image.decode();
      photographs.set(source, image);
    }
  }

  for (const cut of cuts) {
    const [left, top, width, height] = cut.into;
    if (cut.kept === 'blade-on-black') {
      const photograph = photographs.get(cut.photograph);
      if (photograph === undefined) throw new Error('no photograph');
      onSheet.imageSmoothingQuality = 'high';
      onSheet.drawImage(straightenedBlade(cut, photograph), left, top, width, height);
      continue;
    }
    if (cut.kept === 'tuft-with-its-mask') {
      const photograph = photographs.get(cut.photograph);
      const mask = photographs.get(cut.maskPhotograph ?? '');
      if (photograph === undefined || mask === undefined) throw new Error('no photograph');
      onSheet.imageSmoothingQuality = 'high';
      onSheet.drawImage(tuftByItsMask(cut, photograph, mask), left, top, width, height);
      continue;
    }
    const acrossFine = width * FINER;
    const downFine = height * FINER;
    const work = document.createElement('canvas');
    work.width = acrossFine;
    work.height = downFine;
    const onWork = work.getContext('2d');
    const photograph = photographs.get(cut.photograph);
    if (onWork === null || photograph === undefined) throw new Error('no canvas');
    onWork.imageSmoothingQuality = 'high';
    onWork.translate(acrossFine / 2, downFine / 2);
    onWork.rotate(((cut.turn ?? 0) * Math.PI) / 180);
    const scale = acrossFine / cut.side;
    onWork.scale(scale, scale);
    onWork.drawImage(photograph, -cut.middle[0], -cut.middle[1]);
    onWork.setTransform(1, 0, 0, 1, 0, 0);

    if (cut.kept === 'all') {
      // A photograph of bark is lighter on one side than the other, and one stretch of it is
      // stained where the rest is not: each part of the cut is brought to the whole's own
      // brightness and colour, by what its neighbourhood's are.
      const [partsAcross, partsDown] = cut.levelledOver ?? [4, 4];
      const pixels = onWork.getImageData(0, 0, acrossFine, downFine);
      const { data } = pixels;
      const sums = new Float64Array(partsAcross * partsDown * 3);
      const counts = new Float64Array(partsAcross * partsDown);
      for (let y = 0; y < downFine; y++) {
        for (let x = 0; x < acrossFine; x++) {
          const part =
            Math.floor((y * partsDown) / downFine) * partsAcross +
            Math.floor((x * partsAcross) / acrossFine);
          const i = (y * acrossFine + x) * 4;
          sums[part * 3] += data[i];
          sums[part * 3 + 1] += data[i + 1];
          sums[part * 3 + 2] += data[i + 2];
          counts[part]++;
        }
      }
      const whole = [0, 0, 0];
      for (let part = 0; part < counts.length; part++) {
        for (let channel = 0; channel < 3; channel++) {
          sums[part * 3 + channel] /= counts[part];
          whole[channel] += sums[part * 3 + channel] / counts.length;
        }
      }
      // (the neighbourhood's colour at a dot, between the middles of the parts round it)
      const partAt = (across: number, down: number, channel: number) =>
        sums[
          (Math.min(partsDown - 1, Math.max(0, down)) * partsAcross +
            Math.min(partsAcross - 1, Math.max(0, across))) *
            3 +
            channel
        ];
      for (let y = 0; y < downFine; y++) {
        for (let x = 0; x < acrossFine; x++) {
          const across = (x * partsAcross) / acrossFine - 0.5;
          const down = (y * partsDown) / downFine - 0.5;
          const left = Math.floor(across);
          const top = Math.floor(down);
          const alongX = across - left;
          const alongY = down - top;
          const i = (y * acrossFine + x) * 4;
          for (let channel = 0; channel < 3; channel++) {
            const near =
              (partAt(left, top, channel) * (1 - alongX) +
                partAt(left + 1, top, channel) * alongX) *
                (1 - alongY) +
              (partAt(left, top + 1, channel) * (1 - alongX) +
                partAt(left + 1, top + 1, channel) * alongX) *
                alongY;
            data[i + channel] *= whole[channel] / near;
          }
          const greyed = cut.greyed ?? 0;
          const grey = data[i] * 0.3 + data[i + 1] * 0.6 + data[i + 2] * 0.1;
          for (let channel = 0; channel < 3; channel++) {
            data[i + channel] += (grey - data[i + channel]) * greyed;
          }
        }
      }
      onWork.putImageData(pixels, 0, 0);
    } else {
      const pixels = onWork.getImageData(0, 0, acrossFine, downFine);
      const { data } = pixels;
      const count = acrossFine * downFine;
      // 1 where a dot is the thing's own colour.
      const isOwn = new Uint8Array(count);
      const [withinAcross, withinDown] = cut.within ?? [2, 2];
      for (let i = 0; i < count; i++) {
        const red = data[i * 4];
        const green = data[i * 4 + 1];
        const blue = data[i * 4 + 2];
        const brightest = Math.max(red, green, blue, 1);
        // A leaf, green or yellowed, has far less blue than green; pale sand and sky have nearly
        // as much, and sand in shade has more.
        const lessBlue = (Math.max(red, green) - blue) / brightest;
        const x = ((i % acrossFine) + 0.5) / acrossFine - 0.5;
        const y = (Math.floor(i / acrossFine) + 0.5) / downFine - 0.5;
        // (along the outline from -1 at its left end to 1 at its right, and across it)
        const along = (x * 2) / withinAcross;
        const across = (y * 2) / withinDown;
        // (a saw's edge steps in after each tooth and runs out again to the next, the teeth
        // pointing to the tip, deepest half way along and none at either end; so far in, as a
        // share of the leaf's half width there. It is named here, where the page that does the
        // cutting can read it.)
        const toothDeep = 0.065;
        const alongTheEdge = (along + 1) / 2;
        const toothedBy =
          cut.toothed === undefined
            ? 1
            : 1 -
              toothDeep *
                Math.sin(Math.PI * Math.min(1, Math.max(0, alongTheEdge))) *
                (1 - ((alongTheEdge * cut.toothed) % 1));
        const isWithin =
          cut.withinALeafsOutline === true
            ? Math.abs(along) < 1 &&
              Math.abs(across) <= ((Math.sqrt(1 + along) * (1 - along) ** 0.8) / 1.036) * toothedBy
            : along ** 2 + across ** 2 <= 1;
        // A flower's pink has less green than red or blue.
        const lessGreen = (Math.min(red, blue) - green) / brightest;
        // (a leaf cut from among others is no darker than this: what is, is the shade between them)
        const isLit = brightest > 60;
        const isItsColour =
          cut.kept === 'pink'
            ? lessGreen > 0.08
            : cut.kept === 'yellow'
              ? lessBlue > 0.35 && red >= green * 0.9 && brightest > 100
              : cut.kept === 'white'
                ? // (light, and nearly as much of its weakest colour as of its strongest)
                  brightest > 150 && Math.min(red, green, blue) > brightest * 0.72
                : lessBlue > 0.2 && (cut.kept === 'leaf-on-pale' || (green >= red * 0.97 && isLit));
        isOwn[i] = isItsColour && isWithin ? 1 : 0;
      }
      // What is behind it: every dot not its colour that can be reached from the square's edge.
      // (A white glint in the middle of a leaf cannot, and so stays part of the leaf.)
      const isBehind = new Uint8Array(count);
      const reached: number[] = [];
      const reach = (i: number): void => {
        if (isOwn[i] === 1 || isBehind[i] === 1) return;
        isBehind[i] = 1;
        reached.push(i);
      };
      for (let x = 0; x < acrossFine; x++) {
        reach(x);
        reach(count - 1 - x);
      }
      for (let y = 0; y < downFine; y++) {
        reach(y * acrossFine);
        reach(y * acrossFine + acrossFine - 1);
      }
      for (let i = reached.pop(); i !== undefined; i = reached.pop()) {
        const x = i % acrossFine;
        if (x > 0) reach(i - 1);
        if (x < acrossFine - 1) reach(i + 1);
        if (i >= acrossFine) reach(i - acrossFine);
        if (i < count - acrossFine) reach(i + acrossFine);
      }
      // Of what is left, only the piece that holds the middle: a neighbour's leaf that touches the
      // ellipse's edge and not the thing itself is left out.
      const isKept = new Uint8Array(count);
      const middle = Math.floor(downFine / 2) * acrossFine + Math.floor(acrossFine / 2);
      const keep = (i: number): void => {
        if (isBehind[i] === 1 || isKept[i] === 1) return;
        isKept[i] = 1;
        reached.push(i);
      };
      // (the middle itself may be a gap between leaves: begin from a small square round it)
      for (let dy = -6; dy <= 6; dy++) {
        for (let dx = -6; dx <= 6; dx++) keep(middle + dy * acrossFine + dx);
      }
      for (let i = reached.pop(); i !== undefined; i = reached.pop()) {
        const x = i % acrossFine;
        if (x > 0) keep(i - 1);
        if (x < acrossFine - 1) keep(i + 1);
        if (i >= acrossFine) keep(i - acrossFine);
        if (i < count - acrossFine) keep(i + acrossFine);
      }
      // A ragged edge rounded off: a dot is kept if most of the dots within reach of it are.
      const reachOfSmoothing = Math.round((cut.smoothed ?? 0) * FINER);
      if (reachOfSmoothing > 0) {
        // (how many are kept above and to the left of each dot, to count a square's in four reads)
        const acrossSums = acrossFine + 1;
        const keptBefore = new Uint32Array(acrossSums * (downFine + 1));
        for (let y = 0; y < downFine; y++) {
          let inRow = 0;
          for (let x = 0; x < acrossFine; x++) {
            inRow += isKept[y * acrossFine + x];
            keptBefore[(y + 1) * acrossSums + x + 1] = keptBefore[y * acrossSums + x + 1] + inRow;
          }
        }
        const most = (2 * reachOfSmoothing + 1) ** 2 / 2;
        for (let y = 0; y < downFine; y++) {
          const top = Math.max(0, y - reachOfSmoothing);
          const foot = Math.min(downFine, y + reachOfSmoothing + 1);
          for (let x = 0; x < acrossFine; x++) {
            const left = Math.max(0, x - reachOfSmoothing);
            const right = Math.min(acrossFine, x + reachOfSmoothing + 1);
            const keptRound =
              keptBefore[foot * acrossSums + right] -
              keptBefore[top * acrossSums + right] -
              keptBefore[foot * acrossSums + left] +
              keptBefore[top * acrossSums + left];
            isKept[y * acrossFine + x] = keptRound > most ? 1 : 0;
          }
        }
      }
      // Its outermost dots are half sand: one ring of them is taken off.
      const isInside = new Uint8Array(count);
      for (let i = 0; i < count; i++) {
        if (isKept[i] === 0) continue;
        const x = i % acrossFine;
        const hasAllFour =
          x > 0 &&
          x < acrossFine - 1 &&
          i >= acrossFine &&
          i < count - acrossFine &&
          isKept[i - 1] === 1 &&
          isKept[i + 1] === 1 &&
          isKept[i - acrossFine] === 1 &&
          isKept[i + acrossFine] === 1;
        isInside[i] = hasAllFour ? 1 : 0;
      }
      // What is cut away takes the colour of the nearest dot kept, a ring at a time, so that
      // the picture's smaller copies, which mix a leaf's edge with what is beside it, mix leaf
      // with leaf and not with sand.
      let ring: number[] = [];
      const isColoured = Uint8Array.from(isInside);
      if (cut.withoutGlints === true) {
        // A glint is nearly white, and the dots round it are half glint: it and two rings round
        // it are coloured afresh, as what is cut away is, from the leaf beside them.
        const isGlint = new Uint8Array(count);
        for (let i = 0; i < count; i++) {
          const brightest = Math.max(data[i * 4], data[i * 4 + 1], data[i * 4 + 2]);
          const weakest = Math.min(data[i * 4], data[i * 4 + 1], data[i * 4 + 2]);
          if (isInside[i] === 1 && brightest > 200 && weakest > brightest * 0.7) isGlint[i] = 1;
        }
        for (let rings = 0; rings < 2 * FINER; rings++) {
          const wider = Uint8Array.from(isGlint);
          for (let i = acrossFine; i < count - acrossFine; i++) {
            if (isGlint[i] === 1) {
              wider[i - 1] = 1;
              wider[i + 1] = 1;
              wider[i - acrossFine] = 1;
              wider[i + acrossFine] = 1;
            }
          }
          isGlint.set(wider);
        }
        for (let i = 0; i < count; i++) if (isGlint[i] === 1) isColoured[i] = 0;
      }
      for (let i = 0; i < count; i++) if (isColoured[i] === 1) ring.push(i);
      for (let rings = 0; rings < 24 && ring.length > 0; rings++) {
        const next: number[] = [];
        for (const i of ring) {
          const x = i % acrossFine;
          const neighbours = [
            x > 0 ? i - 1 : -1,
            x < acrossFine - 1 ? i + 1 : -1,
            i - acrossFine,
            i + acrossFine,
          ];
          for (const n of neighbours) {
            if (n < 0 || n >= count || isColoured[n] === 1) continue;
            isColoured[n] = 1;
            data[n * 4] = data[i * 4];
            data[n * 4 + 1] = data[i * 4 + 1];
            data[n * 4 + 2] = data[i * 4 + 2];
            next.push(n);
          }
        }
        ring = next;
      }
      for (let i = 0; i < count; i++) data[i * 4 + 3] = isInside[i] === 1 ? 255 : 0;
      onWork.putImageData(pixels, 0, 0);
    }
    onSheet.imageSmoothingQuality = 'high';
    onSheet.drawImage(work, left, top, width, height);
  }

  if (lapsAcross > 0) {
    // The columns over the sheet's width are what comes after its last column in the
    // photograph: its first columns are faded from those into themselves.
    const pixels = onSheet.getImageData(0, 0, sheet.width, sheet.height);
    const { data } = pixels;
    for (let row = 0; row < sheet.height; row++) {
      for (let column = 0; column < lapsAcross; column++) {
        const own = column / lapsAcross;
        const to = (row * sheet.width + column) * 4;
        const from = (row * sheet.width + size[0] + column) * 4;
        for (let channel = 0; channel < 3; channel++) {
          data[to + channel] = data[to + channel] * own + data[from + channel] * (1 - own);
        }
      }
    }
    onSheet.putImageData(pixels, 0, 0);
    const kept = onSheet.getImageData(0, 0, size[0], sheet.height);
    sheet.width = size[0];
    onSheet.putImageData(kept, 0, 0);
  }
  if (lapsDown > 0) {
    // The rows over the sheet's height are what comes after its last row in the photograph: its
    // first rows are faded from those into themselves, so that the last row runs on into the first.
    const pixels = onSheet.getImageData(0, 0, sheet.width, sheet.height);
    const { data } = pixels;
    const rowLength = sheet.width * 4;
    for (let row = 0; row < lapsDown; row++) {
      const own = row / lapsDown;
      const from = (size[1] + row) * rowLength;
      const to = row * rowLength;
      for (let i = 0; i < rowLength; i++)
        data[to + i] = data[to + i] * own + data[from + i] * (1 - own);
    }
    onSheet.putImageData(pixels, 0, 0);
    const kept = onSheet.getImageData(0, 0, sheet.width, size[1]);
    sheet.height = size[1];
    onSheet.putImageData(kept, 0, 0);
  }
  if (joinedAtRows.length > 0) {
    // Each row near a join is mixed with the row as far the other side of it, half and half at
    // the join and less with every row further off.
    const FADED_OVER = 14;
    const pixels = onSheet.getImageData(0, 0, sheet.width, sheet.height);
    const before = Uint8ClampedArray.from(pixels.data);
    const rowAt = (row: number) => ((row + sheet.height) % sheet.height) * sheet.width * 4;
    for (const join of joinedAtRows) {
      for (let off = 0; off < FADED_OVER; off++) {
        const share = 0.5 * (1 - off / FADED_OVER);
        const above = rowAt(join - 1 - off);
        const below = rowAt(join + off);
        for (let i = 0; i < sheet.width * 4; i++) {
          pixels.data[above + i] = before[above + i] * (1 - share) + before[below + i] * share;
          pixels.data[below + i] = before[below + i] * (1 - share) + before[above + i] * share;
        }
      }
    }
    onSheet.putImageData(pixels, 0, 0);
  }

  const look = document.createElement('canvas');
  [look.width, look.height] = size;
  const onLook = look.getContext('2d');
  if (onLook === null) throw new Error('no canvas');
  onLook.fillStyle = '#e020c0';
  onLook.fillRect(0, 0, look.width, look.height);
  onLook.drawImage(sheet, 0, 0);
  const kept = onSheet.getImageData(0, 0, sheet.width, sheet.height).data;
  const sum = [0, 0, 0, 0];
  for (let i = 0; i < kept.length; i += 4) {
    if (kept[i + 3] < 128) continue;
    sum[0] += kept[i];
    sum[1] += kept[i + 1];
    sum[2] += kept[i + 2];
    sum[3]++;
  }
  return {
    webp: sheet.toDataURL('image/webp', quality),
    look: look.toDataURL('image/png'),
    mean: [sum[0] / sum[3], sum[1] / sum[3], sum[2] / sum[3]],
  };
}

function bytesOf(dataUrl: string): Buffer {
  return Buffer.from(dataUrl.slice(dataUrl.indexOf(',') + 1), 'base64');
}

async function cutSheet(page: Page, sheet: Sheet): Promise<void> {
  const cuts = sheet.cuts.map((cut) => ({
    ...cut,
    photograph: asDataUrl(path.join(PHOTOS, sources[cut.from].file)),
    maskPhotograph:
      cut.mask === undefined ? undefined : asDataUrl(path.join(PHOTOS, sources[cut.mask].file)),
  }));
  const drawn = await page.evaluate(drawSheet, [
    sheet.size,
    cuts,
    WEBP_QUALITY,
    sheet.joinedAtRows ?? [],
    sheet.lapsDown ?? 0,
    sheet.lapsAcross ?? 0,
  ] as const);
  const webp = bytesOf(drawn.webp);
  writeFileSync(path.join(PICTURES, `${sheet.name}.webp`), webp);
  console.log(
    `${sheet.name}: ${sheet.cuts.length} cuts, ${(webp.length / 1024).toFixed(0)} kB, ` +
      `mean colour ${drawn.mean.map((part) => part.toFixed(0)).join(' ')}`,
  );
  if (values.look !== undefined) {
    mkdirSync(values.look, { recursive: true });
    writeFileSync(path.join(values.look, `${sheet.name}.png`), bytesOf(drawn.look));
  }
}

mkdirSync(PICTURES, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage();
page.on('console', (message) => {
  console.log(`   ${message.text()}`);
});
for (const sheet of chosen) await cutSheet(page, sheet);
await browser.close();
writeCredits();
