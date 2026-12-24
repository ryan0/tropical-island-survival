import type { BufferGeometry } from 'three';
import { FULL_TURN, mix, smoothstep, type Triple } from '../../core/maths';
import type { Random } from '../../core/random';
import { palmsConfig } from './palms-config';
import { createTriangles, type Corner, type Triangles } from './plant-triangles';
import type { PlantModel } from './plant-shape';

// What is left of palms that broke or fell: stumps, and lengths of trunk on the ground. A palm
// has no heartwood. It rots from the middle and leaves a shell of hard outer fibre, so that a
// stump is hollow, and its rim is splinters as long as a finger or an arm. Everything here wears
// the palms' bark, darkened, greyed and stained by its corners' colours.

/** The ground's level in each model: every plant is planted with its origin so far under it (plants.ts). */
const GROUND = 0.08;

const BARK = {
  alongAMetre: 1 / palmsConfig.bark.metresAlong / palmsConfig.bark.timesAlong,
  /** Its picture is a hand's breadth of a trunk's girth (m), and the material lays it so many times already. */
  girth: 0.165,
  round: 1 / palmsConfig.bark.timesRound,
  /** Where wood is broken its fibres are the bark's picture drawn out along the trunk: so much of it for a metre. */
  fibresAlongAMetre: 0.06 / palmsConfig.bark.timesAlong,
};

// What the bark's picture is multiplied by. (Wood long in the weather is a grey tan: orange, a
// fallen trunk's end was "sawn, from a lumber yard".)
const COLOURS = {
  bark: [0.94, 0.95, 0.97] as Triple,
  /** The rim, bleached by the sun, and the fibres inside it. */
  rim: [1.04, 1.02, 0.98] as Triple,
  fibres: [0.5, 0.45, 0.4] as Triple,
  /** The rotted middle, a hand or more down. */
  rot: [0.27, 0.23, 0.19] as Triple,
  /** Bark that stays damp is stained dark, and a little green. */
  damp: [0.6, 0.57, 0.5] as Triple,
  /** The roots a trunk was torn out by, with the soil in them. */
  roots: [0.42, 0.36, 0.31] as Triple,
};

/** A trunk's wood along its length: where its middle is, how thick it is, and its lobes there. */
interface Place {
  at: Triple;
  radius: number;
  lobes?: number;
}

/** The two ways across a trunk, square to its run, and its run. */
interface Lie {
  across: Triple;
  over: Triple;
  along: Triple;
}
const STANDING: Lie = { across: [1, 0, 0], over: [0, 0, 1], along: [0, 1, 0] };
const LYING: Lie = { across: [0, 0, 1], over: [0, 1, 0], along: [1, 0, 0] };

interface Break {
  /** How far its rim runs up and down round it as a whole, a slanting break (m), and the way it slants. */
  slant: number;
  slantsTowards: number;
  /** How long its splinters are: most, and the few longest (m). */
  splinters: readonly [most: number, longest: number];
  /** How deep the hollow is (m), and how wide its floor, as a share of the trunk's thickness. */
  hollow: number;
  floor: number;
  /** Loose slivers of fibre that stand up out of the rim: so many, so long at most (m). */
  slivers: number;
  sliversLong: number;
}

interface Trunk {
  places: readonly Place[];
  lie: Lie;
  sides: number;
  /** A break's rim has so many corners for each side: a splinter is thinner than a side is wide. */
  rimIsFiner: number;
  /** How much of its thickness a trunk is out of round. */
  outOfRound: number;
  /** The colour of the bark at a place: by the turn round the trunk, and the height over the ground (m). */
  barkAt: (turn: number, height: number, along: number) => Triple;
  ends: { first: 'torn roots' | 'in the ground'; last: Break };
}

const scaled = (colour: Triple, by: number): Triple => [
  colour[0] * by,
  colour[1] * by,
  colour[2] * by,
];
const mixed = (from: Triple, to: Triple, share: number): Triple => [
  mix(from[0], to[0], share),
  mix(from[1], to[1], share),
  mix(from[2], to[2], share),
];

/** A rim breaks into so many splinters, however many corners it is drawn with: from afar it is the same rim. */
const SPLINTERS_ROUND = 40;

/** How far a broken rim stands above its ring at each of its corners (m). (The first comes again at the end.) */
function rimOf(
  random: Random,
  corners: number,
  { slant, slantsTowards, splinters }: Break,
): number[] {
  const [most, longest] = splinters;
  // (its fibres part one by one: most a little out of line, and here and there a long one)
  const all = Array.from(
    { length: SPLINTERS_ROUND },
    () => most * random() + (longest - most) * random() ** 6,
  );
  const each = SPLINTERS_ROUND / corners;
  const rim = Array.from({ length: corners }, (_, corner) => {
    const turn = (corner / corners) * FULL_TURN;
    const here = all.slice(Math.floor(corner * each), Math.floor((corner + 1) * each));
    // (fewer corners than splinters: by turns the longest and the shortest of those about it, or
    // the rim that was ragged near the eye was smooth from ten paces)
    const splinter = corner % 2 === 0 ? Math.max(...here) : Math.min(...here);
    return slant * Math.cos(turn - slantsTowards) + splinter;
  });
  rim.push(rim[0]);
  return rim;
}

/** A trunk of rings of corners, its bark, and what its two ends are. */
function addTrunk(triangles: Triangles, random: Random, trunk: Trunk): void {
  const { places, lie, sides, rimIsFiner, outOfRound, barkAt, ends } = trunk;
  const atRim = sides * rimIsFiner;
  const { across, over, along } = lie;
  const lastPlace = places.length - 1;
  const lastRim = rimOf(random, atRim, ends.last);
  const lumps = [random() * FULL_TURN, random() * FULL_TURN];
  const timesRound = Math.round((FULL_TURN * places[lastPlace].radius) / BARK.girth);

  const point: PointOf = (place, turn, share, further) => {
    const lobes = 1 + (place.lobes ?? 0) * Math.sin(turn * 5 + lumps[0]);
    const lump =
      1 + outOfRound * (Math.sin(turn * 2 + lumps[1]) + 0.5 * Math.sin(turn * 3 + lumps[0]));
    const out = place.radius * share * lobes * lump;
    const [c, s] = [Math.cos(turn) * out, Math.sin(turn) * out];
    return [0, 1, 2].map(
      (axis) => place.at[axis] + across[axis] * c + over[axis] * s + along[axis] * further,
    ) as [number, number, number];
  };
  const runsTo = (at: Triple) => at[0] * along[0] + at[1] * along[1] + at[2] * along[2];

  const rings = places.map((place, index) => {
    const corners = index === lastPlace ? atRim : sides;
    return Array.from({ length: corners + 1 }, (_, side): Corner => {
      const turn = (side / corners) * FULL_TURN;
      const further = index === lastPlace ? lastRim[side] : 0;
      const at = point(place, turn, 1, further);
      const [c, s] = [Math.cos(turn), Math.sin(turn)];
      return [
        ...at,
        // (the palm's bark, whose length runs across its picture: palms-config.ts, `bark`)
        runsTo(at) * BARK.alongAMetre,
        (side / corners) * timesRound * BARK.round,
        across[0] * c + over[0] * s,
        across[1] * c + over[1] * s + (lie === STANDING ? 0.2 : 0),
        across[2] * c + over[2] * s,
        barkAt(turn, at[1] - GROUND, index / lastPlace),
      ];
    });
  });
  for (let ring = 0; ring < lastPlace; ring++) {
    const next = rings[ring + 1];
    const finer = ring + 1 === lastPlace ? rimIsFiner : 1;
    for (let side = 0; side < sides; side++) {
      const [here, beside] = [rings[ring][side], rings[ring][side + 1]];
      triangles.add(here, next[(side + 1) * finer], beside);
      for (let part = 0; part < finer; part++) {
        triangles.add(here, next[side * finer + part], next[side * finer + part + 1]);
      }
    }
  }

  addBreak(triangles, random, places[lastPlace], lastRim, trunk, point);
  if (ends.first === 'torn roots') addTornRoots(triangles, random, places[0], sides, point);
}

/** Where a corner is: by the place along the trunk, the turn round it, the share of its thickness out, and so far on along it (m). */
type PointOf = (place: Place, turn: number, share: number, further: number) => Triple;

/** The hollow end of a broken trunk: its rim's own thickness, the wall down inside it, its floor, and the slivers that stand in the rim. */
function addBreak(
  triangles: Triangles,
  random: Random,
  place: Place,
  rim: readonly number[],
  { lie: { across, over, along }, ends }: Trunk,
  point: PointOf,
): void {
  const { hollow, floor: floorsShare, slivers, sliversLong } = ends.last;
  const corners = rim.length - 1;
  const fibresAt = (at: Triple) =>
    (at[0] * along[0] + at[1] * along[1] + at[2] * along[2]) * BARK.fibresAlongAMetre;
  // (every row faces the opening: a hollow is lit by the light that falls into it)
  const row = (share: number, further: (side: number) => number, colour: Triple): Corner[] => {
    const lights = Array.from({ length: corners }, () => 0.72 + 0.5 * random());
    return Array.from({ length: corners + 1 }, (_, side): Corner => {
      const turn = (side / corners) * FULL_TURN;
      const at = point(place, turn, share, further(side));
      const [c, s] = [Math.cos(turn) * -0.45, Math.sin(turn) * -0.45];
      return [
        ...at,
        fibresAt(at) + share * 0.3,
        (side / corners) * 24 * BARK.round,
        along[0] * 0.8 + across[0] * c + over[0] * s,
        along[1] * 0.8 + across[1] * c + over[1] * s,
        along[2] * 0.8 + across[2] * c + over[2] * s,
        scaled(colour, lights[side % corners]),
      ];
    });
  };
  const outer = row(1, (side) => rim[side], COLOURS.rim);
  const inner = row(SHELL, (side) => rim[side] * 0.7 - 0.02, COLOURS.fibres);
  // (rotted down unevenly, and littered)
  const floorLies = Array.from({ length: corners + 1 }, () => -hollow - 0.05 * random());
  const floor = row(floorsShare, (side) => floorLies[side % corners], COLOURS.rot);
  for (const [from, to] of [
    [outer, inner],
    [inner, floor],
  ]) {
    for (let side = 0; side < corners; side++) {
      triangles.add(from[side], to[side + 1], from[side + 1]);
      triangles.add(from[side], to[side], to[side + 1]);
    }
  }
  const heart: Corner = [
    ...point(place, 0, 0, -hollow * 1.1),
    0,
    0,
    ...along,
    scaled(COLOURS.rot, 0.7),
  ];
  for (let side = 0; side < corners; side++) triangles.add(floor[side], heart, floor[side + 1]);

  // (slivers of fibre, each seen from both sides: what a rim of straight edges has not)
  for (let sliver = 0; sliver < slivers; sliver++) {
    const side = Math.floor(random() * corners);
    const turn = ((side + random()) / corners) * FULL_TURN;
    const half = (0.006 + 0.011 * random()) / place.radius;
    const long = sliversLong * (0.25 + 0.75 * random() ** 2);
    const colour = scaled(COLOURS.rim, 0.55 + 0.45 * random());
    const corner = (atTurn: number, further: number, share: number): Corner => {
      const at = point(place, atTurn, share, further);
      const [c, s] = [Math.cos(atTurn), Math.sin(atTurn)];
      return [
        ...at,
        fibresAt(at),
        atTurn * 0.4,
        // (lit from the end: half of them are seen from the inside, and were black)
        along[0] * 0.9 + (across[0] * c + over[0] * s) * 0.4,
        along[1] * 0.9 + (across[1] * c + over[1] * s) * 0.4,
        along[2] * 0.9 + (across[2] * c + over[2] * s) * 0.4,
        colour,
      ];
    };
    const foot = Math.min(rim[side], rim[side + 1]) - 0.04;
    const a = corner(turn - half, foot, 0.95);
    const b = corner(turn + half, foot, 0.92);
    const tip = corner(turn + half * (random() * 5 - 2.5), foot + long, 0.8 + 0.3 * random());
    triangles.add(a, b, tip);
    triangles.add(a, tip, b);
  }
}
/** The hard outer wood of a trunk begins at this share of its thickness from its middle. */
const SHELL = 0.8;

/** The foot a trunk was torn out by: a blunt mass of root stubs, dark with the soil in it. */
function addTornRoots(
  triangles: Triangles,
  random: Random,
  place: Place,
  sides: number,
  point: PointOf,
): void {
  const row = (share: number, further: number, light: number): Corner[] => {
    const knobs = Array.from({ length: sides }, () => random());
    knobs.push(knobs[0]);
    return knobs.map((knob, side): Corner => {
      const turn = (side / sides) * FULL_TURN;
      const at = point(place, turn, share * (0.86 + 0.28 * knob), further - 0.1 * knob);
      return [
        ...at,
        side * 0.021,
        share * 0.4 + knob * 0.1,
        -0.7,
        Math.sin(turn) * 0.7 + 0.2,
        Math.cos(turn) * 0.7,
        scaled(COLOURS.roots, light * (0.6 + 0.8 * knob)),
      ];
    });
  };
  const rows = [row(1, 0, 1.2), row(0.86, -0.12, 1), row(0.5, -0.24, 0.8)];
  for (let ring = 0; ring < rows.length - 1; ring++) {
    for (let side = 0; side < sides; side++) {
      const [a, b] = [rows[ring][side], rows[ring][side + 1]];
      const [c, d] = [rows[ring + 1][side], rows[ring + 1][side + 1]];
      triangles.add(a, b, d);
      triangles.add(a, d, c);
    }
  }
  const last = rows[rows.length - 1];
  const middle: Corner = [
    ...point(place, 0, 0, -0.26),
    0.1,
    0.1,
    -1,
    0.2,
    0,
    scaled(COLOURS.roots, 0.6),
  ];
  for (let side = 0; side < sides; side++) triangles.add(last[side], last[side + 1], middle);
  // (a few stubs of root long enough to stand out of the mass)
  for (let stub = 0; stub < 9; stub++) {
    const turn = random() * FULL_TURN;
    const [from, to] = [0.55 + 0.4 * random(), 0.9 + 0.35 * random()];
    const colour = scaled(COLOURS.roots, 0.9 + 0.7 * random());
    const foot = point(place, turn, from, -0.12);
    const end = point(place, turn + random() * 0.3, to, -0.32 - 0.12 * random());
    const thick = 0.016 + 0.012 * random();
    const corner = (at: Triple, x: number, y: number, z: number): Corner => [
      at[0] + x * thick,
      at[1] + y * thick,
      at[2] + z * thick,
      stub * 0.07,
      0.2,
      x * 0.5 - 0.3,
      y + 0.3,
      z,
      colour,
    ];
    const [a, b, c] = [
      corner(foot, 0, 1, 0),
      corner(foot, 0, -0.5, 0.9),
      corner(foot, 0, -0.5, -0.9),
    ];
    const tip = corner(end, 0, 0, 0);
    for (const [one, other] of [
      [a, b],
      [b, c],
      [c, a],
    ]) {
      triangles.add(one, other, tip);
      triangles.add(one, tip, other);
    }
  }
}

/** Bark that stands: damp and dark at its foot and in tongues up from it, bleached towards its break. */
const standingBark =
  (top: number, from: number) =>
  (turn: number, height: number): Triple => {
    const tongues = 0.16 + 0.12 * Math.sin(turn * 2 + from) + 0.08 * Math.sin(turn * 5 + from * 2);
    const dry = smoothstep(tongues * 0.3, tongues + 0.22, height);
    const bleached = smoothstep(top * 0.55, top, height);
    const light = 0.93 + 0.09 * Math.sin(turn * 3 + height * 7 + from);
    return scaled(
      mixed(mixed(COLOURS.damp, COLOURS.bark, dry), COLOURS.rim, 0.55 * bleached),
      light,
    );
  };

/** Bark that lies: bleached along its back, stained where it lies on the ground. */
const lyingBark = (turn: number, height: number, along: number): Triple => {
  const dry = smoothstep(0.02, 0.15 + 0.05 * Math.sin(along * 23), height);
  const back = smoothstep(0.35, 1, Math.sin(turn));
  const patch = 0.92 + 0.1 * Math.sin(along * 17 + turn * 2) * Math.sin(along * 7 + 1);
  // (and its foot is as dark as the roots it was torn out by)
  const atItsFoot = 1 - smoothstep(0.02, 0.16 + 0.05 * Math.sin(turn * 5), along);
  return scaled(
    mixed(
      mixed(mixed(COLOURS.damp, COLOURS.bark, dry), COLOURS.rim, 0.5 * back),
      COLOURS.roots,
      atItsFoot,
    ),
    patch,
  );
};

/** A palm's stump that broke at knee height long ago and has rotted hollow. */
const LOW_STUMP = {
  places: [
    { at: [0, -0.3, 0], radius: 0.6, lobes: 0.14 },
    { at: [0, 0.07, 0], radius: 0.45, lobes: 0.1 },
    { at: [0.005, 0.17, 0], radius: 0.37, lobes: 0.05 },
    { at: [0.015, 0.34, 0], radius: 0.31, lobes: 0.02 },
    { at: [0.03, 0.62, 0.01], radius: 0.28 },
  ] as Place[],
  break: {
    slant: 0.12,
    slantsTowards: 2.2,
    splinters: [0.07, 0.2],
    hollow: 0.02,
    floor: 0.7,
    slivers: 22,
    sliversLong: 0.17,
  } as Break,
};
/** And one snapped by a storm at the height of a player's hip, a long tongue of it standing where it tore. */
const TALL_STUMP = {
  places: [
    { at: [0, -0.3, 0], radius: 0.58, lobes: 0.12 },
    { at: [0, 0.07, 0], radius: 0.44, lobes: 0.1 },
    { at: [0.01, 0.18, 0], radius: 0.35, lobes: 0.05 },
    { at: [0.04, 0.42, 0.01], radius: 0.285, lobes: 0.02 },
    { at: [0.12, 1.08, 0.04], radius: 0.25 },
  ] as Place[],
  break: {
    slant: 0.24,
    slantsTowards: 0.5,
    splinters: [0.12, 0.42],
    hollow: 0.06,
    floor: 0.6,
    slivers: 24,
    sliversLong: 0.32,
  } as Break,
};
/** How many sides a stump has near the eye and from further off. */
const STUMPS_SIDES = [20, 8] as const;

function stumpOf(stump: typeof LOW_STUMP, createRandom: () => Random): PlantModel {
  const shapeOf = (
    sides: number,
    rimIsFiner: number,
    places: readonly Place[],
    broken: Break,
  ): BufferGeometry => {
    const triangles = createTriangles();
    const top = places[places.length - 1].at[1];
    addTrunk(triangles, createRandom(), {
      places,
      lie: STANDING,
      sides,
      rimIsFiner,
      outOfRound: 0.05,
      barkAt: standingBark(top, stump.break.slantsTowards),
      ends: { first: 'in the ground', last: broken },
    });
    return triangles.geometry();
  };
  const [near, afar] = STUMPS_SIDES;
  const { places } = stump;
  return {
    full: shapeOf(near, 2, places, stump.break),
    simpler: shapeOf(afar, 2, [places[1], places[3], places[4]], { ...stump.break, slivers: 0 }),
  };
}

export const lowStump = (createRandom: () => Random): PlantModel =>
  stumpOf(LOW_STUMP, createRandom);
export const tallStump = (createRandom: () => Random): PlantModel =>
  stumpOf(TALL_STUMP, createRandom);

// A palm's trunk where it fell: a length of it along the ground, the foot it stood on torn out at
// one end and a break at the other. (Straight and as thick at one end as at the other, lying on
// the ground from end to end, it was a pipe.) It bends as it grew, sinks where the sand has drifted
// against it, and its thin end is half under.
const FALLEN_TRUNK: readonly {
  along: number;
  radius: number;
  aside: number;
  middle: number;
  lobes?: number;
}[] = [
  { along: -2.3, radius: 0.31, aside: 0.02, middle: 0.07, lobes: 0.15 },
  { along: -2.12, radius: 0.275, aside: 0.02, middle: 0.08, lobes: 0.09 },
  { along: -1.75, radius: 0.215, aside: 0.0, middle: 0.08, lobes: 0.02 },
  { along: -1.1, radius: 0.185, aside: -0.07, middle: 0.09 },
  { along: -0.35, radius: 0.17, aside: -0.13, middle: 0.04 },
  { along: 0.45, radius: 0.165, aside: -0.1, middle: 0.02 },
  { along: 1.2, radius: 0.155, aside: 0.0, middle: 0.055 },
  { along: 1.85, radius: 0.148, aside: 0.13, middle: 0.07 },
  { along: 2.25, radius: 0.145, aside: 0.24, middle: 0.06 },
];
const FALLEN_TRUNKS_BREAK: Break = {
  slant: 0.12,
  slantsTowards: 1.2,
  splinters: [0.07, 0.3],
  hollow: 0.1,
  floor: 0.6,
  slivers: 14,
  sliversLong: 0.3,
};
const TRUNKS_SIDES = [16, 7] as const;

export function fallenTrunk(createRandom: () => Random): PlantModel {
  const shapeOf = (sides: number, isNear: boolean): BufferGeometry => {
    const triangles = createTriangles();
    const places = FALLEN_TRUNK.filter((_, index) => isNear || index % 2 === 0).map(
      ({ along, radius, aside, middle, lobes }): Place => ({
        at: [along, GROUND + middle, aside],
        radius,
        lobes,
      }),
    );
    addTrunk(triangles, createRandom(), {
      places,
      lie: LYING,
      sides,
      rimIsFiner: isNear ? 2 : 1,
      outOfRound: 0.05,
      barkAt: lyingBark,
      ends: {
        first: 'torn roots',
        last: { ...FALLEN_TRUNKS_BREAK, slivers: isNear ? FALLEN_TRUNKS_BREAK.slivers : 0 },
      },
    });
    return triangles.geometry();
  };
  return { full: shapeOf(TRUNKS_SIDES[0], true), simpler: shapeOf(TRUNKS_SIDES[1], false) };
}
