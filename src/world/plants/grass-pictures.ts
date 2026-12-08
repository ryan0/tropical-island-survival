import { createCanvas, type Canvas } from '../../core/canvas';
import { FULL_TURN, type Rgb } from '../../core/maths';
import type { Random } from '../../core/random';
import type { TuftLaid } from './grass-config';
import { TUFT_BOXES } from './grass-tuft-boxes';

// The pictures on the tufts' cards. Each is drawn in units, 128 to a side, at twice as many
// pixels to keep the detail; blades grow up from the bottom edge. Colours here are red, green,
// blue from 0 to 255.

interface Blade {
  /** Where its foot is along the bottom edge. */
  root: number;
  width: number;
  height: number;
  /** How far its tip is to the side of its foot. */
  lean: number;
  /** The colour of its tip; it darkens towards its foot. */
  colour: Rgb;
}

interface SeedHead {
  x: number;
  y: number;
  tilt: number;
  colour: Rgb;
}

const UNITS = 128;
const PIXELS = 256;
const BOTTOM = UNITS;

function startPicture(): Canvas {
  const picture = createCanvas(PIXELS, PIXELS, 'the grass');
  picture.context.scale(PIXELS / UNITS, PIXELS / UNITS);
  return picture;
}

/** A colour as the canvas takes it; a channel above 255 is held at 255. */
function rgb(red: number, green: number, blue: number): string {
  const channel = (value: number) => Math.round(Math.min(255, value));
  return `rgb(${channel(red)},${channel(green)},${channel(blue)})`;
}

/** A blade: a sliver curving up from its foot to its tip, dark at the foot and light at the tip. */
function drawBlade(context: CanvasRenderingContext2D, blade: Blade): void {
  const { root, width, height, lean } = blade;
  const [red, green, blue] = blade.colour;
  const shading = context.createLinearGradient(0, BOTTOM, 0, BOTTOM - height);
  shading.addColorStop(0, rgb(red * 0.46, green * 0.5, blue * 0.42));
  shading.addColorStop(0.5, rgb(red * 0.78, green * 0.8, blue * 0.74));
  shading.addColorStop(1, rgb(red, green, blue));
  context.fillStyle = shading;
  context.beginPath();
  context.moveTo(root - width / 2, BOTTOM);
  context.quadraticCurveTo(
    root - width / 2 + lean * 0.35,
    BOTTOM - height * 0.6,
    root + lean,
    BOTTOM - height,
  );
  context.quadraticCurveTo(
    root + width / 2 + lean * 0.45,
    BOTTOM - height * 0.55,
    root + width / 2,
    BOTTOM,
  );
  context.closePath();
  context.fill();
}

function drawSeedHead(context: CanvasRenderingContext2D, seedHead: SeedHead): void {
  context.save();
  context.translate(seedHead.x, seedHead.y);
  context.rotate(seedHead.tilt);
  context.fillStyle = rgb(...seedHead.colour);
  context.beginPath();
  // (a thin spike: half as wide again, on a card drawn two and three times its size, a head
  // was "a cattail club")
  context.ellipse(0, 0, 0.95, 7, 0, 0, FULL_TURN);
  context.fill();
  context.restore();
}

// One of the scanned tufts laid into a tussock's picture (`TuftLaid`): which
// (grass-tuft-boxes.ts), where its middle is across the picture and how wide and tall it is
// there, as shares of the picture's width and height. It stands on the picture's foot. `dried`
// is the tuft all dead, of straw; `light` what its colours are multiplied by.

/** The five scanned tufts in one grass's colours: as they are, and each all dead. */
export interface TuftsInItsColours {
  alive: HTMLCanvasElement;
  dried: HTMLCanvasElement;
}

// (a dot of a scanned tuft is up to twice as light as its kind; so much of that is kept, that a
// light green's lightest dots are not all one white)
const A_TUFTS_LIGHTS_KEPT = 0.8;

/**
 * The sheet of scanned tufts (tools/plant-pictures, `grass-tufts`) in one grass's colours. The
 * sheet says what each dot is made of: how far it is living or dead, and how light beside its
 * kind. `green` and `straw` are multiples of the tuft's own colour.
 */
export function tuftsInItsColours(
  sheet: HTMLImageElement,
  green: Rgb,
  straw: Rgb,
): TuftsInItsColours {
  const coloured = (isDried: boolean): HTMLCanvasElement => {
    const { canvas, context } = createCanvas(sheet.naturalWidth, sheet.naturalHeight, 'the tufts');
    context.drawImage(sheet, 0, 0);
    const dots = context.getImageData(0, 0, canvas.width, canvas.height);
    const { data } = dots;
    for (let at = 0; at < data.length; at += 4) {
      const light = 1 + (data[at] / 128 - 1) * A_TUFTS_LIGHTS_KEPT;
      const living = isDried ? 0 : data[at + 1] / 255;
      for (let channel = 0; channel < 3; channel++) {
        data[at + channel] =
          255 * (straw[channel] + (green[channel] - straw[channel]) * living) * light;
      }
    }
    context.putImageData(dots, 0, 0);
    return canvas;
  };
  return { alive: coloured(false), dried: coloured(true) };
}

/** A tussock's picture is this many dots across and down: its blades are a dot or two wide. */
const TUSSOCK_PICTURE = [512, 256] as const;
// A tussock is darker down among its blades: its picture's foot is this dark, and it is all
// light from this share of its height up.
const DARK_AT_ITS_FOOT = 0.55;
const LIGHT_FROM = 0.45;

/**
 * A tussock for a card, made of real tufts: the scanned ones laid over one another, the first
 * behind, each standing on the picture's foot. The dead are laid first and widest, under and
 * outside the green, and the picture darkens towards its foot.
 *
 * (It was painted: a hundred slivers fanned from one foot, each of one colour. On a card near
 * the eye those were "broad flat blades", and the card "cut paper".)
 */
export function drawTussockOfTufts(
  tufts: TuftsInItsColours,
  laid: readonly TuftLaid[],
): HTMLCanvasElement {
  const [width, height] = TUSSOCK_PICTURE;
  const { canvas, context } = createCanvas(width, height, 'a tussock');
  context.imageSmoothingQuality = 'high';
  for (const { tuft, middle, across, tall, flipped, dried, light } of laid) {
    const [left, top, boxWidth, boxHeight] = TUFT_BOXES[tuft];
    context.save();
    context.translate(middle * width, height);
    context.scale(flipped === true ? -1 : 1, 1);
    context.filter = light === undefined ? 'none' : `brightness(${light})`;
    context.drawImage(
      dried === true ? tufts.dried : tufts.alive,
      left,
      top,
      boxWidth,
      boxHeight,
      (-across * width) / 2,
      -tall * height,
      across * width,
      tall * height,
    );
    context.restore();
  }
  // (only where a tuft was drawn: the clear stays clear)
  context.globalCompositeOperation = 'source-atop';
  const shade = context.createLinearGradient(0, height, 0, height * (1 - LIGHT_FROM));
  shade.addColorStop(0, `rgba(0,0,0,${1 - DARK_AT_ITS_FOOT})`);
  shade.addColorStop(1, 'rgba(0,0,0,0)');
  context.fillStyle = shade;
  context.fillRect(0, 0, width, height);
  context.globalCompositeOperation = 'source-over';
  return canvas;
}

/** Pale seed heads on a tussock's picture, each a thin spike at this share of the picture across and up. */
export function drawSeedHeadsOn(
  picture: HTMLCanvasElement,
  heads: readonly (readonly [across: number, up: number, tilt: number])[],
  colour: Rgb,
): void {
  const context = picture.getContext('2d');
  if (context === null) throw new Error('a tussock that cannot be drawn on');
  context.save();
  // (drawSeedHead draws in the units of a picture 128 to a side)
  context.scale(picture.width / UNITS, picture.height / UNITS);
  for (const [across, up, tilt] of heads) {
    drawSeedHead(context, { x: across * UNITS, y: (1 - up) * UNITS, tilt, colour });
  }
  context.restore();
}

/** Sea grass: a few broad ribbons spread across the card. */
export function drawSeaGrass(random: Random): HTMLCanvasElement {
  const { canvas, context } = startPicture();
  for (let i = 0; i < 16; i++) {
    const root = 20 + random() * 88;
    const width = 7 + random() * 6;
    const height = 80 + random() * 46;
    const lean = (random() - 0.5) * 30;
    const colour: Rgb = [150 + random() * 40, 200 + random() * 40, 120 + random() * 40];
    drawBlade(context, { root, width, height, lean, colour });
  }
  return canvas;
}
