import { FULL_TURN, lengthOfSides, mix, type Triple, GOLDEN_ANGLE } from '../../core/maths';
import type { Random } from '../../core/random';
import { BARK_IS_AT, shootInThePicture, SHOOTS } from './bay-cedar-picture';
import { boughFrom } from './boughs';
import type { PlantModel } from './plant-shape';
import { createTriangles, type Corner, type Triangles } from './plant-triangles';

// Bay cedar (Suriana maritima), the hedge's other shrub on open sand: a dense grey-green bush, waist
// to head high, of upright twigs set close with narrow downy leaves no longer than a finger's end,
// where every other shrub here carries leaves as long as a hand. From a few steps off it is a soft
// feathery heap with no leaf to be made out in it. It is built of leafy shoots (bay-cedar-picture.ts)
// that stand up out of the bush all over it, on a few dark stems.

const BUSH = {
  /** The heaps it is made of: each one's middle, its reach, and its share of the shoots (m). */
  heaps: [
    { middle: [0, 0.42, 0], reach: [0.82, 0.66, 0.78], share: 0.5 },
    { middle: [0.55, 0.3, 0.34], reach: [0.55, 0.42, 0.52], share: 0.22 },
    { middle: [-0.46, 0.34, -0.42], reach: [0.56, 0.5, 0.54], share: 0.2 },
    { middle: [-0.3, 0.2, 0.62], reach: [0.38, 0.3, 0.36], share: 0.08 },
  ] as readonly { middle: Triple; reach: Triple; share: number }[],
  shoots: 164,
  /** Further off one shoot in so many is drawn, so much larger, as one card and not two crossed. */
  // (one in four, each 1.7 times as large, was a clump of cactus that turned into this soft heap
  // fifteen metres from the eye)
  oneFromAfarIn: 2,
  largerFromAfar: 1.3,
  /** A shoot's length (m), and how wide its picture is beside that. */
  shootIsLong: [0.32, 0.54],
  shootIsWide: 0.5,
  /** A shoot springs from this share of the way out to the heap's face. */
  springsFrom: [0.3, 0.86],
  /** How far it is turned from the way the heap faces there towards straight up, 0 to 1. */
  growsUp: 0.55,
  /** The lowest go down so far below their heap's middle, as a share of its reach. */
  lowest: -0.42,
  /** How light it is at a shoot's foot, inside the bush, and at its tip. */
  shade: [0.42, 1.04],
  /** Some shoots stand well out of the rest: its outline is ragged. */
  standsOutBy: 0.35,
  stems: 7,
  stemRadius: [0.026, 0.01],
} as const;

const normalised = ([x, y, z]: Triple): Triple => {
  const length = lengthOfSides(x, y, z) || 1;
  return [x / length, y / length, z / length];
};

function addShoot(triangles: Triangles, random: Random, which: number, isNear: boolean): void {
  // (all its numbers are drawn whether or not it is, so that both shapes are the one bush)
  let place = random();
  const heap = BUSH.heaps.find(({ share }) => (place -= share) < 0) ?? BUSH.heaps[0];
  const round = which * GOLDEN_ANGLE + random() * 0.8;
  const up = mix(BUSH.lowest, 1, random() ** 0.85);
  const out = Math.sqrt(Math.max(0, 1 - up * up));
  const way: Triple = [Math.cos(round) * out, up, Math.sin(round) * out];
  const springs = mix(BUSH.springsFrom[0], BUSH.springsFrom[1], random());
  const standsOut = 1 + BUSH.standsOutBy * random() ** 3;
  const long = mix(BUSH.shootIsLong[0], BUSH.shootIsLong[1], random()) * standsOut;
  const picture = shootInThePicture(Math.floor(random() * SHOOTS));
  const isMirrored = random() < 0.5;
  const turn = (random() - 0.5) * 0.9;
  const light = 0.86 + 0.26 * random();
  const waysOff: Triple = [(random() - 0.5) * 0.4, 0, (random() - 0.5) * 0.4];
  if (!isNear && which % BUSH.oneFromAfarIn !== 0) return;

  const size = long * (isNear ? 1 : BUSH.largerFromAfar);
  const foot: Triple = [
    heap.middle[0] + way[0] * heap.reach[0] * springs,
    Math.max(0.02, heap.middle[1] + way[1] * heap.reach[1] * springs),
    heap.middle[2] + way[2] * heap.reach[2] * springs,
  ];
  const grows = normalised([
    way[0] * (1 - BUSH.growsUp) + waysOff[0],
    Math.max(0.1, way[1]) * (1 - BUSH.growsUp) + BUSH.growsUp,
    way[2] * (1 - BUSH.growsUp) + waysOff[2],
  ]);
  // (its first card faces out of the bush, and a second stands across it)
  const aside = normalised([
    -Math.sin(round + turn),
    0.12 * (random() - 0.5),
    Math.cos(round + turn),
  ]);
  const across = normalised([
    grows[1] * aside[2] - grows[2] * aside[1],
    grows[2] * aside[0] - grows[0] * aside[2],
    grows[0] * aside[1] - grows[1] * aside[0],
  ]);
  const half = (size * BUSH.shootIsWide) / 2;
  triangles.hangOn(foot);
  const deep = Math.min(1, foot[1] / 0.5);
  for (const card of isNear ? [aside, across] : [aside]) {
    const corner = (side: number, along: number): Corner => {
      const x = foot[0] + grows[0] * size * along + card[0] * half * side;
      const y = foot[1] + grows[1] * size * along + card[1] * half * side;
      const z = foot[2] + grows[2] * size * along + card[2] * half * side;
      // (lit as the bush's round face is, and its shoot's own two sides a little)
      const faces = normalised([
        way[0] * 0.8 + card[0] * side * 0.35,
        0.35 + 0.65 * Math.max(0, way[1]) + 0.25 * along,
        way[2] * 0.8 + card[2] * side * 0.35,
      ]);
      const reads = (isMirrored ? -side : side) * 0.5 + 0.5;
      return [
        x,
        Math.max(0.0, y),
        z,
        mix(picture.from, picture.to, reads),
        along,
        faces[0],
        faces[1],
        faces[2],
        light * mix(mix(BUSH.shade[0], 0.62, deep), BUSH.shade[1], Math.min(1, along * 1.35)),
      ];
    };
    triangles.add(corner(-1, 0), corner(1, 0), corner(1, 1));
    triangles.add(corner(-1, 0), corner(1, 1), corner(-1, 1));
  }
}

/** One of its stems, three-sided, from the sand up into the leaves. */
function addStem(triangles: Triangles, random: Random, which: number): void {
  const round = (which / BUSH.stems) * FULL_TURN + random() * 0.7;
  const out = 0.35 + 0.4 * random();
  const points: Triple[] = [
    [Math.cos(round) * 0.07, -0.1, Math.sin(round) * 0.07],
    [Math.cos(round) * out * 0.45, 0.22 + 0.1 * random(), Math.sin(round) * out * 0.45],
    [Math.cos(round + 0.2) * out, 0.55 + 0.2 * random(), Math.sin(round + 0.2) * out],
  ];
  const SIDES = 4;
  const rows = points.map(([x, y, z], at) => {
    const radius = mix(BUSH.stemRadius[0], BUSH.stemRadius[1], at / 2);
    return Array.from({ length: SIDES + 1 }, (_, side): Corner => {
      const turned = (side / SIDES) * FULL_TURN;
      const [faceX, faceZ] = [Math.cos(turned), Math.sin(turned)];
      return [
        x + faceX * radius,
        y,
        z + faceZ * radius,
        mix(BARK_IS_AT.from, BARK_IS_AT.to, side / SIDES),
        0.1 + at * 0.4,
        faceX,
        0.2,
        faceZ,
        mix(0.85, 0.5, at / 2),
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

function bush(random: Random, isNear: boolean): Triangles {
  const triangles = createTriangles();
  triangles.turnWith(boughFrom([0, 0, 0], [0, 1, 0]));
  for (let shoot = 0; shoot < BUSH.shoots; shoot++) addShoot(triangles, random, shoot, isNear);
  triangles.hangOn(null);
  if (isNear) for (let stem = 0; stem < BUSH.stems; stem++) addStem(triangles, random, stem);
  return triangles;
}

/** A bay cedar: its shape near the eye and from further off. */
export function bayCedar(createRandom: () => Random): PlantModel {
  return {
    full: bush(createRandom(), true).geometry(),
    simpler: bush(createRandom(), false).geometry(),
  };
}
