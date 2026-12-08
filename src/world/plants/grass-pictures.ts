import { createCanvas, type Canvas } from '../../core/canvas';
import { FULL_TURN, type Rgb } from '../../core/maths';
import type { Random } from '../../core/random';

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
const MIDDLE = UNITS / 2;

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

/**
 * A dome of blades for a card: each leans as far aside as it will and is the shorter for it, so
 * that their tips trace a low arch from the sand on one side to the sand on the other; the dead
 * ones, of straw, are drawn first and lie lowest, under and outside the green.
 */
function drawDome(
  context: CanvasRenderingContext2D,
  random: Random,
  dome: {
    blades: number;
    deadShare: number;
    /** How far across its foot is, how far aside its tips reach, and how tall it stands (units). */
    foot: number;
    reach: number;
    tall: number;
    widths: readonly [least: number, spread: number];
    green: () => Rgb;
    straw: () => Rgb;
  },
): void {
  const dead = Math.round(dome.blades * dome.deadShare);
  for (let i = 0; i < dome.blades; i++) {
    const isDead = i < dead;
    const root = MIDDLE + (random() - 0.5) * dome.foot;
    // (the dead lie out further and lower than the green)
    const aside = (random() * 2 - 1) * (isDead ? 1 : 0.85);
    const arch = Math.sqrt(Math.max(0, 1 - aside * aside));
    const height =
      dome.tall * (isDead ? 0.3 + 0.4 * random() : 0.45 + 0.55 * random()) * (0.3 + 0.7 * arch);
    const width = dome.widths[0] + random() * dome.widths[1];
    drawBlade(context, {
      root,
      width,
      height,
      lean: aside * dome.reach,
      colour: isDead ? dome.straw() : dome.green(),
    });
  }
}

/** Turf: a low tussock, many fine blades arching out all round from one crowded base, a third of them dry. */
export function drawTurf(random: Random): HTMLCanvasElement {
  const { canvas, context } = startPicture();
  drawDome(context, random, {
    blades: 110,
    deadShare: 0.45,
    foot: 30,
    reach: 54,
    tall: 104,
    widths: [1.2, 1.5],
    green: () => [205 + random() * 40, 236 + random() * 19, 185 + random() * 30],
    straw: () => [250, 226 + random() * 12, 150 + random() * 20],
  });
  return canvas;
}

/** Taller grass, every third blade tipped with a pale seed head. */
export function drawSeedHeadGrass(random: Random): HTMLCanvasElement {
  const { canvas, context } = startPicture();
  for (let i = 0; i < 40; i++) {
    const root = MIDDLE + (random() - 0.5) * 46;
    const height = 60 + random() * 62;
    const lean = (root - MIDDLE) * (0.6 + random() * 0.8) + (random() - 0.5) * 24;
    const width = 1.5 + random() * 1.5;
    const colour: Rgb = [225 + random() * 25, 240, 198 + random() * 20];
    drawBlade(context, { root, width, height, lean, colour });
    if (i % 3 !== 0) continue;

    const seedHead: SeedHead = {
      x: root + lean,
      y: BOTTOM - height + 4,
      tilt: lean * 0.012,
      colour: [238 + random() * 12, 222, 165],
    };
    drawSeedHead(context, seedHead);
  }
  return canvas;
}

/**
 * Dune grass, the atoll's bunchgrass: a low dome of fine pale blades from a broad foot, half of
 * them dead straw. (Thirty-four long blades splayed from a narrow base, all green, were "a V of
 * straight blades from one point... the same neat all-green shuttlecock".)
 */
export function drawDuneGrass(random: Random): HTMLCanvasElement {
  const { canvas, context } = startPicture();
  drawDome(context, random, {
    blades: 96,
    deadShare: 0.5,
    foot: 26,
    reach: 58,
    tall: 112,
    widths: [0.9, 1.1],
    green: () => [142 + random() * 14, 162 + random() * 12, 142 + random() * 16],
    straw: () => [220, 204 + random() * 12, 172 + random() * 18],
  });
  return canvas;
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
