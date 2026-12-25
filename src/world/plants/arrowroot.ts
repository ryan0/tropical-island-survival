import { createCanvas } from '../../core/canvas';
import { FULL_TURN, mix, type Triple } from '../../core/maths';
import { createRandomStreams, type Random, within } from '../../core/random';
import type { PlantModel } from './plant-shape';
import { createTriangles, type Corner, type Triangles } from './plant-triangles';

// Polynesian arrowroot (Tacca leontopetaloides), which stands half wild behind an atoll's beach and
// under its palms: a few ribbed stalks "like giant celery", knee to hip high, each holding out
// level one great leaf of three divisions, every one cut again into long pointed lobes that hang
// at their ends. Its leaf's divisions are cut from a photograph (pictures/arrowroot-leaf.webp); its
// stalk is painted into the picture's empty foot (`withItsStalk`). (Each plant once bore its head of
// berries among long whiskers too, painted on two cards: a clump of ten had ten of them, all alike,
// the first thing seen and the least like its photograph.)

const arrowrootStreams = createRandomStreams(318207459);

const WIDTH = 768;
const HEIGHT = 512;

/** One of a leaf's divisions in the picture (dots): it lies along x, its foot at the left. */
interface Division {
  left: number;
  top: number;
  across: number;
  /** Where its midrib runs, from its top. */
  midrib: number;
  /** Rows across it, close about what is leaf there: so far along it, from so far down to so far down. */
  rows: readonly (readonly [along: number, from: number, to: number])[];
  /** Which of those rows are enough from further off. */
  rowsFromAfar: readonly number[];
}

const DIVISIONS: readonly Division[] = [
  {
    left: 0,
    top: 0,
    across: 384,
    midrib: 213,
    rows: [
      [0, 200, 232],
      [65, 168, 290],
      [160, 100, 368],
      [290, 2, 376],
      [322, 30, 392],
      [384, 130, 300],
    ],
    rowsFromAfar: [0, 3, 5],
  },
  {
    left: 384,
    top: 0,
    across: 384,
    midrib: 114,
    rows: [
      [0, 92, 128],
      [90, 70, 160],
      [200, 25, 212],
      [275, 0, 222],
      [384, 100, 150],
    ],
    rowsFromAfar: [0, 3, 4],
  },
  {
    left: 384,
    top: 256,
    across: 384,
    midrib: 108,
    rows: [
      [0, 98, 118],
      [120, 58, 148],
      [200, 35, 168],
      [290, 0, 216],
      [384, 90, 126],
    ],
    rowsFromAfar: [0, 3, 4],
  },
];
/** Where the stalk's skin is painted (dots). */
const STALK_IS_AT = { left: 0, top: 408, width: 256, height: 104 };

/** The leaves of one plant, each on a stalk of its own (m): the tallest first. */
const LEAVES = [
  { stalk: 0.88, blade: 0.66 },
  { stalk: 0.72, blade: 0.68 },
  { stalk: 0.58, blade: 0.6 },
  { stalk: 0.38, blade: 0.5 },
  { stalk: 0.2, blade: 0.36 },
] as const;

const ARROWROOT = {
  /** The stalks rise from within so far of one another (m), and lean out by so much (radians). */
  footAcross: 0.2,
  leans: [0.08, 0.34],
  stalkRadius: [0.021, 0.012],
  /**
   * A leaf's divisions stand round its stalk's top: each so far round from the way it leans
   * (radians, give or take `wanders`), and so long beside the first. (Its three divisions part again
   * at their feet: drawn as three, a leaf was a bird's foot.)
   */
  divisions: [
    { round: 0, long: 1 },
    { round: -1.12, long: 0.95 },
    { round: 1.12, long: 0.95 },
    { round: -2.3, long: 0.74 },
    { round: 2.3, long: 0.74 },
  ],
  wanders: 0.16,
  /** A division is this much broader than in its picture, where its sides hang away from the eye. */
  broader: 1.32,
  /** A division leaves its stalk rising so steeply, and has bent over by so much at its tip (radians). */
  rises: [0.2, 0.42],
  bendsOver: [0.55, 1.0],
  /** The whole leaf is tipped out from its plant by so much (radians), so that its face is seen from beside it. */
  tipsOut: [0.22, 0.6],
  /** Its two halves stand up from its midrib by this share of their breadth near it, and their outer lobes hang by this one. */
  folded: 0.3,
  lobesHang: 0.34,
  /** A leaf's shade where the divisions meet, over the stalk, and at their ends. */
  shade: [0.86, 1.02],
} as const;

/** A stalk from the ground to `to`, bowed a little outwards; `sides` 2 is one flat card. */
function addStalk(
  triangles: Triangles,
  from: Triple,
  to: Triple,
  radius: readonly [number, number],
  sides: number,
  pieces: number,
): void {
  const { left, top, width, height } = STALK_IS_AT;
  const rowAt = (along: number): Corner[] => {
    // (upright from the ground, and leaning more the higher)
    const out = along ** 1.5;
    const reach = mix(radius[0], radius[1], along);
    return Array.from({ length: sides + 1 }, (_, side) => {
      const round = (side / sides) * FULL_TURN;
      const x = Math.cos(round);
      const z = Math.sin(round);
      return [
        mix(from[0], to[0], out) + x * reach,
        mix(from[1], to[1], along),
        mix(from[2], to[2], out) + z * reach,
        (left + 4 + (width - 8) * along) / WIDTH,
        1 - (top + 4 + (height - 8) * (side / sides)) / HEIGHT,
        x,
        0.25,
        z,
        mix(0.8, 1, along),
      ] as const;
    });
  };
  let previous = rowAt(0);
  for (let piece = 1; piece <= pieces; piece++) {
    const row = rowAt(piece / pieces);
    for (let side = 0; side < sides; side++) {
      triangles.add(previous[side], row[side + 1], previous[side + 1]);
      triangles.add(previous[side], row[side], row[side + 1]);
    }
    previous = row;
  }
}

/** How a division of a leaf lies: from the stalk's top out that level way (radians), so long. */
interface DivisionLies {
  foot: Triple;
  way: number;
  length: number;
  /** How far the leaf's outer side is tipped down this way (radians). */
  tipsOut: number;
  isNear: boolean;
}

function addDivision(
  triangles: Triangles,
  random: Random,
  division: Division,
  { foot, way, length, tipsOut, isNear }: DivisionLies,
): void {
  const isMirrored = random() < 0.5 ? -1 : 1;
  const rises = within(random, ARROWROOT.rises) - tipsOut;
  const bendsOver = within(random, ARROWROOT.bendsOver);
  const twist = (random() - 0.5) * 0.35;
  const light = 0.92 + 0.16 * random();
  // (each side's lobes hang by their own amount)
  const hangs = [0.7 + 0.6 * random(), 0.7 + 0.6 * random()];
  const outX = Math.cos(way);
  const outZ = Math.sin(way);
  const dot = length / division.across;
  const rows = isNear ? division.rows : division.rowsFromAfar.map((row) => division.rows[row]);
  /** The midrib's place so far along it: it rises, bends over and falls. */
  const midribAt = (share: number): readonly [out: number, up: number, slope: number] => {
    const STEPS = 6;
    let out = 0;
    let up = 0;
    for (let step = 0; step < STEPS; step++) {
      const slope = rises - bendsOver * (((step + 0.5) / STEPS) * share) ** 1.2;
      out += (Math.cos(slope) * share * length) / STEPS;
      up += (Math.sin(slope) * share * length) / STEPS;
    }
    return [out, up, rises - bendsOver * share ** 1.2];
  };
  const shares = isNear ? [-1, 0, 1] : [-1, 1];
  const corners = rows.map(([along, from, to]) => {
    const [out, up, slope] = midribAt(along / division.across);
    return shares.map((share): Corner => {
      const row = share < 0 ? mix(division.midrib, from, -share) : mix(division.midrib, to, share);
      const aside = (row - division.midrib) * dot * ARROWROOT.broader * isMirrored;
      const far = Math.abs(aside) / length;
      const hang = hangs[share < 0 ? 0 : 1];
      const lift =
        length * (ARROWROOT.folded * far - ARROWROOT.lobesHang * 2.4 * hang * far * far) +
        aside * twist;
      const x = foot[0] + out * outX - aside * outZ;
      const z = foot[2] + out * outZ + aside * outX;
      const tilt = (ARROWROOT.folded - ARROWROOT.lobesHang * 4.8 * hang * far) * 0.55;
      const turned = Math.sign(aside) * tilt;
      return [
        x,
        Math.max(0.02, foot[1] + up + lift),
        z,
        (division.left + along) / WIDTH,
        1 - (division.top + row) / HEIGHT,
        -Math.sin(slope) * outX + turned * outZ,
        Math.cos(slope),
        -Math.sin(slope) * outZ - turned * outX,
        light *
          mix(ARROWROOT.shade[0], ARROWROOT.shade[1], Math.min(1, (along / division.across) * 2)),
      ];
    });
  });
  for (let row = 1; row < corners.length; row++) {
    for (let side = 0; side < shares.length - 1; side++) {
      const [a, b] = [corners[row - 1][side], corners[row - 1][side + 1]];
      const [c, d] = [corners[row][side], corners[row][side + 1]];
      triangles.add(a, b, d);
      triangles.add(a, d, c);
    }
  }
}

function arrowrootShape(random: Random, isNear: boolean): Triangles {
  const triangles = createTriangles();
  LEAVES.forEach(({ stalk, blade }, which) => {
    // (they stand round one another as a plant's leaves do, none over the next)
    const way = which * 2.4 + (random() - 0.5) * 0.7;
    const leans = within(random, ARROWROOT.leans) * (1 + 0.35 * which);
    const from: Triple = [
      Math.cos(way) * ARROWROOT.footAcross * random(),
      0,
      Math.sin(way) * ARROWROOT.footAcross * random(),
    ];
    const to: Triple = [
      from[0] + Math.cos(way) * Math.sin(leans) * stalk,
      Math.cos(leans) * stalk,
      from[2] + Math.sin(way) * Math.sin(leans) * stalk,
    ];
    addStalk(triangles, from, to, ARROWROOT.stalkRadius, isNear ? 4 : 2, isNear ? 2 : 1);
    const first = Math.floor(random() * DIVISIONS.length);
    const tipsOut = within(random, ARROWROOT.tipsOut);
    ARROWROOT.divisions.forEach(({ round, long }, at) => {
      const standsOff = round + (random() - 0.5) * 2 * ARROWROOT.wanders;
      addDivision(triangles, random, DIVISIONS[(first + at) % DIVISIONS.length], {
        foot: to,
        way: way + standsOff,
        length: blade * long * (0.92 + 0.16 * random()),
        tipsOut: tipsOut * Math.cos(standsOff),
        isNear,
      });
    });
  });
  return triangles;
}

/** An arrowroot plant: its shape near the eye and from further off. */
export function arrowroot(createRandom: () => Random): PlantModel {
  return {
    full: arrowrootShape(createRandom(), true).geometry(),
    simpler: arrowrootShape(createRandom(), false).geometry(),
  };
}

/** The picture of its leaf, with its stalk's ribbed skin painted in the picture's empty foot. */
export function withItsStalk(leaf: HTMLCanvasElement): HTMLCanvasElement {
  const random = arrowrootStreams('stalk');
  const { canvas, context } = createCanvas(WIDTH, HEIGHT, "an arrowroot's leaf and stalk");
  context.drawImage(leaf, 0, 0);
  const { left, top, width, height } = STALK_IS_AT;
  context.fillStyle = 'rgb(92,116,52)';
  context.fillRect(left, top, width, height);
  for (let rib = 0; rib < 13; rib++) {
    const down = top + (rib + random() * 0.4) * (height / 13);
    context.fillStyle = 'rgba(140,160,92,0.5)';
    context.fillRect(left, down, width, 2.4);
    context.fillStyle = 'rgba(48,68,26,0.55)';
    context.fillRect(left, down + 3.4, width, 2);
  }
  for (let fleck = 0; fleck < 90; fleck++) {
    context.fillStyle = 'rgba(66,58,34,0.35)';
    context.fillRect(left + random() * width, top + random() * height, 3 + random() * 9, 1.2);
  }
  return canvas;
}
