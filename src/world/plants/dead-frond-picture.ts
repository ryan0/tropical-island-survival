import { CanvasTexture } from 'three';
import { createCanvas } from '../../core/canvas';
import { createRandomStreams, type Random } from '../../core/random';
import { keepCoverageFarOff } from './cut-out-mipmaps';
import { FROND_CUTOFF } from './palm-pictures';

// The picture a palm's frond wears once it has fallen and dried (things-on-the-ground.ts): one
// frond, its foot on the left. A living frond's leaflets are an even comb, and a dead frond that
// wore the living one's picture with its green taken out was "a perfect comb" to every judge
// shown it beside photographs. Dry leaflets fold to narrow strips and hang closer; they bend, lie
// across one another, break, and drop in runs; and a frond weathers stretch by stretch.
const WIDTH = 1024;
const HEIGHT = 256;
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
  /** The shares that are broken short, that are kinked, and that lie along the one before. */
  broken: 0.3,
  kinked: 0.1,
  liesOnItsNeighbour: 0.22,
  /** How often a run of them is gone, and how many go together at most. */
  runGone: 0.05,
  goneTogether: 4,
  /** Its two halves either side of its fold: the one the light is on, and the other. */
  fold: [1.14, 0.8] as const,
};
// What a dry leaflet's colour runs between, as the picture's numbers (the page brightens them):
// straw where it has kept dry, grey-brown where sun and rain have had it, and a few rusted.
const STRAW = [98, 83, 56] as const;
const WEATHERED = [74, 68, 60] as const;
const RUSTED = [66, 49, 34] as const;
const RUSTED_SHARE = 0.1;
const RIB_COLOURS = { foot: [56, 42, 28], middle: [104, 84, 50], tip: [88, 74, 50] } as const;
const deadFrondStreams = createRandomStreams(731905284);

type Colour = readonly [number, number, number];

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

/**
 * One dry leaflet from the rib at `x`. `weathered` is how grey its stretch of the frond is, and
 * `angleBefore` the angle of the leaflet before it (degrees). Gives the angle it lies at.
 */
function paintLeaflet(
  context: CanvasRenderingContext2D,
  random: Random,
  x: number,
  ribY: number,
  side: number,
  alongFrond: number,
  weathered: number,
  angleBefore: number,
): number {
  const [few, far] = LEAFLET.outOfLine;
  const inLine = LEAFLET.leaves[0] + (LEAFLET.leaves[1] - LEAFLET.leaves[0]) * alongFrond ** 1.2;
  const outOfLine = (random() - 0.5) * 2 * (few + far * random() ** 2);
  const degrees = random() < LEAFLET.liesOnItsNeighbour ? angleBefore - 4 : inLine + outOfLine;
  const angle = (degrees * Math.PI) / 180;
  const profile =
    0.6 + 0.4 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.08 + 0.92 * alongFrond)), 0.6);
  const length = LEAFLET.longest * profile * (LEAFLET.shortest + (1 - LEAFLET.shortest) * random());
  const endsAt = random() < LEAFLET.broken ? 0.25 + 0.5 * random() : 1;
  const bend = (random() - 0.5) * (random() < LEAFLET.kinked ? 0.7 : 0.2);
  const colour =
    random() < RUSTED_SHARE
      ? RUSTED
      : between(STRAW, WEATHERED, Math.min(1, Math.max(0, weathered + (random() - 0.5) * 0.5)));
  const bright = 0.86 + 0.28 * random();

  const tipX = x + (length * Math.cos(angle)) / METRES_A_DOT.along;
  const tipY = ribY + (side * length * Math.sin(angle)) / METRES_A_DOT.across;
  // Its middle line, bowed to one side; and half its width, which tapers to its point.
  const reach = Math.hypot(tipX - x, tipY - ribY);
  const bowX = (-(tipY - ribY) / reach) * bend * reach;
  const bowY = ((tipX - x) / reach) * bend * reach;
  const STEPS = 6;
  const middle: [number, number][] = [];
  const halves: number[] = [];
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
  }
  // Folded down its middle: the half towards the frond's tip takes the light, the other is in
  // its own shade. Each is paler at the rib and darker at its end.
  LEAFLET.fold.forEach((lit, half) => {
    const towards = half === 0 ? 1 : -1;
    const shade = context.createLinearGradient(x, ribY, tipX, tipY);
    shade.addColorStop(0, rgb(colour, bright * lit * 1.06));
    shade.addColorStop(1, rgb(colour, bright * lit * 0.76));
    context.fillStyle = shade;
    context.beginPath();
    middle.forEach(([middleX, middleY], step) => {
      if (step === 0) context.moveTo(middleX, middleY);
      else context.lineTo(middleX, middleY);
    });
    for (let step = STEPS; step >= 0; step--) {
      context.lineTo(middle[step][0] + towards * halves[step], middle[step][1]);
    }
    context.closePath();
    context.fill();
  });
  return degrees;
}

/** The picture of a dead frond: its rib along the picture, its dry leaflets either side. */
export function paintDeadFrondPicture(maxAnisotropy: number): CanvasTexture {
  const { canvas, context } = createCanvas(WIDTH, HEIGHT, 'a dead palm frond');
  const random = deadFrondStreams('a dead frond');
  const ribY = HEIGHT / 2;
  for (const side of [-1, 1]) {
    let weathered = random();
    let stillGone = 0;
    let angleBefore: number = LEAFLET.leaves[0];
    for (let i = 0; i < LEAFLETS_EACH_SIDE; i++) {
      const along = i / (LEAFLETS_EACH_SIDE - 1);
      const x = RIB.from + along * (RIB.to - RIB.from) + (random() - 0.5) * 5;
      // (a stretch of the frond greys together, and its neighbour stretch less or more)
      weathered = Math.min(1, Math.max(0, weathered + (random() - 0.5) * 0.3));
      if (stillGone === 0 && random() < LEAFLET.runGone) {
        stillGone = 1 + Math.floor(random() * LEAFLET.goneTogether);
      }
      if (stillGone > 0) {
        stillGone--;
        continue;
      }
      angleBefore = paintLeaflet(context, random, x, ribY, side, along, weathered, angleBefore);
    }
  }
  // The rib over them: broad and brown at its foot, where it clasped the trunk, straw beyond,
  // a thread at its tip; lighter along its upper side, as a thing that is round.
  const [thickAtFoot, thickAtTip] = RIB.thick;
  const along = context.createLinearGradient(0, 0, RIB.to, 0);
  along.addColorStop(0, rgb(RIB_COLOURS.foot, 1));
  along.addColorStop(0.3, rgb(RIB_COLOURS.middle, 1));
  along.addColorStop(1, rgb(RIB_COLOURS.tip, 1));
  context.fillStyle = along;
  context.beginPath();
  context.moveTo(0, ribY - thickAtFoot / 2);
  context.lineTo(RIB.to + 30, ribY - thickAtTip / 2);
  context.lineTo(RIB.to + 30, ribY + thickAtTip / 2);
  context.lineTo(0, ribY + thickAtFoot / 2);
  context.closePath();
  context.fill();
  context.strokeStyle = 'rgba(150,128,88,0.55)';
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
