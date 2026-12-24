import { createCanvas } from '../../core/canvas';
import { mix } from '../../core/maths';
import { createRandomStreams, type Random } from '../../core/random';

// The picture a bay cedar is built of (bay-cedar.ts): three leafy shoots half a metre long, each a
// brown twig with side twigs that turn up beside it, every one a spike of small narrow leaves; and
// a strip of its bark. The leaves are three tufts cut from a photograph (pictures/bay-cedar.webp),
// set tuft over tuft up each spike, a dead leaf's tan and the husks of its fruit among them; the
// few open flowers, no bigger than a fingernail, are painted on.

const WIDTH = 1024;
const HEIGHT = 512;
const TUFTS = 3;
const TUFT_SIDE = 192;
export const SHOOTS = 3;
const SHOOT_IS_WIDE = 256;
const BARK = { left: SHOOTS * SHOOT_IS_WIDE + 8, width: 240 };

const SHOOT = {
  /** A tuft's side as drawn (dots; ten to the centimetre): at a spike's foot and at its tip. */
  tuft: [66, 40],
  /** So many tufts up a spike, and so far apart (dots). */
  tuftsToASpike: [3, 6],
  tuftsApart: 24,
  /** So many side twigs, from so far up the shoot to so far. */
  sideTwigs: 11,
  from: 0.06,
  to: 0.74,
  /** How far a side twig's spike begins from the shoot's own twig (dots). */
  standsOff: [22, 88],
  /** What is behind the rest is darkened by this much. */
  behindIsDark: 0.4,
  /** One tuft in so many has its dead flowers' red husks; the rest are leaves alone. */
  withHusksOneIn: 9,
  flowers: 2,
} as const;

const TWIG = 'rgb(96,70,52)';
const streams = createRandomStreams(720415836);

/** Where a shoot is in the picture, as three.js reads one: across from the left and up from the foot. */
export function shootInThePicture(which: number): { from: number; to: number } {
  return {
    from: (which * SHOOT_IS_WIDE + 2) / WIDTH,
    to: ((which + 1) * SHOOT_IS_WIDE - 2) / WIDTH,
  };
}
/** And its bark, across. */
export const BARK_IS_AT = {
  from: (BARK.left + 4) / WIDTH,
  to: (BARK.left + BARK.width - 4) / WIDTH,
} as const;

export function paintBayCedarShoots(tufts: HTMLCanvasElement): HTMLCanvasElement {
  const { canvas, context } = createCanvas(WIDTH, HEIGHT, "a bay cedar's shoots");
  const leavesAlone = withoutHusks(tufts);
  for (let which = 0; which < SHOOTS; which++) {
    const shoot = createCanvas(SHOOT_IS_WIDE, HEIGHT, "one of a bay cedar's shoots");
    paintShoot(shoot.context, tufts, leavesAlone, streams(`shoot ${which}`));
    context.drawImage(shoot.canvas, which * SHOOT_IS_WIDE, 0);
  }
  paintBark(context, streams('bark'));
  return canvas;
}

/**
 * The tufts with the red and tan of their old flowers turned to leaf. (Every tuft in the photograph
 * has some: laid a hundred to a shoot, they freckled the whole bush red.)
 */
function withoutHusks(tufts: HTMLCanvasElement): HTMLCanvasElement {
  const { canvas, context } = createCanvas(tufts.width, tufts.height, "a bay cedar's leaves alone");
  context.drawImage(tufts, 0, 0);
  const dots = context.getImageData(0, 0, tufts.width, tufts.height);
  const { data } = dots;
  for (let at = 0; at < data.length; at += 4) {
    const redder = data[at] / Math.max(1, data[at + 1]);
    if (redder < 1.02) continue;
    const light = data[at] * 0.3 + data[at + 1] * 0.7;
    data[at] = light * 0.88;
    data[at + 1] = light;
    data[at + 2] = light * 0.56;
  }
  context.putImageData(dots, 0, 0);
  return canvas;
}

function paintShoot(
  context: CanvasRenderingContext2D,
  tufts: HTMLCanvasElement,
  leavesAlone: HTMLCanvasElement,
  random: Random,
): void {
  const middle = SHOOT_IS_WIDE / 2;
  const bend = (random() - 0.5) * 50;
  /** The shoot's own twig so far up it, 0 to 1. */
  const twigAt = (up: number): readonly [x: number, y: number] => [
    middle + bend * Math.sin(up * Math.PI),
    HEIGHT - up * (HEIGHT - 40),
  ];

  function paintTuft(x: number, y: number, side: number, turn: number): void {
    const tuft = Math.floor(random() * TUFTS);
    context.save();
    context.translate(x, y);
    context.rotate(turn);
    if (random() < 0.5) context.scale(-1, 1);
    context.drawImage(
      random() * SHOOT.withHusksOneIn < 1 ? tufts : leavesAlone,
      tuft * TUFT_SIDE,
      0,
      TUFT_SIDE,
      TUFT_SIDE,
      -side / 2,
      -side * 0.62,
      side,
      side,
    );
    context.restore();
  }

  /** A spike of leaves from a point, its tufts from the lowest up, each over the one below. */
  function paintSpike(x: number, y: number, leans: number, size: number): void {
    const [fewest, most] = SHOOT.tuftsToASpike;
    const count = fewest + Math.floor(random() * (most - fewest + 1));
    let [atX, atY] = [x, y];
    for (let tuft = 0; tuft < count; tuft++) {
      const up = tuft / Math.max(1, count - 1);
      const side = mix(SHOOT.tuft[0], SHOOT.tuft[1], up) * size;
      if (atY > side * 0.62)
        paintTuft(atX, atY, side, leans * (1 - 0.6 * up) + (random() - 0.5) * 0.5);
      const slope = leans * (1 - 0.7 * up);
      atX += Math.sin(slope) * SHOOT.tuftsApart * size;
      atY -= Math.cos(slope) * SHOOT.tuftsApart * size;
    }
  }

  function paintTwig(
    from: readonly [number, number],
    to: readonly [number, number],
    thick: number,
  ) {
    context.strokeStyle = TWIG;
    context.lineCap = 'round';
    context.lineWidth = thick;
    context.beginPath();
    context.moveTo(...from);
    context.quadraticCurveTo(to[0], mix(from[1], to[1], 0.35), to[0], to[1]);
    context.stroke();
  }

  for (const isBehind of [true, false]) {
    for (let twig = 0; twig < SHOOT.sideTwigs; twig++) {
      const up = mix(SHOOT.from, SHOOT.to, (twig + random() * 0.7) / SHOOT.sideTwigs);
      const side = twig % 2 === (isBehind ? 0 : 1) ? 1 : -1;
      const foot = twigAt(up);
      const off = side * mix(SHOOT.standsOff[0], SHOOT.standsOff[1], random()) * (1 - 0.45 * up);
      const spikeFoot = [foot[0] + off, foot[1] - 26 - 26 * random()] as const;
      paintTwig(foot, spikeFoot, 3);
      paintSpike(spikeFoot[0], spikeFoot[1], side * (0.05 + 0.4 * random()), 0.82 + 0.3 * random());
    }
    if (!isBehind) break;
    // (the shoot's own twig runs up through them, its foot bare)
    context.save();
    context.globalCompositeOperation = 'source-atop';
    context.fillStyle = `rgba(22,30,12,${SHOOT.behindIsDark})`;
    context.fillRect(0, 0, SHOOT_IS_WIDE, HEIGHT);
    context.restore();
    for (let step = 0; step < 12; step++) {
      paintTwig(twigAt(step / 13), twigAt((step + 1) / 13), mix(8, 3, step / 12));
    }
  }
  const [topX, topY] = twigAt(0.84);
  paintSpike(topX, topY, 0, 1);
  // Its flowers: five yellow petals.
  for (let flower = 0; flower < SHOOT.flowers; flower++) {
    const [x, y] = twigAt(0.3 + 0.6 * random());
    const [atX, atY] = [x + (random() - 0.5) * 110, y - 20];
    for (let petal = 0; petal < 5; petal++) {
      const way = (petal / 5) * Math.PI * 2;
      context.fillStyle = petal % 2 === 0 ? 'rgb(214,190,44)' : 'rgb(196,168,34)';
      context.beginPath();
      context.arc(atX + Math.cos(way) * 4.2, atY + Math.sin(way) * 3.6, 3.4, 0, Math.PI * 2);
      context.fill();
    }
  }
}

/** Dark, furrowed along the stem. */
function paintBark(context: CanvasRenderingContext2D, random: Random): void {
  context.fillStyle = 'rgb(112,90,72)';
  context.fillRect(BARK.left, 0, BARK.width, HEIGHT);
  for (let furrow = 0; furrow < 420; furrow++) {
    const isDark = random() < 0.55;
    context.fillStyle = isDark ? 'rgba(48,36,28,0.4)' : 'rgba(168,146,122,0.35)';
    const long = 20 + random() * 90;
    context.fillRect(
      BARK.left + random() * (BARK.width - 3),
      random() * HEIGHT - long / 2,
      1 + random() * 2.4,
      long,
    );
  }
}
