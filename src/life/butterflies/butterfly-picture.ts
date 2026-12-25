import { createCanvas } from '../../core/canvas';
import { FULL_TURN } from '../../core/maths';

// The picture the butterflies wear: the right wings of four kinds that live on the Pacific's
// atolls, seen from above, their fronts upwards and half of the body along the left edge. The left
// wings are the same turned over.

const CELL = 256;
const [ACROSS, DOWN] = [2, 2];

/** A spot on a wing, in shares of the kind's square: its place, how large, and its rings from the outermost in. */
interface Spot {
  at: readonly [across: number, up: number];
  radius: number;
  rings: readonly string[];
}

interface Kind {
  /** The wing's colour by the body and towards its edge. */
  ground: readonly [string, string];
  veins: string | null;
  /** The dark band along the wings' outer edge, and how wide it is. */
  margin: { colour: string; width: number };
  /** Pale dots along that band. */
  dots: string | null;
  /** The dark corner of the forewing. */
  tip: string | null;
  spots: readonly Spot[];
  body: string;
}

const BLUE_MOON: Kind = {
  ground: ['#2a201b', '#17110f'],
  veins: null,
  margin: { colour: '#3b2f27', width: 14 },
  dots: null,
  tip: null,
  spots: [
    { at: [0.52, 0.66], radius: 0.105, rings: ['#3d46b8', '#f1f2fb'] },
    { at: [0.79, 0.83], radius: 0.045, rings: ['#3d46b8', '#eef0fa'] },
    { at: [0.36, 0.29], radius: 0.145, rings: ['#3a45bf', '#8790dd', '#f3f4fc'] },
  ],
  body: '#15100d',
};
const WANDERER: Kind = {
  ground: ['#cf6a1c', '#dd7a22'],
  veins: '#1d130c',
  margin: { colour: '#1a110c', width: 30 },
  dots: '#f3ece0',
  tip: '#1a110c',
  spots: [
    { at: [0.72, 0.86], radius: 0.028, rings: ['#f0d9b8'] },
    { at: [0.8, 0.8], radius: 0.024, rings: ['#f0d9b8'] },
  ],
  body: '#15100d',
};
const ARGUS: Kind = {
  ground: ['#6d5434', '#8a6b42'],
  veins: null,
  margin: { colour: '#5a4630', width: 18 },
  dots: '#cbb58c',
  tip: null,
  spots: [
    { at: [0.36, 0.67], radius: 0.05, rings: ['#4a3420', '#c96a26'] },
    { at: [0.51, 0.74], radius: 0.045, rings: ['#4a3420', '#c96a26'] },
    { at: [0.67, 0.68], radius: 0.075, rings: ['#cf7428', '#17100c', '#7f93d8'] },
    { at: [0.52, 0.36], radius: 0.07, rings: ['#cf7428', '#17100c', '#7f93d8'] },
    { at: [0.36, 0.2], radius: 0.07, rings: ['#cf7428', '#17100c', '#7f93d8'] },
  ],
  body: '#3b2d1f',
};
const PEA_BLUE: Kind = {
  ground: ['#8494cf', '#7480b4'],
  veins: null,
  margin: { colour: '#574b44', width: 16 },
  dots: null,
  tip: null,
  spots: [
    { at: [0.36, 0.12], radius: 0.035, rings: ['#b9c0e2', '#1c1715'] },
    { at: [0.46, 0.15], radius: 0.028, rings: ['#b9c0e2', '#1c1715'] },
  ],
  body: '#4c4a55',
};
const BUTTERFLY_KINDS = [BLUE_MOON, WANDERER, ARGUS, PEA_BLUE] as const;

/** Where a kind's square lies in the picture, as three.js reads one: across from the left and up from the foot. */
export function whereAButterflyIs(kind: number) {
  const inset = 1 / CELL;
  const column = kind % ACROSS;
  const row = Math.floor(kind / ACROSS);
  return {
    left: (column + inset) / ACROSS,
    right: (column + 1 - inset) / ACROSS,
    foot: 1 - (row + 1 - inset) / DOWN,
    top: 1 - (row + inset) / DOWN,
  };
}

function forewing(context: CanvasRenderingContext2D): void {
  context.beginPath();
  context.moveTo(0, 0.44 * CELL);
  context.bezierCurveTo(0.3 * CELL, 0.2 * CELL, 0.62 * CELL, 0.04 * CELL, 0.9 * CELL, 0.05 * CELL);
  context.quadraticCurveTo(1.0 * CELL, 0.07 * CELL, 0.95 * CELL, 0.19 * CELL);
  context.quadraticCurveTo(0.83 * CELL, 0.34 * CELL, 0.82 * CELL, 0.5 * CELL);
  context.quadraticCurveTo(0.45 * CELL, 0.62 * CELL, 0, 0.55 * CELL);
  context.closePath();
}
function hindwing(context: CanvasRenderingContext2D): void {
  context.beginPath();
  context.moveTo(0, 0.5 * CELL);
  context.bezierCurveTo(0.3 * CELL, 0.44 * CELL, 0.6 * CELL, 0.44 * CELL, 0.7 * CELL, 0.55 * CELL);
  context.bezierCurveTo(
    0.78 * CELL,
    0.72 * CELL,
    0.64 * CELL,
    0.94 * CELL,
    0.4 * CELL,
    0.97 * CELL,
  );
  context.bezierCurveTo(0.2 * CELL, 0.98 * CELL, 0.08 * CELL, 0.84 * CELL, 0.02 * CELL, 0.7 * CELL);
  context.closePath();
}

/** Ways from the body out to the wing's edge, for its veins. */
const VEINS = {
  fore: [0.1, 0.2, 0.32, 0.44, 0.52].map((down) => [0.93, down] as const),
  hind: [
    [0.72, 0.62],
    [0.69, 0.78],
    [0.55, 0.93],
    [0.34, 0.98],
  ] as const,
} as const;

type Context = CanvasRenderingContext2D;

function paintGround(context: Context, [byTheBody, atTheEdge]: Kind['ground']): void {
  const outwards = context.createRadialGradient(0, 0.5 * CELL, 0, 0, 0.5 * CELL, 0.95 * CELL);
  outwards.addColorStop(0.1, byTheBody);
  outwards.addColorStop(1, atTheEdge);
  context.fillStyle = outwards;
  context.fill();
}

function paintTip(context: Context, colour: string): void {
  context.fillStyle = colour;
  context.beginPath();
  context.arc(0.98 * CELL, 0.02 * CELL, 0.36 * CELL, 0, FULL_TURN);
  context.fill();
}

function paintVeins(
  context: Context,
  colour: string,
  ends: readonly (readonly [number, number])[],
): void {
  context.strokeStyle = colour;
  context.lineWidth = 3.5;
  for (const [across, down] of ends) {
    context.beginPath();
    context.moveTo(0.04 * CELL, 0.5 * CELL);
    context.quadraticCurveTo(
      0.45 * CELL,
      (0.5 + (down - 0.5) * 0.45) * CELL,
      across * CELL,
      down * CELL,
    );
    context.stroke();
  }
}

/** The dark band and its dots: strokes along the outline, half of them cut off; not where the wing leaves the body. */
function paintMargin(
  context: Context,
  outline: (context: Context) => void,
  { margin, dots }: Kind,
): void {
  outline(context);
  context.strokeStyle = margin.colour;
  context.lineWidth = 2 * margin.width;
  context.stroke();
  if (dots === null) return;
  outline(context);
  context.strokeStyle = dots;
  context.lineWidth = margin.width * 0.9;
  context.setLineDash([4, 13]);
  context.stroke();
  context.setLineDash([]);
}

function paintRoot(context: Context, colour: string): void {
  const root = context.createLinearGradient(0, 0, 0.3 * CELL, 0);
  root.addColorStop(0, colour);
  root.addColorStop(1, 'rgba(0,0,0,0)');
  context.fillStyle = root;
  context.fillRect(0, 0, 0.3 * CELL, CELL);
}

function paintSpot(context: Context, { at: [across, up], radius, rings }: Spot): void {
  for (const [ring, colour] of rings.entries()) {
    context.fillStyle = colour;
    context.beginPath();
    const size = radius * CELL * (1 - 0.4 * ring);
    context.ellipse(across * CELL, (1 - up) * CELL, size, size * 0.85, 0.5, 0, FULL_TURN);
    context.fill();
  }
}

function paintWing(context: Context, kind: Kind, isFore: boolean): void {
  const outline = isFore ? forewing : hindwing;
  context.save();
  outline(context);
  paintGround(context, kind.ground);
  context.clip();
  if (kind.tip !== null && isFore) paintTip(context, kind.tip);
  if (kind.veins !== null) paintVeins(context, kind.veins, isFore ? VEINS.fore : VEINS.hind);
  paintMargin(context, outline, kind);
  paintRoot(context, kind.ground[0]);
  for (const spot of kind.spots) {
    if (spot.at[1] > 0.5 === isFore) paintSpot(context, spot);
  }
  context.restore();
}

export function paintButterflies(): HTMLCanvasElement {
  const { canvas, context } = createCanvas(ACROSS * CELL, DOWN * CELL, 'the butterflies');
  for (const [number, kind] of BUTTERFLY_KINDS.entries()) {
    context.save();
    context.translate((number % ACROSS) * CELL, Math.floor(number / ACROSS) * CELL);
    context.beginPath();
    context.rect(0, 0, CELL, CELL);
    context.clip();
    paintWing(context, kind, false);
    paintWing(context, kind, true);
    context.fillStyle = kind.body;
    context.beginPath();
    context.ellipse(0, 0.42 * CELL, 0.055 * CELL, 0.13 * CELL, 0, 0, FULL_TURN);
    context.ellipse(0, 0.66 * CELL, 0.038 * CELL, 0.2 * CELL, 0, 0, FULL_TURN);
    context.fill();
    context.restore();
  }
  return canvas;
}
