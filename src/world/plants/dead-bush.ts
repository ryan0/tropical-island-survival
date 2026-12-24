import type { BufferGeometry } from 'three';
import { FULL_TURN, lengthOfSides, mix, type Triple } from '../../core/maths';
import type { Random } from '../../core/random';
import { IN_THE_PICTURE } from './dead-wood-picture';
import type { PlantModel } from './plant-shape';
import { createTriangles, type Corner, type Triangles } from './plant-triangles';

// A dead bush: the bare, bleached frame of a shrub the salt or a dry year has killed, still
// standing at the hedge's front and in the scrub. A few stems lean out of the sand and fork, and
// each fork ends in a spray of twigs, which is a picture's (dead-wood-picture.ts): what a dead
// bush is from ten paces is the grey haze of them. (Built to its last twig of three-sided wood,
// it was fourteen hundred triangles and still "a row of antlers".)

/** The ground's level in the model: every plant is planted with its origin so far under it (plants.ts). */
const GROUND = 0.08;

const BUSH = {
  stems: 5,
  /** A stem's length (m) and its radius at the ground; each fork's branches are so much shorter and thinner. */
  stemLength: [0.42, 0.72],
  stemRadius: [0.017, 0.03],
  shorter: 0.72,
  thinner: 0.66,
  /** How far a stem leans out from upright, and how far a branch turns from the wood it leaves (radians). */
  stemLeans: [0.15, 0.8],
  forkTurns: [0.3, 0.85],
  /** It forks so many times in wood of its own; from afar, once fewer. Its sprays begin where that ends. */
  forks: 2,
  forksFromAfar: 1,
  branchesAtAFork: [2, 3],
  /** Of two stems in five, one broke off short and bears nothing. */
  brokenShort: 0.22,
  /** A spray's height (m), at the end of a last branch, and one that stands for a whole fork from afar. */
  spray: [0.34, 0.5],
  sprayFromAfar: [0.62, 0.8],
  /** The grain's picture is laid so many times a metre along the wood. */
  grainAlongAMetre: 1.3,
  /** Wood bleached above and in its own shade underneath, and darker towards the sand it stands in. */
  above: 1.55,
  underneath: 0.85,
  atTheSand: 0.72,
  /** How the twigs are lit against the wood. */
  twigs: 1.2,
} as const;

type Range = readonly [number, number];
const within = (random: Random, [low, high]: Range): number => low + (high - low) * random();

function unit(x: number, y: number, z: number): Triple {
  const length = lengthOfSides(x, y, z) || 1;
  return [x / length, y / length, z / length];
}

/** Two ways square to a way and to each other, the first of them level. */
function squareTo(way: Triple): [level: Triple, up: Triple] {
  const level = way[1] > 0.999 ? ([1, 0, 0] as Triple) : unit(way[2], 0, -way[0]);
  return [
    level,
    [
      way[1] * level[2] - way[2] * level[1],
      way[2] * level[0] - way[0] * level[2],
      way[0] * level[1] - way[1] * level[0],
    ],
  ];
}

/** Round wood through a run of points, thinning from one radius to another. */
function addWood(
  triangles: Triangles,
  points: readonly Triple[],
  [from, to]: Range,
  sides: number,
  alongAtStart: number,
): void {
  const { grainAlongAMetre, above, underneath, atTheSand } = BUSH;
  const [acrossFrom, acrossTo] = IN_THE_PICTURE.grainAcross;
  const last = points.length - 1;
  let along = alongAtStart;
  let previous: Corner[] | null = null;
  points.forEach((point, index) => {
    const before = points[Math.max(0, index - 1)];
    const after = points[Math.min(last, index + 1)];
    const way = unit(after[0] - before[0], after[1] - before[1], after[2] - before[2]);
    const [level, up] = squareTo(way);
    along +=
      index === 0
        ? 0
        : lengthOfSides(point[0] - before[0], point[1] - before[1], point[2] - before[2]);
    const radius = mix(from, to, index / last);
    const nearTheSand = Math.min(1, Math.max(0, (point[1] - GROUND) / 0.22));
    const ring = Array.from({ length: sides + 1 }, (_, side): Corner => {
      const turn = (side / sides) * FULL_TURN;
      const [c, s] = [Math.cos(turn), Math.sin(turn)];
      const out: Triple = [
        level[0] * c + up[0] * s,
        level[1] * c + up[1] * s,
        level[2] * c + up[2] * s,
      ];
      // (there and back across the picture's grain as it goes round, so that it meets itself)
      const across = 1 - Math.abs((((2 * side) / sides) % 2) - 1);
      return [
        point[0] + out[0] * radius,
        point[1] + out[1] * radius,
        point[2] + out[2] * radius,
        along * grainAlongAMetre,
        mix(acrossFrom, acrossTo, across * 0.55),
        ...out,
        mix(underneath, above, out[1] * 0.5 + 0.5) * mix(atTheSand, 1, nearTheSand),
      ];
    });
    if (previous !== null) {
      for (let side = 0; side < sides; side++) {
        triangles.add(previous[side], previous[side + 1], ring[side + 1]);
        triangles.add(previous[side], ring[side + 1], ring[side]);
      }
    }
    previous = ring;
  });
}

/** A spray of twigs: a card from its foot out along `way`, turned about it by `turned`. */
function addSpray(
  triangles: Triangles,
  random: Random,
  foot: Triple,
  way: Triple,
  size: number,
  turned: number,
): void {
  const [level, up] = squareTo(way);
  const [c, s] = [Math.cos(turned), Math.sin(turned)];
  const aside: Triple = [
    level[0] * c + up[0] * s,
    level[1] * c + up[1] * s,
    level[2] * c + up[2] * s,
  ];
  const { sprays } = IN_THE_PICTURE;
  const cell = sprays[Math.floor(random() * sprays.length)];
  // (either way round, so that two cells are four sprays)
  const [left, right] = random() < 0.5 ? [cell.left, cell.right] : [cell.right, cell.left];
  const light = BUSH.twigs * (0.86 + 0.28 * random());
  const corner = (side: number, height: number): Corner => {
    const at: Triple = [0, 1, 2].map(
      (axis) => foot[axis] + aside[axis] * side * size * 0.5 + way[axis] * height * size,
    ) as [number, number, number];
    // (lit as what it stands for, a cloud of twigs, which has light from above and from all round)
    const faces = unit(at[0] * 0.5, 0.9, at[2] * 0.5);
    return [
      at[0],
      Math.max(GROUND * 0.6, at[1]),
      at[2],
      side < 0 ? left : right,
      mix(cell.foot, cell.top, height),
      ...faces,
      light * (0.84 + 0.2 * height),
    ];
  };
  const [a, b, d, e] = [corner(-1, 0), corner(1, 0), corner(1, 1), corner(-1, 1)];
  triangles.add(a, b, d);
  triangles.add(a, d, e);
}

function bushOf(random: Random, isNear: boolean): BufferGeometry {
  const triangles = createTriangles();
  const lastFork = isNear ? BUSH.forks : BUSH.forksFromAfar;

  // (the same draws whether or not a branch is drawn, so that both shapes are the one bush)
  function grow(from: Triple, way: Triple, length: number, radius: number, fork: number): void {
    const isBroken = random() < BUSH.brokenShort && fork === 1;
    const long = isBroken ? length * 0.5 : length;
    const bends = (fork === 0 ? 0.1 : 0.2) * long;
    const knee: Triple = [
      from[0] + way[0] * long * 0.5 + (random() - 0.5) * bends,
      from[1] + way[1] * long * 0.5 + (random() - 0.4) * bends * 0.7,
      from[2] + way[2] * long * 0.5 + (random() - 0.5) * bends,
    ];
    const to: Triple = [
      from[0] + way[0] * long,
      Math.max(GROUND + 0.05, from[1] + way[1] * long),
      from[2] + way[2] * long,
    ];
    const turned = random() * FULL_TURN;
    const isDrawn = fork <= lastFork;
    if (isDrawn) {
      addWood(
        triangles,
        isNear || fork === 0 ? [from, knee, to] : [from, to],
        [radius, radius * (isBroken ? 0.8 : BUSH.thinner)],
        isNear && fork === 0 ? 6 : isNear && fork === 1 ? 4 : 3,
        fork * 0.37,
      );
    }
    const sprayRandom = [random(), random(), random(), random()];
    const drawnFrom = (): Random => {
      let next = 0;
      return () => sprayRandom[next++ % sprayRandom.length];
    };
    if (fork === lastFork && !isBroken) {
      const ofItsOwn = drawnFrom();
      const size = within(ofItsOwn, isNear ? BUSH.spray : BUSH.sprayFromAfar);
      // (two crossed: from any side one of them is seen flat on)
      addSpray(triangles, ofItsOwn, to, way, size, turned);
      addSpray(triangles, ofItsOwn, isNear ? knee : to, way, size, turned + FULL_TURN / 4);
    }
    if (fork === BUSH.forks) return;
    const [fewest, most] = BUSH.branchesAtAFork;
    const branches = isBroken ? 0 : fewest + Math.floor(random() * (most - fewest + 1));
    const [level, up] = squareTo(way);
    for (let branch = 0; branch < branches; branch++) {
      const turn = ((branch + 0.6 * random()) / branches) * FULL_TURN + turned;
      const by = within(random, BUSH.forkTurns);
      const [c, s] = [Math.cos(turn) * Math.sin(by), Math.sin(turn) * Math.sin(by)];
      const out = [0, 1, 2].map(
        (axis) => way[axis] * Math.cos(by) + level[axis] * c + up[axis] * s,
      );
      grow(
        to,
        unit(out[0], out[1] + 0.16, out[2]),
        length * BUSH.shorter * (0.75 + 0.5 * random()),
        radius * BUSH.thinner,
        fork + 1,
      );
    }
  }

  for (let stem = 0; stem < BUSH.stems; stem++) {
    const round = ((stem + 0.7 * random()) / BUSH.stems) * FULL_TURN;
    const leans = within(random, BUSH.stemLeans);
    grow(
      [Math.cos(round) * 0.07, GROUND - 0.05, Math.sin(round) * 0.07],
      [Math.sin(leans) * Math.cos(round), Math.cos(leans), Math.sin(leans) * Math.sin(round)],
      within(random, BUSH.stemLength),
      within(random, BUSH.stemRadius),
      0,
    );
  }
  return triangles.geometry();
}

/** A dead bush: near the eye, and from further off. Both from one run of random numbers each, begun alike. */
export function deadBush(createRandom: () => Random): PlantModel {
  return {
    full: bushOf(createRandom(), true),
    simpler: bushOf(createRandom(), false),
    // (the room it asks for is what it was when it was built to its last twig, so that nothing planted after it moved)
    extent: { level: 1.44, highestFromAfar: 1.07 },
  };
}
