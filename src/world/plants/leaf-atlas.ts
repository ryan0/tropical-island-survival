import { createCanvas } from '../../core/canvas';
import { FULL_TURN, type Rgb } from '../../core/maths';
import { createRandomStreams, type Random } from '../../core/random';
import { tonedPicture } from './photographs';

// The leafy plants share one picture, the leaf atlas, so that their leaves, bark and dark insides
// need only one material and a whole plant is drawn in one go. It is 1024 x 512: the left half
// holds four sprigs of leaves (2 x 2), the right half is solid, the dark inside of a bush and then
// a strip of bark.

/** Where in the leaf atlas a part of a plant takes its picture from. */
export type AtlasRegion = 'leaf' | 'core' | 'bark';

/** Each maps a part's own texture coordinates into its region of the atlas. */
export const ATLAS_REGIONS: Readonly<
  Record<AtlasRegion, (u: number, v: number) => [number, number]>
> = {
  leaf: (u, v) => [u * 0.5, v],
  // A dark core's own coordinates run from 0 to 2.
  core: (u, v) => [(592 + u * 64) / 1024, (16 + v * 240) / 512],
  // A stem's run from 0.1 to 0.2 across and from 0 to 1 along.
  bark: (u, v) => [(816 + (u - 0.1) * 1600) / 1024, v],
};

export interface LeafPictures {
  leafAtlas: HTMLCanvasElement;
  /** Bark on its own, for stems that are not part of a leafy plant. */
  bark: HTMLCanvasElement;
}

interface Sprig {
  x: number;
  y: number;
  hue: number;
}

const SPRIGS: readonly Sprig[] = [
  { x: 128, y: 128, hue: 0.0 },
  { x: 384, y: 128, hue: 0.5 },
  { x: 128, y: 384, hue: 0.2 },
  { x: 384, y: 384, hue: 0.9 },
];
/** Where in the atlas the strip of bark is. Each side of a stem shows the middle of it (`ATLAS_REGIONS`). */
const BARK_STRIP = { left: 800, top: 0, width: 224, height: 512 };
/** Whatever is read from further across the atlas than this, as a share of it, is wood. */
export const WOOD_IS_READ_FROM = BARK_STRIP.left / 1024;
/** So much of a stem's length is the strip's whole height (m). */
export const BARK_STRIP_IS_LONG = 0.5;
// The shoots of a plant whose leaves stand in rosettes are ringed by the pale scars of the leaves
// they have shed, one every few of a centimetre: so far apart, so wide and so high, in the
// strip's dots (three and a half to the centimetre round the stem's thickest, ten along it).
// (Thin, and nearly right round the stem: short and as high as they were wide, they were thorns.)
// They are faint at the strip's top, which a twig's last hand reads: its leaves have only just
// fallen there, or have yet to. (As strong right up to the leaves, a shoot was "bamboo".)
const LEAF_SCARS = {
  apart: [9, 24],
  wide: [110, 220],
  high: [1.2, 2.4],
  faintAtTheTop: 0.05,
  strongFrom: 260,
} as const;
// (the strip's mean stays the plain bark's: the shrubs' wood is shaded by it)
const SCARRED_BARK = [136, 117, 95] as const;
const scarStream = createRandomStreams(570131942);
const SPRIG_RADIUS = 120;
/** The four sprigs fill a square of this many dots at the atlas's left. */
const SPRIGS_SIDE = 512;
/** Where in the atlas the dark inside of a bush is. */
const DARK_INSIDE = { left: 544, top: 0, width: 256, height: 512 };
// A kind with leaves of its own has them inside it too, over this shade and darkened to this.
const INSIDE_SHADE = 'rgb(30,42,20)';
const INSIDE_DARKENED = 'rgb(105,110,100)';
// From the outside in: fewer and shorter leaves, and paler, for the new ones in the middle.
const SPRIG_RINGS = [
  { leaves: 9, reach: 1, green: 90 },
  { leaves: 7, reach: 0.72, green: 110 },
  { leaves: 5, reach: 0.42, green: 143 },
] as const;

/**
 * A paddle-shaped leaf along x from its stalk at the origin, `width` either side of its middle:
 * narrow at the stalk and rounded at the tip, glossy, with a pale midrib.
 */
function drawLeaf(
  context: CanvasRenderingContext2D,
  length: number,
  width: number,
  [r, g, b]: Rgb,
): void {
  const gloss = context.createLinearGradient(0, -width, 0, width);
  gloss.addColorStop(
    0,
    `rgb(${Math.floor(r * 0.72)},${Math.floor(g * 0.74)},${Math.floor(b * 0.7)})`,
  );
  gloss.addColorStop(0.45, `rgb(${Math.floor(r)},${Math.floor(g)},${Math.floor(b)})`);
  gloss.addColorStop(
    1,
    `rgb(${Math.floor(Math.min(255, r * 1.22))},${Math.floor(Math.min(255, g * 1.12))},${Math.floor(b * 1.05)})`,
  );
  context.fillStyle = gloss;
  context.beginPath();
  context.moveTo(0, 0);
  context.bezierCurveTo(
    length * 0.35,
    -width * 0.35,
    length * 0.62,
    -width,
    length * 0.9,
    -width * 0.72,
  );
  context.bezierCurveTo(
    length * 1.04,
    -width * 0.3,
    length * 1.04,
    width * 0.3,
    length * 0.9,
    width * 0.72,
  );
  context.bezierCurveTo(length * 0.62, width, length * 0.35, width * 0.35, 0, 0);
  context.fill();
  context.strokeStyle = 'rgba(225,245,160,.5)';
  context.lineWidth = 1.3;
  context.beginPath();
  context.moveTo(length * 0.08, 0);
  context.lineTo(length * 0.92, 0);
  context.stroke();
}

/** What ends every twig of a beach shrub: a whorl of leaves in three rings round its middle. */
function drawSprig(context: CanvasRenderingContext2D, random: Random, sprig: Sprig): void {
  for (const [ring, { leaves, reach, green }] of SPRIG_RINGS.entries()) {
    const ringReach = SPRIG_RADIUS * reach;
    const firstAngle = random() * FULL_TURN;
    for (let q = 0; q < leaves; q++) {
      const angle = firstAngle + (q * FULL_TURN) / leaves + (random() - 0.5) * 0.35;
      const g = green * (0.9 + random() * 0.2);
      const length = ringReach * (0.85 + random() * 0.2);
      context.save();
      context.translate(sprig.x, sprig.y);
      context.rotate(angle);
      // (red at three quarters of the green and blue at a half, as leaves in the sun measure in photographs:
      // with less of both they were a pure, loud green)
      drawLeaf(context, length, ringReach * 0.24, [
        g * (0.74 + 0.08 * sprig.hue + 0.05 * ring),
        g,
        g * (0.54 + 0.04 * ring),
      ]);
      context.restore();
    }
  }
}

/** The dark inside of a bush: speckled dark green. */
function drawDarkCore(random: Random): HTMLCanvasElement {
  const { canvas, context } = createCanvas(64, 64, 'the dark inside of a bush');
  for (let x = 0; x < 64; x++) {
    for (let y = 0; y < 64; y++) {
      const dark = 34 + Math.floor(random() * 26);
      context.fillStyle = `rgb(${Math.floor(dark * 0.76)},${dark},${Math.floor(dark * 0.6)})`;
      context.fillRect(x, y, 1, 1);
    }
  }
  return canvas;
}

/** Bark: bands across the stem. */
function drawBark(random: Random): HTMLCanvasElement {
  const { canvas, context } = createCanvas(64, 64, 'bark');
  for (let y = 0; y < 64; y++) {
    const light = 120 + Math.floor(random() * 45);
    context.fillStyle = `rgb(${light},${Math.floor(light * 0.86)},${Math.floor(light * 0.7)})`;
    context.fillRect(0, y, 64, 1);
  }
  return canvas;
}

/** The strip of bark with the scars of shed leaves across it: a pale crescent each, with a dark lip under it. */
function drawScarredBark(context: CanvasRenderingContext2D): void {
  const random = scarStream('leaf scars');
  const { left, top, width, height } = BARK_STRIP;
  const between = ([low, high]: readonly [number, number]) => low + random() * (high - low);
  context.save();
  context.beginPath();
  context.rect(left, top, width, height);
  context.clip();
  context.fillStyle = `rgb(${SCARRED_BARK.join(',')})`;
  context.fillRect(left, top, width, height);
  // Its skin: fine streaks along the stem, lighter and darker.
  for (let streak = 0; streak < 900; streak++) {
    context.fillStyle = random() < 0.5 ? 'rgba(60,44,30,0.13)' : 'rgba(206,190,160,0.13)';
    const long = 12 + random() * 60;
    context.fillRect(
      left + random() * width,
      top + random() * (height + long) - long,
      1 + random() * 3,
      long,
    );
  }
  for (let down = top; down < top + height; down += between(LEAF_SCARS.apart)) {
    const middle = left + random() * width;
    const wide = between(LEAF_SCARS.wide) / 2;
    const high = between(LEAF_SCARS.high);
    const crescent = (from: number, thick: number, colour: string) => {
      context.fillStyle = colour;
      context.beginPath();
      context.moveTo(middle - wide, from);
      context.quadraticCurveTo(middle, from + thick * 3, middle + wide, from);
      context.quadraticCurveTo(middle, from + thick, middle - wide, from);
      context.fill();
    };
    const { faintAtTheTop, strongFrom } = LEAF_SCARS;
    const strong = faintAtTheTop + (1 - faintAtTheTop) * Math.min(1, (down - top) / strongFrom);
    crescent(down + high * 0.9, high, `rgba(58,44,32,${0.4 * strong})`);
    crescent(down, high, `rgba(206,194,168,${0.6 * strong})`);
  }
  context.restore();
}

/**
 * A kind's own leaf atlas: the one the leafy plants share, with its four sprigs replaced by a
 * picture of that kind's own, laid out as they are. `tone` multiplies the picture's colours: a
 * photograph is as bright as its camera made it, and a leaf's own colour, which the sun then
 * lights, is darker. `shedsLeaves` rings its bark with the scars of them, for a kind whose leaves
 * stand in rosettes at its shoots' ends.
 */
export function leafAtlasWith(
  shared: HTMLCanvasElement,
  sprigs: CanvasImageSource,
  tone: Rgb,
  { shedsLeaves = false, blueOfGreen = 0 } = {},
): HTMLCanvasElement {
  const toned = tonedPicture(sprigs, SPRIGS_SIDE, SPRIGS_SIDE, tone, blueOfGreen);
  const { canvas, context } = createCanvas(shared.width, shared.height, "a kind's own leaves");
  context.drawImage(shared, 0, 0);
  context.clearRect(0, 0, SPRIGS_SIDE, SPRIGS_SIDE);
  context.drawImage(toned, 0, 0);
  // The dark inside of the bush is its own leaves in deep shade, and not the shared speckle,
  // which a face held up to the bush sees as blocks.
  const { left, top, width, height } = DARK_INSIDE;
  context.fillStyle = INSIDE_SHADE;
  context.fillRect(left, top, width, height);
  for (let down = top; down < top + height; down += width) {
    context.drawImage(toned, left, down, width, width);
  }
  context.globalCompositeOperation = 'multiply';
  context.fillStyle = INSIDE_DARKENED;
  context.fillRect(left, top, width, height);
  context.globalCompositeOperation = 'source-over';
  if (shedsLeaves) drawScarredBark(context);
  return canvas;
}

export function drawLeafPictures(random: Random): LeafPictures {
  const { canvas: leafAtlas, context: atlas } = createCanvas(1024, 512, 'the leaves');
  for (const sprig of SPRIGS) drawSprig(atlas, random, sprig);
  const darkCore = drawDarkCore(random);
  // Stretched without smoothing, the speckles and bands keep their sharp edges.
  atlas.imageSmoothingEnabled = false;
  atlas.drawImage(darkCore, 544, 0, 256, 512);
  const bark = drawBark(random);
  atlas.drawImage(bark, BARK_STRIP.left, BARK_STRIP.top, BARK_STRIP.width, BARK_STRIP.height);
  return { leafAtlas, bark };
}
