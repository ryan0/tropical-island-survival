import { CanvasTexture, RepeatWrapping } from 'three';
import { createCanvas } from '../../core/canvas';
import { FULL_TURN } from '../../core/maths';
import { createRandomStreams, type Random } from '../../core/random';
import { keepCoverageFarOff } from './cut-out-mipmaps';

// The one picture a dead bush wears (dead-bush.ts): in its lower half the grain of bleached wood,
// from its photograph, running along the picture; in its upper half two sprays of bare twigs, each
// growing up from the middle of its foot. A bush's finest twigs are a few millimetres thick and
// there are hundreds: as wood of their own they would be most of its triangles, and without them
// a dead bush was a few bare forks, "a row of antlers".
const SIZE = 512;
const SPRAYS = 2;
const CELL = SIZE / SPRAYS;

/** The most opaque a dot may be and still not be drawn: the material's alphaTest. */
export const DEAD_WOOD_CUTOFF = 0.5;

/** Where the picture's parts lie in it. The wood's grain runs along the picture and again; across it, it is within these. */
export const IN_THE_PICTURE = {
  grainAcross: [0.02, 0.48],
  /** Each spray's cell: left, right, foot and top. */
  sprays: Array.from({ length: SPRAYS }, (_, spray) => ({
    left: spray / SPRAYS,
    right: (spray + 1) / SPRAYS,
    foot: 0.505,
    top: 1,
  })),
} as const;

const TWIGS = {
  /** A twig's first length and its thickness (dots); each fork's are so much shorter and thinner. */
  length: 76,
  thick: 6.4,
  shorter: 0.82,
  thinner: 0.72,
  forks: 4,
  /** None is thinner than this, or it is gone a few steps off (dots). */
  thinnest: 1.5,
  /** How far a fork turns from the twig it leaves (radians). */
  turns: [0.2, 0.75] as const,
  /** Weathered wood: its lit side and its shaded one, as red, green and blue; from twig to twig so much lighter or darker. */
  lit: [158, 157, 150] as const,
  shaded: [78, 76, 71] as const,
  varies: 0.4,
  /** A few dead leaves still hang in them: how many to a spray, how long (dots), and their colour. */
  leaves: 5,
  leafLong: 24,
  leaf: [126, 97, 64] as const,
};
const streams = createRandomStreams(420753186);

const shadeOf = (colour: readonly [number, number, number], light: number) =>
  `rgb(${colour.map((part) => Math.min(255, Math.round(part * light))).join(',')})`;

function paintSpray(context: CanvasRenderingContext2D, random: Random, left: number): void {
  const ends: [x: number, y: number, way: number][] = [];
  // (a twig that would leave its cell ends at the cell's edge)
  const inCell = (x: number, y: number) => x > left + 5 && x < left + CELL - 5 && y > 5;

  function grow(
    x: number,
    y: number,
    way: number,
    long: number,
    thick: number,
    fork: number,
  ): void {
    const PIECES = 3;
    const light = 1 - TWIGS.varies / 2 + TWIGS.varies * random();
    let [atX, atY, heads] = [x, y, way];
    for (let piece = 0; piece < PIECES; piece++) {
      heads += (random() - 0.5) * 0.42;
      const nextX = atX + (Math.sin(heads) * long) / PIECES;
      const nextY = atY - (Math.cos(heads) * long) / PIECES;
      if (!inCell(nextX, nextY)) return;
      const wide = Math.max(TWIGS.thinnest, thick * (1 - 0.1 * piece));
      for (const [colour, width, aside] of [
        [TWIGS.shaded, wide, 0],
        [TWIGS.lit, wide * 0.62, -wide * 0.16],
      ] as const) {
        context.strokeStyle = shadeOf(colour, light);
        context.lineWidth = Math.max(1, width);
        context.beginPath();
        context.moveTo(atX + aside, atY);
        context.lineTo(nextX + aside, nextY);
        context.stroke();
      }
      [atX, atY] = [nextX, nextY];
      // (a short side twig off the older wood)
      if (fork < TWIGS.forks - 1 && random() < 0.6) {
        const aside = random() < 0.5 ? -1 : 1;
        grow(atX, atY, heads + aside * (0.6 + 0.5 * random()), long * 0.55, thick * 0.5, fork + 2);
      }
    }
    if (fork >= TWIGS.forks) {
      ends.push([atX, atY, heads]);
      return;
    }
    const branches = random() < 0.35 ? 3 : 2;
    const [least, most] = TWIGS.turns;
    for (let branch = 0; branch < branches; branch++) {
      const side = branch === 2 ? 0.15 : branch === 0 ? -1 : 1;
      grow(
        atX,
        atY,
        // (and each reaches up a little for the light it once had)
        heads * 0.92 + side * (least + (most - least) * random()),
        long * TWIGS.shorter * (0.7 + 0.5 * random()),
        thick * TWIGS.thinner,
        fork + 1,
      );
    }
  }
  const middle = left + CELL / 2;
  grow(middle, CELL + 2, 0, TWIGS.length, TWIGS.thick, 0);
  // (two more from the foot, leaning out: one stem alone left a cell's lower corners empty)
  grow(middle, CELL - 14, -0.75, TWIGS.length * 0.8, TWIGS.thick * 0.6, 1);
  grow(middle, CELL - 26, 0.8, TWIGS.length * 0.8, TWIGS.thick * 0.6, 1);

  for (let leaf = 0; leaf < TWIGS.leaves && ends.length > 0; leaf++) {
    const [x, y] = ends[Math.floor(random() * ends.length)];
    const long = TWIGS.leafLong * (0.6 + 0.5 * random());
    context.save();
    context.translate(x, y);
    // (dead, it hangs)
    context.rotate(Math.PI + (random() - 0.5) * 1.6);
    for (const [light, half] of [
      [1.1, -1],
      [0.66, 1],
    ] as const) {
      context.fillStyle = shadeOf(TWIGS.leaf, light * (0.8 + 0.3 * random()));
      context.beginPath();
      context.moveTo(0, 0);
      context.quadraticCurveTo(half * long * 0.34, -long * 0.6, 0, -long);
      context.closePath();
      context.fill();
    }
    context.restore();
  }
}

/** The dead bush's picture; `grain` is the photograph of bleached wood, its grain running up it. */
export function paintDeadWood(grain: HTMLCanvasElement, maxAnisotropy: number): CanvasTexture {
  const { canvas, context } = createCanvas(SIZE, SIZE, "a dead bush's wood and twigs");
  const random = streams('sprays of dead twigs');
  context.lineCap = 'round';
  for (let spray = 0; spray < SPRAYS; spray++) paintSpray(context, random, spray * CELL);
  // (what a spray's lowest twigs leave under their cell's foot is cleared with it)
  context.save();
  context.translate(0, SIZE);
  context.rotate(-FULL_TURN / 4);
  context.drawImage(grain, 0, 0, SIZE / 2, SIZE);
  context.restore();
  const picture = new CanvasTexture(canvas);
  picture.wrapS = RepeatWrapping;
  picture.anisotropy = Math.min(4, maxAnisotropy);
  keepCoverageFarOff(picture, DEAD_WOOD_CUTOFF, true);
  return picture;
}
