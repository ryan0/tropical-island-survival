import { CanvasTexture } from 'three';
import { createCanvas } from '../../core/canvas';
import { createRandomStreams, within, type Random } from '../../core/random';
import { keepCoverageFarOff } from './cut-out-mipmaps';
import { FROND_CUTOFF } from './palm-pictures';
import { lengthOfSides } from '../../core/maths';

// The picture a palm's frond wears once it has fallen (things-on-the-ground.ts): one frond, its
// foot on the left. A living frond's leaflets are an even comb, and a dead frond that wore the
// living one's picture with its green taken out was "a perfect comb" to every judge shown it
// beside photographs. Dry leaflets fold to narrow strips and hang closer; they bend, lie across
// one another, break, and drop in runs; and a frond weathers stretch by stretch.
//
// And one lately fallen, which a gust tore off green or the palm let go yellow: its leaflets
// are nearly all there and nearly in line, green by the rib and yellowing to their ends. (Every
// frond on the ground was long dead: "would expect to see some fallen fresher/green leaves and
// foliage", 7 December 2026.)
const WIDTH = 1024;
const HEIGHT = 256;
// It is painted on so many times the rows, everything here being given in dots as if it were not: of 6 mm
// across the frond to 3.5 along it, its dots stepped along every leaflet's edge and fold, and at arm's
// length a leaflet was knurled like a screw.
const ROWS_FINER = 2;
// The frond the picture is laid on is so long and so far across (things-on-the-ground.ts).
const METRES_A_DOT = { along: 3.6 / WIDTH, across: 1.5 / HEIGHT };
/** The rib: from so far along the picture to so far, so thick at its foot and its tip (dots). */
const RIB = { from: 14, to: 900, thick: [13, 2.4] as const };
const LEAFLETS_EACH_SIDE = 108;
const LEAFLET = {
  /** The longest (m), and the shortest beside it. */
  longest: 0.74,
  shortest: 0.6,
  /** Half its width where it leaves the rib (dots along the rib). */
  halfWidth: 3.7,
  /** The angle it leaves the rib at, at the frond's foot and its tip (degrees). */
  leaves: [70, 34] as const,
  /** How far one may lie out of line with its neighbours: most a little, a few far (degrees). */
  outOfLine: [5, 17] as const,
  /** How many go together at most, where a run of them is gone. */
  goneTogether: 4,
  /** Its two halves either side of its fold: the one the light is on, and the other. */
  fold: [1.14, 0.8] as const,
  /** Where one splits it does so down its fold, from so far along it, its halves this far apart at its end (dots). */
  splitsFrom: [0.35, 0.75] as const,
  splitsApart: 3.4,
  /** Its fibres: a thin line down each half, this much lighter or darker than the rest, at most. */
  fibres: 0.2,
};

type Colour = readonly [number, number, number];

/** How long a frond has lain: what has become of its leaflets, and what colour they and its rib are. */
interface Fallen {
  /** What its picture and its stream of random numbers are named. */
  name: string;
  /** The shares of its leaflets that are broken short, that are kinked, and that lie along the one before. */
  broken: number;
  kinked: number;
  liesOnItsNeighbour: number;
  /** The share of them that are split down the fold towards the end, and how many specks of mould one has at most. */
  split: number;
  mould: number;
  /** How often a run of them is gone. */
  runGone: number;
  /** How far out of line its leaflets lie, as a share of a long-dead frond's. */
  outOfLine: number;
  /** The share of its rib, from its foot, that is bare stalk: its leaflets begin beyond it. */
  stalk: number;
  /**
   * What a leaflet's colour runs between, as the picture's numbers (the page brightens them),
   * stretch by stretch of the frond; and the colour of a few, and their share.
   */
  runsFrom: Colour;
  runsTo: Colour;
  aFew: Colour;
  aFewShare: number;
  /** How much of `runsTo` every leaflet takes on towards its end, 0 to 1. */
  turnsTowardsItsEnd: number;
  rib: { foot: Colour; middle: Colour; tip: Colour; lit: string };
}

// A dry frond: brown where it has kept dry, grey where sun and rain have had it, and a few
// leaflets rusted. (Not straw: with less blue in it than this, once the page had brightened it, it
// was toffee, and a dead frond in a photograph is taupe.)
const LONG_DEAD: Fallen = {
  name: 'a dead frond',
  broken: 0.3,
  kinked: 0.1,
  liesOnItsNeighbour: 0.22,
  split: 0.45,
  mould: 5,
  runGone: 0.05,
  outOfLine: 1,
  // (its leaflets from its very foot, as its picture has been since it was chosen blind)
  stalk: 0,
  runsFrom: [92, 79, 65],
  // (browner than it looks out in the sun: in a grove's shade, where the light is the sky's, a truer
  // grey was "steel blue to navy")
  runsTo: [98, 92, 82],
  aFew: [68, 53, 41],
  aFewShare: 0.12,
  turnsTowardsItsEnd: 0,
  rib: {
    foot: [54, 41, 31],
    middle: [98, 84, 64],
    tip: [88, 78, 63],
    lit: 'rgba(146,128,100,0.55)',
  },
};
// One lately fallen: a yellow-green by the rib to a dull yellow, stretch by stretch, every
// leaflet yellower to its end, and a few gone straw already; its rib green-yellow, brown only
// where it clasped the trunk. Each frond's own colour then turns it green, yellow or tan
// (kinds/fallen-fronds.ts). (From a living frond's deep green by the rib, a turned frond was "dark green
// beside rust... a green frond tinted brown".)
const LATELY_FALLEN: Fallen = {
  name: 'a frond lately fallen',
  broken: 0.07,
  kinked: 0.05,
  liesOnItsNeighbour: 0.1,
  split: 0.12,
  mould: 0,
  runGone: 0.012,
  outOfLine: 0.45,
  // (a seventh of it: with leaflets from "the very end of a thin, straight rib" it was "a flat
  // comb with no stalk")
  stalk: 0.15,
  runsFrom: [72, 96, 36],
  runsTo: [128, 120, 64],
  aFew: [134, 112, 78],
  aFewShare: 0.08,
  turnsTowardsItsEnd: 0.45,
  rib: {
    foot: [70, 56, 30],
    middle: [124, 122, 62],
    tip: [114, 116, 56],
    lit: 'rgba(160,168,96,0.55)',
  },
};
const fallenFrondStreams = createRandomStreams(731905284);

function rgb(colour: Colour, times: number): string {
  const [red, green, blue] = colour;
  return `rgb(${Math.floor(red * times)},${Math.floor(green * times)},${Math.floor(blue * times)})`;
}

function between(from: Colour, to: Colour, share: number): Colour {
  return [
    from[0] + (to[0] - from[0]) * share,
    from[1] + (to[1] - from[1]) * share,
    from[2] + (to[2] - from[2]) * share,
  ];
}

interface Leaflet {
  /** Where on the rib it springs, and from which side of it (-1 or 1). */
  x: number;
  ribY: number;
  side: number;
  alongFrond: number;
  /** How far its stretch of the frond has turned: grey, on a dry frond; yellow, on one lately fallen. */
  weathered: number;
  /** The angle the leaflet before it lies at (degrees). */
  angleBefore: number;
}

/** Paints one leaflet. Gives the angle it lies at (degrees). */
function paintLeaflet(
  context: CanvasRenderingContext2D,
  random: Random,
  randomWear: Random,
  fallen: Fallen,
  { x, ribY, side, alongFrond, weathered, angleBefore }: Leaflet,
): number {
  const [few, far] = LEAFLET.outOfLine;
  const inLine = LEAFLET.leaves[0] + (LEAFLET.leaves[1] - LEAFLET.leaves[0]) * alongFrond ** 1.2;
  const outOfLine = (random() - 0.5) * 2 * (few + far * random() ** 2) * fallen.outOfLine;
  const degrees = random() < fallen.liesOnItsNeighbour ? angleBefore - 4 : inLine + outOfLine;
  const angle = (degrees * Math.PI) / 180;
  const profile =
    0.6 + 0.4 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.08 + 0.92 * alongFrond)), 0.6);
  const length = LEAFLET.longest * profile * (LEAFLET.shortest + (1 - LEAFLET.shortest) * random());
  const endsAt = random() < fallen.broken ? 0.25 + 0.5 * random() : 1;
  const bend = (random() - 0.5) * (random() < fallen.kinked ? 0.7 : 0.2);
  const colour =
    random() < fallen.aFewShare
      ? fallen.aFew
      : between(
          fallen.runsFrom,
          fallen.runsTo,
          Math.min(1, Math.max(0, weathered + (random() - 0.5) * 0.5)),
        );
  const atItsEnd = between(colour, fallen.runsTo, fallen.turnsTowardsItsEnd);
  const bright = 0.86 + 0.28 * random();

  const tipX = x + (length * Math.cos(angle)) / METRES_A_DOT.along;
  const tipY = ribY + (side * length * Math.sin(angle)) / METRES_A_DOT.across;
  // Its middle line, bowed to one side; and half its width, which tapers to its point.
  const reach = lengthOfSides(tipX - x, tipY - ribY);
  const bowX = (-(tipY - ribY) / reach) * bend * reach;
  const bowY = ((tipX - x) / reach) * bend * reach;
  const STEPS = 6;
  const middle: [number, number][] = [];
  const halves: number[] = [];
  const apart: number[] = [];
  const isSplit = randomWear() < fallen.split;
  const splitsFrom = within(randomWear, LEAFLET.splitsFrom);
  for (let step = 0; step <= STEPS; step++) {
    const share = (step / STEPS) * endsAt;
    const bowed = 4 * share * (1 - share);
    middle.push([
      x + (tipX - x) * share + bowX * bowed,
      ribY + (tipY - ribY) * share + bowY * bowed,
    ]);
    halves.push(
      LEAFLET.halfWidth * (1 - 0.6 * share ** 2.2) * (endsAt < 1 || step < STEPS ? 1 : 0),
    );
    apart.push(
      isSplit
        ? (Math.max(0, step / STEPS - splitsFrom) / (1 - splitsFrom)) * LEAFLET.splitsApart
        : 0,
    );
  }
  // Folded down its middle: the half towards the frond's tip takes the light, the other is in
  // its own shade. Each is paler at the rib and darker at its end.
  LEAFLET.fold.forEach((lit, half) => {
    const towards = half === 0 ? 1 : -1;
    const shade = context.createLinearGradient(x, ribY, tipX, tipY);
    shade.addColorStop(0, rgb(colour, bright * lit * 1.06));
    shade.addColorStop(1, rgb(atItsEnd, bright * lit * 0.76));
    context.fillStyle = shade;
    context.beginPath();
    middle.forEach(([middleX, middleY], step) => {
      if (step === 0) context.moveTo(middleX, middleY);
      else context.lineTo(middleX + towards * apart[step], middleY);
    });
    for (let step = STEPS; step >= 0; step--) {
      context.lineTo(middle[step][0] + towards * (apart[step] + halves[step]), middle[step][1]);
    }
    context.closePath();
    context.fill();

    const tone = 1 + (randomWear() - 0.5) * 2 * LEAFLET.fibres;
    context.strokeStyle = rgb(colour, bright * lit * tone);
    context.lineWidth = 1.5;
    context.beginPath();
    middle.forEach(([middleX, middleY], step) => {
      const fibreX = middleX + towards * (apart[step] + halves[step] * 0.55);
      if (step === 0) context.moveTo(fibreX, middleY);
      else context.lineTo(fibreX, middleY);
    });
    context.stroke();
  });
  const specks = Math.floor(randomWear() ** 2 * (fallen.mould + 1));
  context.fillStyle = rgb(fallen.aFew, 0.6);
  for (let speck = 0; speck < specks; speck++) {
    const [speckX, speckY] = middle[1 + Math.floor(randomWear() * (STEPS - 1))];
    const across = (randomWear() - 0.5) * 2 * LEAFLET.halfWidth * 0.7;
    context.fillRect(
      speckX + across,
      speckY + (randomWear() - 0.5) * 8,
      1,
      0.6 + randomWear() * 1.6,
    );
  }
  return degrees;
}

/** The picture of a fallen frond: its rib along the picture, its leaflets either side. */
function paintFallenFrondPicture(fallen: Fallen, maxAnisotropy: number): CanvasTexture {
  const { canvas, context } = createCanvas(WIDTH, HEIGHT * ROWS_FINER, fallen.name);
  context.scale(1, ROWS_FINER);
  const random = fallenFrondStreams(fallen.name);
  // (its own stream, so that what it does to a leaflet moves none)
  const randomWear = fallenFrondStreams(`the wear of ${fallen.name}`);
  const ribY = HEIGHT / 2;
  for (const side of [-1, 1]) {
    let weathered = random();
    let stillGone = 0;
    let angleBefore: number = LEAFLET.leaves[0];
    for (let i = 0; i < LEAFLETS_EACH_SIDE; i++) {
      const along = i / (LEAFLETS_EACH_SIDE - 1);
      const alongRib = fallen.stalk + (1 - fallen.stalk) * along;
      const x = RIB.from + alongRib * (RIB.to - RIB.from) + (random() - 0.5) * 5;
      // (a stretch of the frond greys together, and its neighbour stretch less or more)
      weathered = Math.min(1, Math.max(0, weathered + (random() - 0.5) * 0.3));
      if (stillGone === 0 && random() < fallen.runGone) {
        stillGone = 1 + Math.floor(random() * LEAFLET.goneTogether);
      }
      if (stillGone > 0) {
        stillGone--;
        continue;
      }
      angleBefore = paintLeaflet(context, random, randomWear, fallen, {
        x,
        ribY,
        side,
        alongFrond: along,
        weathered,
        angleBefore,
      });
    }
  }
  // The rib over them: broad and brown at its foot, where it clasped the trunk, straw beyond,
  // a thread at its tip; lighter along its upper side, as a thing that is round.
  const [thickAtFoot, thickAtTip] = RIB.thick;
  const along = context.createLinearGradient(0, 0, RIB.to, 0);
  along.addColorStop(0, rgb(fallen.rib.foot, 1));
  along.addColorStop(0.3, rgb(fallen.rib.middle, 1));
  along.addColorStop(1, rgb(fallen.rib.tip, 1));
  context.fillStyle = along;
  context.beginPath();
  context.moveTo(0, ribY - thickAtFoot / 2);
  context.lineTo(RIB.to + 30, ribY - thickAtTip / 2);
  context.lineTo(RIB.to + 30, ribY + thickAtTip / 2);
  context.lineTo(0, ribY + thickAtFoot / 2);
  context.closePath();
  context.fill();
  context.strokeStyle = fallen.rib.lit;
  context.lineWidth = 2;
  context.beginPath();
  context.moveTo(0, ribY - thickAtFoot / 4);
  context.lineTo(RIB.to, ribY - thickAtTip / 4);
  context.stroke();

  const picture = new CanvasTexture(canvas);
  picture.anisotropy = Math.min(4, maxAnisotropy);
  keepCoverageFarOff(picture, FROND_CUTOFF);
  return picture;
}

/** The picture of a frond long dead and dry. */
export function paintDeadFrondPicture(maxAnisotropy: number): CanvasTexture {
  return paintFallenFrondPicture(LONG_DEAD, maxAnisotropy);
}

/** The picture of a frond lately fallen, green to yellow. */
export function paintFreshFrondPicture(maxAnisotropy: number): CanvasTexture {
  return paintFallenFrondPicture(LATELY_FALLEN, maxAnisotropy);
}
