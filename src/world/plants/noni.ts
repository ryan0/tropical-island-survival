import { createCanvas } from '../../core/canvas';
import { FULL_TURN, lengthOfSides, mix, type Triple, GOLDEN_ANGLE } from '../../core/maths';
import { createRandomStreams, type Random, within } from '../../core/random';
import { boughFrom } from './boughs';
import type { PlantModel } from './plant-shape';
import {
  addBallTriangles,
  addLeafStrip,
  createTriangles,
  type Corner,
  type LeafRow,
  type Triangles,
} from './plant-triangles';

// Noni (Morinda citrifolia), the shrub of the shade behind the hedge: several stems from one foot,
// and at the end of every branch three or four pairs of leaves as long as a forearm, dark, glossy
// and quilted between their veins, the lower ones hanging; among them lumpy fruits the size of a
// small potato, green and then waxy white. No other shrub here has leaves so large or so dark. Its
// leaf and its fruit are cut from photographs (pictures/noni.webp); its bark is painted into the
// picture's empty corner (`withItsBark`).

const WIDTH = 320;
const HEIGHT = 384;
/** Where things are in the picture (dots). The leaf's stalk is uppermost. */
const LEAF = { left: 0, top: 6, width: 208, height: 376, midrib: 105 } as const;
const FRUIT = { middle: [264, 52], radius: 43 } as const;
const BARK = { left: 216, top: 120, width: 100, height: 256 } as const;

const NONI = {
  /** Its branches' ends stand on the upper face of a round: its middle and its reach (m). */
  middle: [0, 0.95, 0],
  reach: [0.86, 0.72, 0.86],
  branchEnds: 23,
  /** The lowest of them, and how far in from that face some are, as shares of its reach. */
  lowest: -0.62,
  comesIn: 0.34,
  /** Pairs of leaves at a branch's end, each turned a quarter from the last; from afar the lower ones alone. */
  pairs: 4,
  pairsFromAfar: 2,
  /** A leaf's length from its foot (m), the lowest pair's and the topmost's; half its width beside that. */
  leafIsLong: [0.33, 0.17],
  halfAsWide: 0.29,
  largerFromAfar: 1.12,
  pairsApart: 0.075,
  /** The lowest pair stands so far down the branch from its end (m). */
  downTheBranch: 0.13,
  /** How far a leaf stands up from level at its foot, the lowest pair and the topmost (radians), and how far it has bent over at its tip. */
  rises: [-0.05, 0.85],
  bendsOver: [0.7, 1.35],
  /** Its two halves stand up from its midrib by this share of their breadth. */
  folded: 0.3,
  /** How light a leaf is, low down inside the bush and at its top. */
  shade: [0.52, 1.06],
  /** One branch's end in so many has a fruit; how large it is (m, half its length and half its breadth). */
  fruitOneIn: 4,
  fruit: [0.044, 0.034],
  /** Its stems fork so far out (as a share of its reach) and so high (m), and a branch goes from there to each end. */
  stems: 5,
  forksOut: 0.42,
  forksHigh: [0.42, 0.8],
  stemRadius: [0.034, 0.022],
  branchRadius: [0.016, 0.005],
  /**
   * The picture is toned for the leaf, which is dark; the fruit is a waxy yellowish white, so it is
   * lit back up by this, to four fifths of its photograph. (With more blue, under the blue of a
   * crown's shade, it was lilac.)
   */
  fruitShade: [1.6, 1.36, 1.95],
} as const;

interface Leaf {
  foot: Triple;
  /** The level way it goes out, and how steeply it rises (radians). */
  way: number;
  rises: number;
  long: number;
  light: number;
  isNear: boolean;
}

function addLeaf(
  triangles: Triangles,
  random: Random,
  { foot, way, rises, long, light, isNear }: Leaf,
): void {
  const bendsOver = within(random, NONI.bendsOver);
  const twist = (random() - 0.5) * 0.5;
  const isMirrored = random() < 0.5 ? -1 : 1;
  const [outX, outZ] = [Math.cos(way), Math.sin(way)];
  // (so far along it, and there so wide a share of its picture: no narrower than the leaf is there,
  // or its round sides are cut straight)
  const rows = isNear
    ? ([
        [0, 0.62],
        [0.42, 1],
        [1, 0.75],
      ] as const)
    : ([
        [0, 0.96],
        [1, 0.96],
      ] as const);
  let previous: LeafRow | null = null;
  let [out, up, last] = [0, 0, 0];
  for (const [along, wide] of rows) {
    const slope = rises - bendsOver * ((along + last) / 2) ** 1.1;
    out += Math.cos(slope) * (along - last) * long;
    up += Math.sin(slope) * (along - last) * long;
    last = along;
    const here = rises - bendsOver * along;
    const half = long * NONI.halfAsWide * wide;
    const corner = (side: number): Corner => {
      const aside = side * half;
      const turned = side * NONI.folded * 0.7 * isMirrored;
      return [
        foot[0] + outX * out - outZ * aside,
        Math.max(0.02, foot[1] + up + half * NONI.folded * Math.abs(side) + aside * twist),
        foot[2] + outZ * out + outX * aside,
        (LEAF.left + LEAF.midrib + side * isMirrored * wide * (LEAF.midrib - 1)) / WIDTH,
        1 - (LEAF.top + along * (LEAF.height - 2)) / HEIGHT,
        -Math.sin(here) * outX + turned * outZ * isMirrored,
        Math.cos(here),
        -Math.sin(here) * outZ - turned * outX * isMirrored,
        light * mix(0.8, 1.04, Math.min(1, along * 1.6)),
      ];
    };
    const row: LeafRow = [corner(-1), corner(0), corner(1)];
    if (previous !== null) {
      if (isNear) addLeafStrip(triangles, previous, row);
      else {
        // (from afar without its fold)
        triangles.add(previous[0], previous[2], row[2]);
        triangles.add(previous[0], row[2], row[0]);
      }
    }
    previous = row;
  }
}

function addFruit(triangles: Triangles, random: Random, at: Triple, isNear: boolean): void {
  const [long, broad] = NONI.fruit;
  const size = 0.75 + 0.45 * random();
  const lean = (random() - 0.5) * 0.9;
  const [segments, rings] = isNear ? [11, 7] : [4, 3];
  const corners: Corner[] = [];
  for (let ring = 0; ring <= rings; ring++) {
    const down = (ring / rings) * Math.PI;
    for (let segment = 0; segment <= segments; segment++) {
      const round = (segment / segments) * FULL_TURN;
      // (blunter at its ends than a ball)
      const [across, y] = [Math.sin(down) ** 0.75, Math.cos(down)];
      const [x, z] = [across * Math.cos(round), across * Math.sin(round)];
      const lump = 1 + (isNear ? 0.05 * Math.sin((segment % segments) * 2.4 + ring * 1.7) : 0);
      const [level, high] = [x * broad * size * lump, y * long * size];
      corners.push([
        at[0] + level * Math.cos(lean) - high * Math.sin(lean),
        at[1] + level * Math.sin(lean) + high * Math.cos(lean),
        at[2] + z * broad * size * lump,
        // (its one picture seen from two sides, and never at its edge)
        (FRUIT.middle[0] + x * FRUIT.radius * 0.86) / WIDTH,
        1 - (FRUIT.middle[1] - y * FRUIT.radius * 0.86) / HEIGHT,
        x,
        y,
        z,
        NONI.fruitShade,
      ]);
    }
  }
  addBallTriangles(corners, segments, rings, (a, b, c) => {
    triangles.add(a, b, c);
  });
}

/** A stem or a branch, which bows upwards as it goes out. */
function addStem(
  triangles: Triangles,
  foot: Triple,
  to: Triple,
  radii: readonly [number, number],
  barkFrom: number,
  SIDES: number,
): void {
  const points: Triple[] = [
    foot,
    [mix(foot[0], to[0], 0.55), mix(foot[1], to[1], 0.42), mix(foot[2], to[2], 0.55)],
    to,
  ];
  const rows = points.map(([x, y, z], at) => {
    const radius = mix(radii[0], radii[1], at / 2);
    return Array.from({ length: SIDES + 1 }, (_, side): Corner => {
      const turned = (side / SIDES) * FULL_TURN;
      const [faceX, faceZ] = [Math.cos(turned), Math.sin(turned)];
      return [
        x + faceX * radius,
        y,
        z + faceZ * radius,
        (BARK.left + 3 + (side / SIDES) * (BARK.width - 6)) / WIDTH,
        1 -
          (BARK.top + 3 + (1 - mix(barkFrom, barkFrom + 0.5, at / 2)) * (BARK.height - 6)) / HEIGHT,
        faceX,
        0.25,
        faceZ,
        mix(0.9, 0.7, at / 2),
      ];
    });
  });
  for (let at = 1; at < rows.length; at++) {
    for (let side = 0; side < SIDES; side++) {
      triangles.add(rows[at - 1][side], rows[at][side + 1], rows[at - 1][side + 1]);
      triangles.add(rows[at - 1][side], rows[at][side], rows[at][side + 1]);
    }
  }
}

function shrub(random: Random, isNear: boolean): Triangles {
  const triangles = createTriangles();
  const { middle, reach } = NONI;
  triangles.turnWith(boughFrom([0, 0, 0], middle));
  const forks = Array.from({ length: NONI.stems }, (_, stem): Triple => {
    const round = (stem / NONI.stems) * FULL_TURN + random() * 0.8;
    const out = NONI.forksOut * (0.6 + 0.7 * random());
    const fork: Triple = [
      Math.cos(round) * reach[0] * out,
      within(random, NONI.forksHigh),
      Math.sin(round) * reach[2] * out,
    ];
    const foot: Triple = [Math.cos(round) * 0.08, 0, Math.sin(round) * 0.08];
    addStem(triangles, foot, fork, NONI.stemRadius, 0, isNear ? 4 : 2);
    return fork;
  });
  for (let which = 0; which < NONI.branchEnds; which++) {
    // (spread evenly over the round, and then each a little out of its place)
    const up = mix(1, NONI.lowest, (which + 0.5 * random()) / NONI.branchEnds);
    const level = Math.sqrt(Math.max(0, 1 - up * up));
    const round = which * GOLDEN_ANGLE + random() * 0.7;
    const out = 1 - NONI.comesIn * random();
    const end: Triple = [
      middle[0] + Math.cos(round) * level * reach[0] * out,
      middle[1] + up * reach[1] * out,
      middle[2] + Math.sin(round) * level * reach[2] * out,
    ];
    const high = Math.min(1, Math.max(0, (end[1] - 0.3) / 1.2));
    const light = mix(NONI.shade[0], NONI.shade[1], high) * (0.9 + 0.2 * random());
    if (isNear) {
      const fromIt = (fork: Triple) => lengthOfSides(fork[0] - end[0], fork[2] - end[2]);
      const nearest = forks.reduce((best, fork) => (fromIt(fork) < fromIt(best) ? fork : best));
      // (up to its topmost pair of leaves)
      const top = end[1] + (NONI.pairs - 1) * NONI.pairsApart - NONI.downTheBranch;
      addStem(triangles, nearest, [end[0], top + 0.01, end[2]], NONI.branchRadius, 0.5, 3);
    }
    triangles.hangOn(end);
    const first = random() * FULL_TURN;
    const hasFruit = random() * NONI.fruitOneIn < 1;
    for (let pair = 0; pair < NONI.pairs; pair++) {
      const share = pair / (NONI.pairs - 1);
      const long = mix(NONI.leafIsLong[0], NONI.leafIsLong[1], share) * (0.85 + 0.3 * random());
      const rises = mix(NONI.rises[0], NONI.rises[1], share);
      const numbers = [random(), random(), random(), random()];
      const isDrawn = isNear || pair < NONI.pairsFromAfar;
      for (const side of [0, 1]) {
        const way = first + (pair * FULL_TURN) / 4 + side * Math.PI + (numbers[side] - 0.5) * 0.7;
        // (the leaves on the bush's outer side go out and hang, those turned to its middle stand up)
        const outward = Math.cos(way - round) * level;
        const leaf = createLeafRandom(numbers[2 + side]);
        if (!isDrawn) continue;
        addLeaf(triangles, leaf, {
          foot: [end[0], end[1] + pair * NONI.pairsApart - NONI.downTheBranch, end[2]],
          way,
          rises: rises - outward * 0.3 + (numbers[side] - 0.5) * 0.4,
          long: long * (isNear ? 1 : NONI.largerFromAfar),
          light,
          isNear,
        });
      }
    }
    if (hasFruit) {
      const beside: Triple = [
        end[0] + Math.cos(first + 0.8) * 0.06,
        end[1] + 0.07,
        end[2] + Math.sin(first + 0.8) * 0.06,
      ];
      addFruit(triangles, createLeafRandom(first / FULL_TURN), beside, isNear);
    }
    triangles.hangOn(null);
  }
  return triangles;
}

/** A few numbers of a leaf's own from one, the same near and far, so that a leaf left out from afar moves no other. */
function createLeafRandom(seed: number): Random {
  let last = seed;
  return () => {
    last = (last * 97.31 + 0.137) % 1;
    return last;
  };
}

/** A noni: its shape near the eye and from further off. */
export function noni(createRandom: () => Random): PlantModel {
  return {
    full: shrub(createRandom(), true).geometry(),
    simpler: shrub(createRandom(), false).geometry(),
  };
}

const streams = createRandomStreams(460813572);

/** The picture of its leaf and its fruit, with its bark painted in the picture's empty corner. */
export function withItsBark(leafAndFruit: HTMLCanvasElement): HTMLCanvasElement {
  const random = streams('bark');
  const { canvas, context } = createCanvas(WIDTH, HEIGHT, "a noni's leaf, fruit and bark");
  context.drawImage(leafAndFruit, 0, 0);
  const { left, top, width, height } = BARK;
  // (grey-brown below, and green at the branch's end, which is uppermost)
  const skin = context.createLinearGradient(0, top, 0, top + height);
  skin.addColorStop(0, 'rgb(92,118,58)');
  skin.addColorStop(0.35, 'rgb(122,116,84)');
  skin.addColorStop(1, 'rgb(128,116,98)');
  context.fillStyle = skin;
  context.fillRect(left, top, width, height);
  for (let mark = 0; mark < 260; mark++) {
    context.fillStyle = random() < 0.6 ? 'rgba(66,56,44,0.3)' : 'rgba(190,182,160,0.25)';
    const long = 4 + random() * 22;
    context.fillRect(
      left + random() * width,
      top + random() * (height - long),
      1 + random() * 2,
      long,
    );
  }
  return canvas;
}
