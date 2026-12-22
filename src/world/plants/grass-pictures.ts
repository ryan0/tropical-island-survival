import type { BufferAttribute, BufferGeometry } from 'three';
import { createCanvas, type Canvas } from '../../core/canvas';
import type { Rgb } from '../../core/maths';
import type { Random } from '../../core/random';

// The pictures on the tufts' cards. A tuft's on land is drawn from its own tussock of blades
// (`drawTussockOnCards`); the sea grass's is painted, in units, 128 to a side, at twice as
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

/** Each of a tussock's cards has a picture this many dots across and down: its blades are a dot or two wide. */
const CARDS_PICTURE = [384, 192] as const;

/** How much of a tussock its cards' picture holds: so wide and so tall, in the tussock's own metres. */
export interface TussocksRoom {
  across: number;
  tall: number;
}

// A tussock's furthest blade or two are left out of the room its picture takes: this share of
// its corners are within it across, and this share up. (Its height goes by few: only its upright
// blades' tips are near it, and cut as its reach is a tuft of cards stood a hand lower than its
// tussock.)
const WITHIN_THE_PICTURE = { across: 0.985, up: 0.999 } as const;

/** The room a tussock of blades takes, but for its few furthest tips (`createTussock`'s shape). */
export function roomOfTussock(tussock: BufferGeometry): TussocksRoom {
  const positions = tussock.getAttribute('position');
  const out: number[] = [];
  const up: number[] = [];
  for (let corner = 0; corner < positions.count; corner++) {
    out.push(Math.hypot(positions.getX(corner), positions.getZ(corner)));
    up.push(positions.getY(corner));
  }
  const reached = (amounts: number[], share: number) =>
    amounts.sort((a, b) => a - b)[Math.floor(amounts.length * share)];
  return {
    across: 2 * reached(out, WITHIN_THE_PICTURE.across),
    tall: reached(up, WITHIN_THE_PICTURE.up),
  };
}

/**
 * The parts a tussock is made of (a blade, a stem, a seed head), as the triangles of each: a part's
 * corners are its own, and were added after those of the part before (`createTussock`).
 */
function partsOf(corners: BufferAttribute): number[][] {
  const parts: number[][] = [];
  let last = -1;
  for (let triangle = 0; triangle < corners.count / 3; triangle++) {
    const own = [0, 1, 2].map((corner) => corners.getX(triangle * 3 + corner));
    if (Math.min(...own) > last) parts.push([]);
    parts[parts.length - 1].push(triangle);
    last = Math.max(last, ...own);
  }
  return parts;
}

/** One of a tussock's cards, for its picture: where a place in the tussock falls across it and up it (0 to 1), and how far before it the place lies. */
interface CardsView {
  across: (x: number, y: number, z: number) => number;
  up: (x: number, y: number, z: number) => number;
  before: (x: number, y: number, z: number) => number;
}

/**
 * How much nearer a blade must run to an upright card than to the lying one to be on that: seen
 * from beside it a lying card is a line, and so what might be on either is on the upright one.
 */
const RATHER_UPRIGHT = 1.5;

/**
 * A tussock for its cards (`createTussocksCards`), drawn from the tussock itself: a picture for
 * each card, side by side, of the blades that run nearest to it, each as it is seen from
 * before the card, the furthest first, in the colours it wears (`blades` is their picture,
 * `bladesInItsColours`). So all the cards of a tuft together are its tussock once over, with
 * every blade within a few fingers of where it is, and what stands on them far off is what
 * stands there in blades near the eye.
 *
 * (The cards first bore scanned tufts of another grass: walking up to one, "a full, pale, fuzzy
 * mound" shrank away at five paces and "a flat, darker, sparse starburst" stood in its place;
 * "the transitions on the grass are far too obvious and jarring", Ryan, 8 December 2026. Then
 * each bore the whole tussock as seen from one side: a tuft of three was drawn three times over
 * and a fifth darker than its blades, two of its cards showing blades that stood nowhere near.
 * And with upright cards alone, the blades that lie out were lines to an eye that looks down:
 * from three metres the cards laid half as much on the picture as the blades.)
 */
export function drawTussockOnCards(
  tussock: BufferGeometry,
  blades: HTMLCanvasElement,
  room: TussocksRoom,
  directions: readonly number[],
): HTMLCanvasElement {
  const [width, height] = CARDS_PICTURE;
  const cards: CardsView[] = [
    ...directions.map((way): CardsView => {
      const cos = Math.cos(way);
      const sin = Math.sin(way);
      return {
        across: (x, _, z) => 0.5 + (x * cos + z * sin) / room.across,
        up: (_, y) => y / room.tall,
        before: (x, _, z) => z * cos - x * sin,
      };
    }),
    {
      across: (x) => 0.5 + x / room.across,
      up: (_, __, z) => 0.5 - z / room.across,
      before: (_, y) => y,
    },
  ];
  const { canvas, context } = createCanvas(width * cards.length, height, 'a tussock');
  const positions = tussock.getAttribute('position');
  const shades = tussock.getAttribute('color');
  const places = tussock.getAttribute('uv');
  const corners = tussock.getIndex();
  const onBlades = blades.getContext('2d');
  if (corners === null || onBlades === null) throw new Error('a tussock that cannot be drawn');
  const dots = onBlades.getImageData(0, 0, blades.width, blades.height).data;
  const at = <Answer>(corner: number, ask: (x: number, y: number, z: number) => Answer): Answer =>
    ask(positions.getX(corner), positions.getY(corner), positions.getZ(corner));

  // Which card each part is on: the one its places lie nearest to, measured from its own foot
  // (that its foot stands a little before or behind the card is lost). What stands in the very
  // middle (the heart's mound) is on every one.
  const onCard: number[][] = cards.map(() => []);
  for (const part of partsOf(corners)) {
    const foot = corners.getX(part[0] * 3);
    if (positions.getX(foot) === 0 && positions.getZ(foot) === 0) {
      for (const card of onCard) card.push(...part);
      continue;
    }
    const strays = cards.map(({ before }, card) => {
      const atItsFoot = at(foot, before);
      let furthest = 0;
      for (const triangle of part) {
        for (let corner = 0; corner < 3; corner++) {
          const from = at(corners.getX(triangle * 3 + corner), before) - atItsFoot;
          furthest = Math.max(furthest, Math.abs(from));
        }
      }
      return furthest * (card === directions.length ? RATHER_UPRIGHT : 1);
    });
    onCard[strays.indexOf(Math.min(...strays))].push(...part);
  }

  // (a hair's width of the same colour round each triangle: two that share an edge were
  // parted by a clear line)
  context.lineWidth = 0.4;
  context.lineJoin = 'round';
  cards.forEach(({ across, up, before }, card) => {
    const inFront = (triangle: number) =>
      at(corners.getX(triangle * 3), before) +
      at(corners.getX(triangle * 3 + 1), before) +
      at(corners.getX(triangle * 3 + 2), before);
    const furthestFirst = onCard[card].sort((a, b) => inFront(a) - inFront(b));
    context.save();
    context.beginPath();
    context.rect(card * width, 0, width, height);
    context.clip();
    for (const triangle of furthestFirst) {
      const three = [0, 1, 2].map((corner) => corners.getX(triangle * 3 + corner));
      const [a, b, c] = three;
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
      for (const corner of three) {
        context.lineTo((card + at(corner, across)) * width, (1 - at(corner, up)) * height);
      }
      context.closePath();
      context.fill();
      context.stroke();
    }
    context.restore();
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
