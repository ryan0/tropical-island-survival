import type { BufferGeometry } from 'three';
import { createCanvas, type Canvas } from '../../core/canvas';
import type { Rgb } from '../../core/maths';
import type { Random } from '../../core/random';

// The pictures on the tufts' cards. A tuft's on land is drawn from its own tussock of blades
// (`drawTussockFromItsBlades`); the sea grass's is painted, in units, 128 to a side, at twice as
// many pixels to keep the detail, its blades growing up from the bottom edge. Colours here are
// red, green, blue from 0 to 255.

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

/** A tussock's picture is this many dots across and down: its blades are a dot or two wide. */
const TUSSOCK_PICTURE = [512, 256] as const;

/** How much of a tussock its cards' picture holds: so wide and so tall, in the tussock's own metres. */
export interface TussocksRoom {
  across: number;
  tall: number;
}

// A tussock's furthest blade or two are left out of the room its picture takes: this share of
// its corners are within it.
const WITHIN_THE_PICTURE = 0.985;

/** The room a tussock of blades takes, but for its few furthest tips (`createTussock`'s shape). */
export function roomOfTussock(tussock: BufferGeometry): TussocksRoom {
  const positions = tussock.getAttribute('position');
  const out: number[] = [];
  const up: number[] = [];
  for (let corner = 0; corner < positions.count; corner++) {
    out.push(Math.hypot(positions.getX(corner), positions.getZ(corner)));
    up.push(positions.getY(corner));
  }
  const reached = (amounts: number[]) =>
    amounts.sort((a, b) => a - b)[Math.floor(amounts.length * WITHIN_THE_PICTURE)];
  return { across: 2 * reached(out), tall: reached(up) };
}

/**
 * A tussock for a card, drawn from the tussock itself: its every blade as it is seen from
 * beside it, the furthest first, in the colours its blades wear (`blades` is their picture,
 * `bladesInItsColours`). So what stands on a card far off is a flat picture of what stands
 * there in blades near the eye, of one outline, one tone and one thickness.
 *
 * (A card's picture was real tufts of another grass, scanned side on, and a tussock's blades
 * were ours: walking up to one, "a full, pale, fuzzy mound" shrank away at five paces and "a
 * flat, darker, sparse starburst" stood in its place. "The transitions on the grass are far too
 * obvious and jarring", Ryan, 8 December 2026; three judges had said "near and far are two
 * different plants".)
 */
export function drawTussockFromItsBlades(
  tussock: BufferGeometry,
  blades: HTMLCanvasElement,
  room: TussocksRoom,
): HTMLCanvasElement {
  const [width, height] = TUSSOCK_PICTURE;
  const { canvas, context } = createCanvas(width, height, 'a tussock');
  const positions = tussock.getAttribute('position');
  const shades = tussock.getAttribute('color');
  const places = tussock.getAttribute('uv');
  const corners = tussock.getIndex();
  const onBlades = blades.getContext('2d');
  if (corners === null || onBlades === null) throw new Error('a tussock that cannot be drawn');
  const dots = onBlades.getImageData(0, 0, blades.width, blades.height).data;
  const triangles = corners.count / 3;
  const depth = (triangle: number) =>
    positions.getZ(corners.getX(triangle * 3)) +
    positions.getZ(corners.getX(triangle * 3 + 1)) +
    positions.getZ(corners.getX(triangle * 3 + 2));
  // (seen from where z is greatest: the least z is the furthest, and is drawn first)
  const furthestFirst = Array.from({ length: triangles }, (_, triangle) => triangle).sort(
    (a, b) => depth(a) - depth(b),
  );
  // (a hair's width of the same colour round each triangle: two that share an edge were
  // parted by a clear line)
  context.lineWidth = 0.7;
  context.lineJoin = 'round';
  for (const triangle of furthestFirst) {
    const [a, b, c] = [0, 1, 2].map((corner) => corners.getX(triangle * 3 + corner));
    const across = (corner: number) => (positions.getX(corner) / room.across + 0.5) * width;
    const down = (corner: number) => (1 - positions.getY(corner) / room.tall) * height;
    // The colour its blade's picture has at the triangle's middle, as shaded as its corners are.
    const column = Math.min(
      blades.width - 1,
      Math.floor(((places.getX(a) + places.getX(b) + places.getX(c)) / 3) * blades.width),
    );
    const row = Math.min(
      blades.height - 1,
      Math.floor((1 - (places.getY(a) + places.getY(b) + places.getY(c)) / 3) * blades.height),
    );
    const dot = (row * blades.width + column) * 4;
    const colour = rgb(
      (dots[dot] * (shades.getX(a) + shades.getX(b) + shades.getX(c))) / 3,
      (dots[dot + 1] * (shades.getY(a) + shades.getY(b) + shades.getY(c))) / 3,
      (dots[dot + 2] * (shades.getZ(a) + shades.getZ(b) + shades.getZ(c))) / 3,
    );
    context.fillStyle = colour;
    context.strokeStyle = colour;
    context.beginPath();
    context.moveTo(across(a), down(a));
    context.lineTo(across(b), down(b));
    context.lineTo(across(c), down(c));
    context.closePath();
    context.fill();
    context.stroke();
  }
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
