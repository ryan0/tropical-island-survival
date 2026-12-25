import { createCanvas } from '../../core/canvas';
import { FULL_TURN } from '../../core/maths';
import { createRandomStreams, type Random } from '../../core/random';

// The picture the atoll fern's fronds are cut from (atoll-fern.ts): three fronds, drawn by rule
// to the plant's photographs. A plant bears all three at once: old fronds cut into six pairs of
// long wavy lobes with a broad web left along the midrib and narrow round forks between them,
// younger ones with three pairs, and the youngest a plain strap. (With four pairs and wide gaps an
// old frond was an oak's leaf.) (They wore one frond cut out of a photograph, which had holes along its midrib and
// scraps of litter between its lobes: "many narrow, close lobes with black dashes between them".)
const WIDTH = 1024;
const HEIGHT = 512;

/** What a leaf's colour is, as the picture's numbers: measured on the photograph and toned to the island's sun. */
const LEAF = {
  blade: [104, 133, 60],
  rib: [138, 156, 84],
  spot: [176, 190, 92],
  /** The midrib is as dark as the stalk where it leaves it, and has gone green by this share of the frond. */
  ribAtItsFoot: [58, 48, 28],
  ribIsGreenBy: 0.55,
} as const;
/** The light on a lobe's halves: each is a shallow trough, dark along the rib and paler towards its edge. */
const SHEEN = { alongTheRib: 'rgba(22,44,10,0.16)', onTheHalf: 'rgba(196,214,150,0.13)' } as const;
const BLEMISH = 'rgba(52,34,20,0.8)';
const STALK = 'rgb(74,62,40)';
/** A patch of the stalk's colour: its middle, in dots, and half its side. */
const STALK_PATCH = { x: 1000, y: 490, half: 14 };

interface Lobes {
  /** So many to a side, from so far along the frond to so far. */
  pairs: number;
  from: number;
  to: number;
  /** The longest of them, and half its width, as shares of the frond's length. */
  longest: number;
  halfWide: number;
}

interface Frond {
  /** Where its foot is in the picture, and how long it is there (dots). */
  foot: readonly [x: number, y: number];
  length: number;
  /** How far it reaches either side of its midrib, as a share of its length. */
  halfAcross: number;
  lobes: Lobes | null;
  /** Its end lobe, or the whole blade of one that has no others: where it begins, and half its width. */
  end: { from: number; halfWide: number };
  blemishes: number;
}

export const FERN_FRONDS = {
  old: {
    foot: [8, 190],
    length: 590,
    halfAcross: 0.31,
    lobes: { pairs: 6, from: 0.05, to: 0.69, longest: 0.36, halfWide: 0.037 },
    end: { from: 0.66, halfWide: 0.045 },
    blemishes: 5,
  },
  younger: {
    foot: [612, 125],
    length: 400,
    halfAcross: 0.29,
    lobes: { pairs: 3, from: 0.12, to: 0.5, longest: 0.35, halfWide: 0.056 },
    end: { from: 0.46, halfWide: 0.066 },
    blemishes: 2,
  },
  youngest: {
    foot: [8, 446],
    length: 640,
    halfAcross: 0.092,
    lobes: null,
    end: { from: 0, halfWide: 0.078 },
    blemishes: 4,
  },
} as const satisfies Record<string, Frond>;

/** Where a frond lies in the picture, as three.js reads one: across from the left and up from the foot. */
export function whereInThePicture({ foot, length, halfAcross }: Frond) {
  return {
    along: [foot[0] / WIDTH, (foot[0] + length) / WIDTH],
    midrib: 1 - foot[1] / HEIGHT,
    halfAcross: (halfAcross * length) / HEIGHT,
  } as const;
}
export const STALK_IS_AT = [STALK_PATCH.x / WIDTH, 1 - STALK_PATCH.y / HEIGHT] as const;

const fernStreams = createRandomStreams(424181207);

const rgb = ([red, green, blue]: readonly [number, number, number], times: number) =>
  `rgb(${Math.round(red * times)},${Math.round(green * times)},${Math.round(blue * times)})`;

/** A lobe of a frond, in the picture's dots. */
interface Lobe {
  from: readonly [x: number, y: number];
  /** Which way its middle line sets out, and how far that turns on its way (radians). */
  angle: number;
  bends: number;
  length: number;
  halfWide: number;
  isAnEnd: boolean;
  /** The share of the lobe that its spots begin at: 1 for one that has none. */
  spotsFrom: number;
}

function paintLobe(
  context: CanvasRenderingContext2D,
  random: Random,
  { from: [x, y], angle, bends, length, halfWide, isAnEnd, spotsFrom }: Lobe,
): void {
  const STEPS = 28;
  const waves = 2 + random() * 1.5;
  const wavesFrom = random() * FULL_TURN;
  const middle: (readonly [x: number, y: number, way: number])[] = [];
  let atX = x;
  let atY = y;
  for (let step = 0; step <= STEPS; step++) {
    const way = angle + bends * (step / STEPS);
    middle.push([atX, atY, way]);
    atX += (Math.cos(way) * length) / STEPS;
    atY += (Math.sin(way) * length) / STEPS;
  }
  // (a side lobe is broadest where it leaves the midrib, in a round fork with the next; an end
  // lobe or a whole blade comes in from a point: both keep their width, wavy, and run to a tip)
  const halfAt = (share: number, side: number) => {
    const foot = isAnEnd ? Math.min(1, 0.25 + share * 3.4) : 1 + 0.7 * Math.exp(-share * 14);
    const tip = share < 0.5 ? 1 : 1 - ((share - 0.5) / 0.5) ** 1.9;
    const wavy = 1 + 0.13 * Math.sin(wavesFrom + side * 1.3 + share * waves * FULL_TURN);
    return halfWide * foot * tip * wavy;
  };
  const edge = (step: number, side: number): readonly [number, number] => {
    const [middleX, middleY, way] = middle[step];
    const out = halfAt(step / STEPS, side) * side;
    return [middleX - Math.sin(way) * out, middleY + Math.cos(way) * out];
  };
  context.beginPath();
  for (let step = 0; step <= STEPS; step++) context.lineTo(...edge(step, 1));
  for (let step = STEPS; step >= 0; step--) context.lineTo(...edge(step, -1));
  context.closePath();
  const light = 0.95 + 0.1 * random();
  const alongIt = context.createLinearGradient(x, y, atX, atY);
  alongIt.addColorStop(0, rgb(LEAF.blade, light * 0.88));
  alongIt.addColorStop(0.35, rgb(LEAF.blade, light));
  alongIt.addColorStop(1, rgb(LEAF.blade, light * 1.07));
  context.fillStyle = alongIt;
  context.fill();
  context.save();
  context.clip();
  // (one half lies a little from the light, as a blade folded along its rib does)
  context.fillStyle = 'rgba(24,44,10,0.13)';
  context.beginPath();
  for (const [middleX, middleY] of middle) context.lineTo(middleX, middleY);
  for (let step = STEPS; step >= 0; step--) context.lineTo(...edge(step, 1));
  context.closePath();
  context.fill();
  // (and each half is dark by the rib and catches the light between it and the edge)
  for (const side of [-1, 1]) {
    context.strokeStyle = SHEEN.onTheHalf;
    context.lineWidth = halfWide * 0.42;
    context.beginPath();
    for (let step = 2; step < STEPS - 3; step++) {
      const [middleX, middleY, way] = middle[step];
      const out = halfAt(step / STEPS, side) * 0.62 * side;
      context.lineTo(middleX - Math.sin(way) * out, middleY + Math.cos(way) * out);
    }
    context.stroke();
  }
  context.strokeStyle = SHEEN.alongTheRib;
  context.lineWidth = halfWide * 0.5;
  context.beginPath();
  for (let step = 0; step < STEPS - 4; step++) context.lineTo(middle[step][0], middle[step][1]);
  context.stroke();
  context.strokeStyle = 'rgba(40,66,20,0.2)';
  context.lineWidth = 1;
  for (let step = 1; step < STEPS; step++) {
    const [middleX, middleY, way] = middle[step];
    for (const side of [-1, 1]) {
      const out = way + side * 1.05;
      context.beginPath();
      context.moveTo(middleX, middleY);
      context.lineTo(
        middleX + Math.cos(out) * halfWide * 1.3,
        middleY + Math.sin(out) * halfWide * 1.3,
      );
      context.stroke();
    }
  }
  // (what marks this fern: the spots its spores ripen in show through, in a row to each side of a lobe's rib)
  context.fillStyle = rgb(LEAF.spot, light);
  for (let step = Math.ceil(spotsFrom * STEPS); step < STEPS - 2; step++) {
    const [middleX, middleY, way] = middle[step];
    for (const side of [-1, 1]) {
      if (random() < 0.25) continue;
      const out = halfAt(step / STEPS, side) * (0.42 + 0.2 * random()) * side;
      context.beginPath();
      context.arc(
        middleX - Math.sin(way) * out,
        middleY + Math.cos(way) * out,
        1.7 + 1.1 * random(),
        0,
        FULL_TURN,
      );
      context.fill();
    }
  }
  context.restore();
  context.strokeStyle = rgb(LEAF.rib, 0.96);
  context.lineCap = 'round';
  for (let step = 0; step < STEPS - 1; step++) {
    context.lineWidth = Math.max(0.7, (isAnEnd ? 3 : 2) * (1 - step / STEPS));
    context.beginPath();
    context.moveTo(middle[step][0], middle[step][1]);
    context.lineTo(middle[step + 1][0], middle[step + 1][1]);
    context.stroke();
  }
}

function paintFrond(context: CanvasRenderingContext2D, random: Random, frond: Frond): void {
  const { length, lobes, end } = frond;
  const [footX, footY] = frond.foot;
  if (lobes !== null) {
    // The blade that runs along the midrib between one lobe and the next.
    context.fillStyle = rgb(LEAF.blade, 0.9);
    context.beginPath();
    context.moveTo(footX, footY);
    context.lineTo(footX + lobes.from * length, footY - 0.03 * length);
    context.lineTo(footX + end.from * 1.12 * length, footY - 0.055 * length);
    context.lineTo(footX + end.from * 1.12 * length, footY + 0.055 * length);
    context.lineTo(footX + lobes.from * length, footY + 0.03 * length);
    context.closePath();
    context.fill();
    for (let pair = 0; pair < lobes.pairs; pair++) {
      const share = pair / (lobes.pairs - 1);
      for (const side of [-1, 1]) {
        const along =
          lobes.from + (lobes.to - lobes.from) * share + (random() + side * 0.5) * 0.024;
        // (the lowest pair is shorter than the next, and from there on they shorten to the end)
        const reach = (0.8 + 0.2 * Math.min(1, share * 3)) * (1 - 0.42 * share ** 1.5);
        paintLobe(context, random, {
          from: [footX + along * length, footY],
          angle: side * (1.12 - 0.34 * share + 0.1 * (random() - 0.5)),
          bends: -side * (0.22 + 0.2 * random()),
          length: lobes.longest * reach * (0.92 + 0.14 * random()) * length,
          halfWide: lobes.halfWide * (1 - 0.15 * share) * length,
          isAnEnd: false,
          // (its spores ripen on the outer half of an old frond, and towards the lobes' tips)
          spotsFrom: 1 - 0.85 * Math.max(0, share - 0.15),
        });
      }
    }
  }
  paintLobe(context, random, {
    from: [footX + end.from * length, footY],
    angle: 0,
    bends: 0,
    length: (1 - end.from) * length,
    halfWide: end.halfWide * length,
    isAnEnd: true,
    spotsFrom: lobes === null ? 0.4 : 0.15,
  });
  const alongTheMidrib = context.createLinearGradient(footX, 0, footX + length, 0);
  alongTheMidrib.addColorStop(0, rgb(LEAF.ribAtItsFoot, 1));
  alongTheMidrib.addColorStop(LEAF.ribIsGreenBy * 0.5, rgb(LEAF.ribAtItsFoot, 1.25));
  alongTheMidrib.addColorStop(LEAF.ribIsGreenBy, rgb(LEAF.rib, 1));
  context.strokeStyle = alongTheMidrib;
  context.lineWidth = 3.4;
  context.beginPath();
  context.moveTo(footX, footY);
  context.lineTo(footX + Math.max(0.6, end.from) * length, footY);
  context.stroke();
  // Where it has been eaten and has browned, on what is painted already.
  context.save();
  context.globalCompositeOperation = 'source-atop';
  context.fillStyle = BLEMISH;
  for (let blemish = 0; blemish < frond.blemishes; blemish++) {
    const along = 0.2 + 0.7 * random();
    const aside = (random() - 0.5) * 1.1 * frond.halfAcross;
    context.beginPath();
    context.ellipse(
      footX + along * length,
      footY + aside * length,
      2 + 5 * random(),
      1.5 + 2.5 * random(),
      random() * FULL_TURN,
      0,
      FULL_TURN,
    );
    context.fill();
  }
  context.restore();
}

export function paintFernFronds(): HTMLCanvasElement {
  const { canvas, context } = createCanvas(WIDTH, HEIGHT, "the atoll fern's fronds");
  for (const [name, frond] of Object.entries(FERN_FRONDS)) {
    paintFrond(context, fernStreams(name), frond);
  }
  context.fillStyle = STALK;
  const { x, y, half } = STALK_PATCH;
  context.fillRect(x - half, y - half, 2 * half, 2 * half);
  return canvas;
}
