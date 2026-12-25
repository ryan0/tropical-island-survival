import { createCanvas } from '../../core/canvas';
import { FULL_TURN, mix, type Triple } from '../../core/maths';
import { createRandomStreams, type Random } from '../../core/random';
import { GROUND_IN_A_MODEL } from './ground-in-a-model';
import type { PlantModel } from './plant-shape';
import { createTriangles, type Corner, type Triangles } from './plant-triangles';

// Sea purslane (Sesuvium portulacastrum), which lies in mats on the sand just above the water: jointed
// runners as thick as a pencil, red to orange and yellow, that root as they go, and small fleshy
// leaves in pairs along them, the older ones red too; now and then a pink flower no larger than a
// fingernail. The mat is stretches of a real one from above, laid one over the next a finger or two
// high, with its sprigs standing out of them and its runners going out over the bare sand; all of
// it from photographs (pictures/sea-purslane.webp) but the runner's skin and the flower, which are
// painted into the picture's empty quarter (`withItsRunnerAndFlower`).

const SIDE = 512;
/** Where things are in the picture (dots). */
const STRETCHES = [
  { left: 0, top: 0, side: 256 },
  { left: 256, top: 0, side: 256 },
] as const;
const SPRIGS = [
  { left: 0, top: 264, width: 128, height: 232 },
  { left: 132, top: 264, width: 128, height: 232 },
] as const;
const RUNNER = { left: 280, top: 272, width: 224, height: 40 } as const;
const FLOWER = { left: 280, top: 330, side: 64 } as const;

const MAT = {
  /**
   * Stretches of mat: so many, laid along a line that wanders, so far out from its middle along it
   * and to its sides at most, each so far across (m). (Laid round a middle, every mat was near
   * round, and three side by side were doilies.)
   */
  stretches: 14,
  stretchesFromAfar: 7,
  long: 0.54,
  broad: 0.18,
  wanders: 0.34,
  stretchIsAcross: [0.3, 0.46],
  /** How high the lowest and the highest of them lie, and how much higher the middle of each is than its edge. */
  lies: [0.012, 0.055],
  swells: 0.03,
  /** Each stretch is so dark at its edge, where it lies on the next or on the sand. */
  edgeIsDark: 0.72,
  /** The sprigs that stand out of it, and their height. */
  sprigs: 30,
  sprigsFromAfar: 10,
  sprigIsTall: [0.07, 0.13],
  leansAtMost: 0.7,
  /**
   * The runners that go out from it over the sand: from its two ends mostly, so far (m), with
   * leaves at their joints and a small stretch of mat where the first of them has rooted.
   */
  runners: 4,
  runnersFromAfar: 3,
  runnerIsLong: [0.34, 0.72],
  rootedStretch: 0.17,
  /** Half its width. (A little thicker than life: at its own size it was gone at two paces.) */
  runnerHalfWidth: 0.0068,
  runnerShade: 0.8,
  /** The share of a runner's joints that bear sprigs. */
  sprigAtAJoint: 0.85,
  flowers: 3,
  /** From afar each stretch and sprig is so much larger. */
  largerFromAfar: 1.28,
  /** The sprigs were photographed against the light, and the mat in it. */
  sprigsShade: [1.15, 1.75],
} as const;

const between = ([low, high]: readonly [number, number], random: Random) =>
  mix(low, high, random());

/** A place on the mat, so far along the line it is laid by (-1 to 1) and so far to its side (-1 to 1). */
type PlaceOnTheMat = (along: number, aside: number) => readonly [x: number, z: number];

function linesOfAMat(random: Random): PlaceOnTheMat {
  const [bend, turn] = [random() * FULL_TURN, 1.6 + 1.6 * random()];
  return (along, aside) => [
    along * MAT.long,
    (Math.sin(bend + along * turn) - Math.sin(bend)) * MAT.wanders +
      aside * MAT.broad * (1 - 0.6 * along * along),
  ];
}

function addStretch(
  triangles: Triangles,
  random: Random,
  [x, z]: readonly [x: number, z: number],
  across: number,
  isDrawn: boolean,
  isNear: boolean,
): void {
  const half = across / 2;
  const turned = random() * FULL_TURN;
  const picture = STRETCHES[random() < 0.5 ? 0 : 1];
  const lies = between(MAT.lies, random);
  const light = 0.9 + 0.2 * random();
  const lifts = [random(), random(), random(), random()];
  if (!isDrawn) return;
  const reach = half * (isNear ? 1 : MAT.largerFromAfar) * Math.SQRT2;
  const corner = (at: number): Corner => {
    const way = turned + (at / 4) * FULL_TURN;
    const [across, down] = [at === 1 || at === 2 ? 1 : 0, at >= 2 ? 1 : 0];
    return [
      x + Math.cos(way) * reach,
      GROUND_IN_A_MODEL + Math.max(0.006, lies * (0.35 + 0.8 * lifts[at])),
      z + Math.sin(way) * reach,
      (picture.left + 1 + across * (picture.side - 2)) / SIDE,
      1 - (picture.top + 1 + down * (picture.side - 2)) / SIDE,
      Math.cos(way) * 0.3,
      1,
      Math.sin(way) * 0.3,
      light * MAT.edgeIsDark,
    ];
  };
  const corners = [0, 1, 2, 3].map(corner);
  if (!isNear) {
    triangles.add(corners[0], corners[1], corners[2]);
    triangles.add(corners[0], corners[2], corners[3]);
    return;
  }
  const middle: Corner = [
    x,
    GROUND_IN_A_MODEL + lies + MAT.swells,
    z,
    (picture.left + picture.side / 2) / SIDE,
    1 - (picture.top + picture.side / 2) / SIDE,
    0,
    1,
    0,
    light * 1.1,
  ];
  for (let at = 0; at < 4; at++) triangles.add(corners[at], corners[(at + 1) % 4], middle);
}

/** A sprig from its foot, leaning out so far that way. */
function addSprig(
  triangles: Triangles,
  random: Random,
  foot: Triple,
  way: number,
  size: number,
): void {
  const picture = SPRIGS[random() < 0.5 ? 0 : 1];
  const tall = between(MAT.sprigIsTall, random) * size;
  const leans = random() * MAT.leansAtMost;
  const faces = random() * FULL_TURN;
  const isMirrored = random() < 0.5 ? -1 : 1;
  const half = (tall * picture.width) / picture.height / 2;
  const shade = between(MAT.sprigsShade, random);
  const corner = (side: number, up: number): Corner => [
    foot[0] + Math.cos(way) * Math.sin(leans) * tall * up + Math.cos(faces) * half * side,
    foot[1] + Math.cos(leans) * tall * up,
    foot[2] + Math.sin(way) * Math.sin(leans) * tall * up + Math.sin(faces) * half * side,
    (picture.left + 1 + ((side * isMirrored + 1) / 2) * (picture.width - 2)) / SIDE,
    1 - (picture.top + 1 + (1 - up) * (picture.height - 2)) / SIDE,
    Math.cos(way) * 0.45,
    0.9,
    Math.sin(way) * 0.45,
    shade * mix(0.7, 1, up),
  ];
  triangles.add(corner(-1, 0), corner(1, 0), corner(1, 1));
  triangles.add(corner(-1, 0), corner(1, 1), corner(-1, 1));
}

/** A runner from the mat's edge out over the sand that way, bending as it goes. */
function addRunner(
  triangles: Triangles,
  random: Random,
  [fromX, fromZ]: readonly [x: number, z: number],
  goes: number,
  roots: boolean,
  isDrawn: boolean,
  isNear: boolean,
): void {
  let [way, x, z] = [goes, fromX, fromZ];
  const long = between(MAT.runnerIsLong, random);
  const bends = (random() < 0.5 ? -1 : 1) * (0.7 + 1.2 * random());
  const PIECES = 5;
  const turns = Array.from({ length: PIECES }, random);
  const sprigs = Array.from({ length: PIECES }, random);
  let previous: Corner[] | null = null;
  for (let piece = 0; piece <= PIECES; piece++) {
    const along = piece / PIECES;
    const half = MAT.runnerHalfWidth * mix(1, 0.6, along) * (isNear ? 1 : 1.6);
    const row = [-1, 0, 1].map((side): Corner => [
      x - Math.sin(way) * half * side,
      GROUND_IN_A_MODEL + 0.006 + (side === 0 ? half * 1.3 : 0) + (piece % 2) * 0.008,
      z + Math.cos(way) * half * side,
      (RUNNER.left + 4 + along * (RUNNER.width - 8)) / SIDE,
      1 - (RUNNER.top + 4 + ((side + 1) / 2) * (RUNNER.height - 8)) / SIDE,
      -Math.sin(way) * side * 0.8,
      0.8,
      Math.cos(way) * side * 0.8,
      MAT.runnerShade,
    ]);
    if (previous !== null && isDrawn) {
      for (let side = 0; side < 2; side++) {
        triangles.add(previous[side], previous[side + 1], row[side + 1]);
        triangles.add(previous[side], row[side + 1], row[side]);
      }
    }
    previous = row;
    if (piece === PIECES) break;
    const sprig = sprigs[piece] / MAT.sprigAtAJoint;
    if (sprig < 1 && isDrawn) {
      for (const side of isNear ? [-1, 1] : [1]) {
        addSprig(
          triangles,
          random,
          [x, GROUND_IN_A_MODEL + 0.004, z],
          way + side * (0.5 + sprig),
          0.95,
        );
      }
    }
    if (piece === PIECES - 1 && roots) {
      addStretch(triangles, random, [x, z], MAT.rootedStretch, isDrawn, isNear);
    }
    way += (bends / PIECES) * (-0.7 + 3.4 * turns[piece]);
    x += (Math.cos(way) * long) / PIECES;
    z += (Math.sin(way) * long) / PIECES;
  }
  // (and its growing tip)
  if (isDrawn) addSprig(triangles, random, [x, GROUND_IN_A_MODEL + 0.004, z], way, 0.8);
}

function addFlower(
  triangles: Triangles,
  random: Random,
  [x, z]: readonly [x: number, z: number],
): void {
  const [half, high] = [0.011, GROUND_IN_A_MODEL + 0.065 + 0.03 * random()];
  const corner = (side: number, down: number): Corner => [
    x + half * side,
    high + half * 0.5 * down,
    z + half * down,
    (FLOWER.left + 1 + ((side + 1) / 2) * (FLOWER.side - 2)) / SIDE,
    1 - (FLOWER.top + 1 + ((down + 1) / 2) * (FLOWER.side - 2)) / SIDE,
    0,
    1,
    0,
  ];
  triangles.add(corner(-1, -1), corner(1, 1), corner(1, -1));
  triangles.add(corner(-1, -1), corner(-1, 1), corner(1, 1));
}

function matShape(createRandom: () => Random, isNear: boolean): Triangles {
  const triangles = createTriangles();
  const random = createRandom();
  const placeAt = linesOfAMat(random);
  // (first those that are drawn from afar too, end to end; then the rest among them)
  const { stretches, stretchesFromAfar } = MAT;
  for (let which = 0; which < stretches; which++) {
    const isDrawn = isNear || which < stretchesFromAfar;
    const along =
      which < stretchesFromAfar
        ? which / (stretchesFromAfar - 1)
        : (which - stretchesFromAfar + 0.5) / (stretches - stretchesFromAfar);
    const place = placeAt(along * 2 - 1 + (random() - 0.5) * 0.2, (random() - 0.5) * 2);
    addStretch(triangles, random, place, between(MAT.stretchIsAcross, random), isDrawn, isNear);
  }
  for (let which = 0; which < MAT.runners; which++) {
    // (one from each end, and the rest from its sides toward the ends)
    const end = which % 2 === 0 ? 1 : -1;
    const isFromTheEnd = which < 2;
    const along = end * (isFromTheEnd ? 0.95 : 0.2 + 0.6 * random());
    const aside = isFromTheEnd ? 0 : random() < 0.5 ? -0.9 : 0.9;
    const goes =
      (end > 0 ? 0 : Math.PI) +
      (isFromTheEnd ? (random() - 0.5) * 1.1 : end * Math.sign(aside) * (0.6 + 0.6 * random()));
    const isDrawn = isNear || which < MAT.runnersFromAfar;
    addRunner(triangles, random, placeAt(along, aside), goes, which === 0, isDrawn, isNear);
  }
  const sprigs = isNear ? MAT.sprigs : MAT.sprigsFromAfar;
  for (let which = 0; which < sprigs; which++) {
    const [x, z] = placeAt((2 * (which + random())) / sprigs - 1, (random() - 0.5) * 2.4);
    const size = isNear ? 1 : MAT.largerFromAfar;
    addSprig(triangles, random, [x, GROUND_IN_A_MODEL + 0.015, z], random() * FULL_TURN, size);
  }
  for (let which = 0; isNear && which < MAT.flowers; which++) {
    addFlower(triangles, random, placeAt(random() * 1.6 - 0.8, random() - 0.5));
  }
  return triangles;
}

/** A mat of sea purslane: its shape near the eye and from further off. */
export function seaPurslane(createRandom: () => Random): PlantModel {
  return {
    full: matShape(createRandom, true).geometry(),
    simpler: matShape(createRandom, false).geometry(),
  };
}

const streams = createRandomStreams(905172634);

/** The picture of its leaves, with a runner's skin and a flower painted in the picture's empty quarter. */
export function withItsRunnerAndFlower(leaves: HTMLCanvasElement): HTMLCanvasElement {
  const random = streams('runner and flower');
  const { canvas, context } = createCanvas(
    SIDE,
    SIDE,
    "a sea purslane's leaves, runner and flower",
  );
  context.drawImage(leaves, 0, 0, SIDE, SIDE);
  quietTheStems(context);
  const { left, top, width, height } = RUNNER;
  // (red at the joints, orange and here and there yellow between them, and a pale shine along it)
  const JOINTS = 7;
  for (let joint = 0; joint < JOINTS; joint++) {
    const from = left + (joint / JOINTS) * width;
    const long = width / JOINTS;
    const skin = context.createLinearGradient(from, 0, from + long, 0);
    const yellowed = random() * 34;
    skin.addColorStop(0, 'rgb(98,54,38)');
    skin.addColorStop(0.18, `rgb(134,${72 + yellowed * 0.8},50)`);
    skin.addColorStop(0.75, `rgb(138,${82 + yellowed * 0.8},56)`);
    skin.addColorStop(1, 'rgb(100,56,40)');
    context.fillStyle = skin;
    context.fillRect(from, top, long + 1, height);
    context.fillStyle = 'rgba(214,190,160,0.8)';
    context.fillRect(from, top, 2, height);
  }
  context.fillStyle = 'rgba(255,226,186,0.28)';
  context.fillRect(left, top + height * 0.4, width, height * 0.2);
  context.fillStyle = 'rgba(60,20,14,0.35)';
  context.fillRect(left, top, width, 6);
  context.fillRect(left, top + height - 6, width, 6);
  const middle = FLOWER.side / 2;
  for (let petal = 0; petal < 5; petal++) {
    context.save();
    context.translate(FLOWER.left + middle, FLOWER.top + middle);
    context.rotate((petal / 5) * FULL_TURN);
    context.fillStyle = 'rgb(206,122,176)';
    context.beginPath();
    context.moveTo(0, -4);
    context.quadraticCurveTo(middle * 0.62, -middle * 0.36, middle * 0.94, 0);
    context.quadraticCurveTo(middle * 0.62, middle * 0.36, 0, 4);
    context.fill();
    context.restore();
  }
  context.fillStyle = 'rgb(232,196,206)';
  context.beginPath();
  context.arc(FLOWER.left + middle, FLOWER.top + middle, middle * 0.24, 0, FULL_TURN);
  context.fill();
  return canvas;
}

/** The photographed stems are lit by a noon sun: their orange, laid in shade, glowed. A third of it goes. */
function quietTheStems(context: CanvasRenderingContext2D): void {
  const LESS = 0.28;
  const dots = context.getImageData(0, 0, SIDE, SIDE / 2);
  const { data } = dots;
  for (let at = 0; at < data.length; at += 4) {
    const orange = Math.min(1, Math.max(0, (data[at] / Math.max(1, data[at + 1]) - 1.05) * 4));
    if (orange === 0) continue;
    const light = (data[at] * 0.3 + data[at + 1] * 0.6 + data[at + 2] * 0.1) * 0.94;
    for (let part = 0; part < 3; part++) {
      data[at + part] = mix(data[at + part], light, LESS * orange);
    }
  }
  context.putImageData(dots, 0, 0);
}
