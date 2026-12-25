import type { BufferGeometry } from 'three';
import { smoothstep, type Triple } from '../../core/maths';
import type { Random } from '../../core/random';
import { mixed } from '../../core/triples';
import { addTrunk, COLOURS, LYING, scaled, STANDING, type Break, type Place } from './broken-trunk';
import { GROUND_IN_A_MODEL } from './ground-in-a-model';
import type { PlantModel } from './plant-shape';
import { createTriangles } from './plant-triangles';

// What is left of palms that broke or fell: stumps, and lengths of trunk on the ground. A palm
// has no heartwood. It rots from the middle and leaves a shell of hard outer fibre, so that a
// stump is hollow, and its rim is splinters as long as a finger or an arm. Everything here wears
// the palms' bark, darkened, greyed and stained by its corners' colours.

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
        at: [along, GROUND_IN_A_MODEL + middle, aside],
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
