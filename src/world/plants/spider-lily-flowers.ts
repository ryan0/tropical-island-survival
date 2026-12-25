import { FULL_TURN, GOLDEN_ANGLE, mix, type Triple } from '../../core/maths';
import type { Random } from '../../core/random';
import { cross } from '../../core/triples';
import type { Corner, Triangles } from './plant-triangles';
import { IN_THE_PICTURE } from './spider-lily-picture';
import { addStrapStem } from './strap-leaves';

// The head of white flowers on a spider lily's stalk (spider-lily.ts).

/**
 * The head: so many flowers, each at the end of a tube so long (m) that leaves the stalk's top
 * its own way, from nearly upright to a little below level; the last few still shut. Each has
 * six long white petals that curl back, and as many purple threads with an orange tip. (It was
 * a photograph of a head on three crossed cards, with the dark between its petals in it: "a wire
 * cage", "grey strands over black".)
 */
const FLOWERS = {
  count: 15,
  shut: 5,
  tube: { length: 0.1, radius: 0.0035, tint: [1.5, 1.35, 2.2] as Triple },
  bud: { length: 0.09, radius: 0.008 },
  petals: 6,
  petal: { length: 0.108, halfWide: 0.0088 },
  /**
   * A petal near the eye, by where it has got to along it: so far along the flower's axis, away
   * from it and down by its own weight, in petals' lengths, and so wide beside its widest. It is a
   * channel along its middle. (Of three flat lengths with a blunt end it was a strip of paper.)
   */
  petalRuns: [
    { onAxis: 0, away: 0, sinks: 0, wide: 0.42 },
    { onAxis: 0.2, away: 0.16, sinks: 0, wide: 0.72 },
    { onAxis: 0.31, away: 0.43, sinks: 0.01, wide: 0.96 },
    { onAxis: 0.29, away: 0.72, sinks: 0.06, wide: 0.92 },
    { onAxis: 0.17, away: 0.93, sinks: 0.14, wide: 0.5 },
    { onAxis: 0.07, away: 1.02, sinks: 0.2, wide: 0.03 },
  ],
  petalChannel: 0.3,
  /** The threads: as long beside a petal, half as thick as this (m), spread so far from the axis, and their tips'. */
  thread: { length: 0.78, halfThick: 0.0011, spreads: 0.62, tint: [0.5, 0.13, 0.3] as Triple },
  threadTip: { length: 0.013, halfThick: 0.0021, tint: [0.72, 0.34, 0.1] as Triple },
  /** From further off a flower has every other petal, each one triangle and so many times as wide. */
  widerFromAfar: 2.4,
  // (a white the sun does not push past what a screen shows: brighter, the head was "a
  // glowing fuzzy tuft")
  white: [0.96, 0.98, 0.93] as Triple,
  throat: [0.8, 0.95, 0.6] as Triple,
} as const;

/** A point so far from another along ways that need not be of unit length. */
const goneFrom = (from: Triple, ...steps: readonly (readonly [way: Triple, far: number])[]) =>
  steps.reduce<Triple>(
    ([x, y, z], [way, far]) => [x + way[0] * far, y + way[1] * far, z + way[2] * far],
    from,
  );

const STRAIGHT_UP: Triple = [0, 1, 0];
const NOWHERE: Triple = [0, 0, 0];

/** A corner of a flower, all of which is one spot of the picture, tinted. */
function flowerCorner(at: Triple, faces: Triple, tint: Triple): Corner {
  const { x, y } = IN_THE_PICTURE.petal;
  return [...at, x, y, ...faces, tint];
}

/** One petal: out of the flower's throat at `from`, away from its axis to `aside`, and curling back. */
function addPetal(triangles: Triangles, from: Triple, axis: Triple, aside: Triple): void {
  const { petal, petalRuns, petalChannel, white, throat } = FLOWERS;
  // (square to both: the way the petal is wide)
  const wide = cross(axis, aside);
  let previous: Corner[] | null = null;
  petalRuns.forEach(({ onAxis, away, sinks, wide: share }, at) => {
    const middle = goneFrom(
      from,
      [axis, onAxis * petal.length],
      [aside, away * petal.length],
      [STRAIGHT_UP, -sinks * petal.length],
    );
    // Its upper side looks up the flower's axis, and outwards as it curls back.
    const curled = at / (petalRuns.length - 1);
    const faces = goneFrom(NOWHERE, [axis, 0.75], [aside, 0.9 * curled - 0.45], [STRAIGHT_UP, 0.3]);
    const half = petal.halfWide * share;
    const row = [-1, 0, 1].map((side) =>
      flowerCorner(
        goneFrom(middle, [wide, side * half], [faces, Math.abs(side) * petalChannel * half]),
        goneFrom(faces, [wide, -0.55 * side]),
        at === 0 ? throat : white,
      ),
    );
    if (previous !== null) {
      for (const side of [0, 1]) {
        triangles.add(previous[side], previous[side + 1], row[side + 1]);
        triangles.add(previous[side], row[side + 1], row[side]);
      }
    }
    previous = row;
  });
}

/** One petal from further off: a triangle, and wider, for every other petal is left out. */
function addPetalFromAfar(triangles: Triangles, from: Triple, axis: Triple, aside: Triple): void {
  const { petal, white, widerFromAfar } = FLOWERS;
  const wide = cross(axis, aside);
  const half = petal.halfWide * widerFromAfar;
  const faces = goneFrom(NOWHERE, [axis, 0.6], [aside, 0.2], [STRAIGHT_UP, 0.5]);
  const tip = goneFrom(
    from,
    [axis, 0.2 * petal.length],
    [aside, 0.85 * petal.length],
    [STRAIGHT_UP, -0.15 * petal.length],
  );
  triangles.add(
    flowerCorner(goneFrom(from, [wide, half]), faces, white),
    flowerCorner(goneFrom(from, [wide, -half]), faces, white),
    flowerCorner(tip, faces, white),
  );
}

/** One of the threads that stand out of a flower between its petals, with its tip laid across its end. */
function addThread(triangles: Triangles, from: Triple, axis: Triple, aside: Triple): void {
  const { petal, thread, threadTip } = FLOWERS;
  const long = thread.length * petal.length;
  const wide = cross(axis, aside);
  const faces = goneFrom(NOWHERE, [axis, 0.5], [STRAIGHT_UP, 0.6]);
  const middle = goneFrom(from, [axis, 0.62 * long], [aside, 0.4 * thread.spreads * long]);
  const end = goneFrom(from, [axis, 0.95 * long], [aside, thread.spreads * long]);
  const at = (place: Triple, side: number, tint: Triple) =>
    flowerCorner(goneFrom(place, [wide, side]), faces, tint);
  const { halfThick, tint } = thread;
  triangles.add(
    at(from, halfThick, tint),
    at(from, -halfThick, tint),
    at(middle, -halfThick, tint),
  );
  triangles.add(
    at(from, halfThick, tint),
    at(middle, -halfThick, tint),
    at(middle, halfThick, tint),
  );
  triangles.add(at(middle, halfThick, tint), at(middle, -halfThick, tint), at(end, 0, tint));
  const [oneEnd, otherEnd] = [-0.5, 0.5].map((share) =>
    goneFrom(end, [wide, share * threadTip.length]),
  );
  const [below, above] = [-1, 1].map((side) => goneFrom(end, [axis, side * threadTip.halfThick]));
  const corner = (place: Triple) => flowerCorner(place, faces, threadTip.tint);
  triangles.add(corner(oneEnd), corner(below), corner(otherEnd));
  triangles.add(corner(oneEnd), corner(otherEnd), corner(above));
}

/** The head of flowers at the stalk's top. */
export function addFlowerHead(
  triangles: Triangles,
  random: Random,
  head: Triple,
  isNear: boolean,
): void {
  const { count, shut, tube, bud, petals } = FLOWERS;
  const on = (from: Triple, axis: Triple, length: number): Triple => [
    from[0] + axis[0] * length,
    from[1] + axis[1] * length,
    from[2] + axis[2] * length,
  ];
  for (let flower = 0; flower < count; flower++) {
    const way = flower * GOLDEN_ANGLE + (random() - 0.5) * 0.5;
    const rises = mix(1.35, -0.25, (flower + 0.5) / count) + (random() - 0.5) * 0.3;
    const level = Math.cos(rises);
    const axis: Triple = [Math.cos(way) * level, Math.sin(rises), Math.sin(way) * level];
    const isShut = flower < shut;
    const throat = on(head, axis, tube.length * (0.85 + 0.3 * random()));
    if (!isNear) {
      // (its tube, and a shut flower's bud on it, one flat-sided length)
      const [end, thick] = isShut
        ? [on(throat, axis, bud.length), bud.radius]
        : [throat, tube.radius];
      addStrapStem(triangles, head, end, [tube.radius, thick], 2, tube.tint);
    } else {
      addStrapStem(triangles, head, throat, [tube.radius, tube.radius], 3, tube.tint);
    }
    const turned = random() * FULL_TURN;
    if (isShut) {
      if (!isNear) continue;
      const middle = on(throat, axis, bud.length * 0.4);
      addStrapStem(triangles, throat, middle, [tube.radius, bud.radius], 3, tube.tint);
      addStrapStem(triangles, middle, on(throat, axis, bud.length), [bud.radius, 0], 3, tube.tint);
      continue;
    }
    // (two ways square to the flower's axis and to each other, to lay its petals round)
    const across: Triple = [-Math.sin(way), 0, Math.cos(way)];
    const up: Triple = [-Math.cos(way) * Math.sin(rises), level, -Math.sin(way) * Math.sin(rises)];
    for (let petal = 0; petal < petals; petal += isNear ? 1 : 2) {
      const round = turned + (petal / petals) * FULL_TURN + (random() - 0.5) * 0.25;
      const aside = goneFrom(NOWHERE, [across, Math.cos(round)], [up, Math.sin(round)]);
      if (isNear) addPetal(triangles, throat, axis, aside);
      else addPetalFromAfar(triangles, throat, axis, aside);
    }
    if (!isNear) continue;
    for (let thread = 0; thread < petals; thread++) {
      const round = turned + ((thread + 0.5) / petals) * FULL_TURN + (random() - 0.5) * 0.4;
      const aside = goneFrom(NOWHERE, [across, Math.cos(round)], [up, Math.sin(round)]);
      addThread(triangles, throat, axis, aside);
    }
  }
}
