import type { BufferGeometry } from 'three';
import { FULL_TURN, lengthOfSides, mix, type Triple } from '../../core/maths';
import { within, type Random, type Range } from '../../core/random';
import { times } from '../../core/triples';
import { waysAllRound } from '../lobes';
import {
  addBall,
  addCorner,
  cornersOf,
  createMouldedMesh,
  type MouldedMesh,
} from '../moulded-mesh';
import { finishedCoral, type Surface } from './coral-mesh';

// Cauliflower coral (Pocillopora): a dome of stout blades packed close, each winding along the dome as it
// stands out from it, dark down their sides and pale along the rim, where they grow
// (reference-photos/coral: pocillopora-verrucosa-on-rubble-maldives, pocillopora-in-tidepool-kee-beach-hawaii).
// Of round heads it was a heap of potatoes, and of flat leaves folded paper.

const CAULIFLOWER = {
  /** So many ways out from its middle a blade is laid on, all round; those that point down are not. */
  blades: 112,
  reach: 0.44,
  height: 0.42,
  /** Its lowest blades stand this share of its height up. */
  lowest: 0.12,
  /** How far out some blades reach, beside the rest. */
  lengths: [0.9, 1.05] as Range,
  /** Half a blade's length along the dome and half its thickness, as shares of the dome's half-width. */
  halfLong: [0.17, 0.32] as Range,
  halfThick: [0.082, 0.108] as Range,
  /** How far it winds to a side, and over how much of a full wave. */
  winds: [0.045, 0.095] as Range,
  waves: [0.7, 1.15] as Range,
  /** Each is turned the way, of so many tried, that keeps it clearest of those laid before it. */
  turnsTried: 9,
  /** Its paint: in the dark between the blades, on their sides, at the shoulder and along the growing rim. */
  deep: [0.2, 0.185, 0.185] as Triple,
  side: [0.78, 0.74, 0.74] as Triple,
  shoulder: [0.98, 0.95, 0.96] as Triple,
  rim: [1.5, 1.42, 1.5] as Triple,
};

/** A place on a blade's section: how far to a side (in half-thicknesses), how far out from the coral's middle (as a share of the blade's reach), and its paint. */
interface SectionPlace {
  aside: number;
  out: number;
  paint: Triple;
}
const { deep, side, shoulder, rim } = CAULIFLOWER;
const ONE_SIDE: readonly SectionPlace[] = [
  { aside: 0.8, out: 0.68, paint: deep },
  { aside: 1, out: 0.88, paint: side },
  { aside: 0.66, out: 0.975, paint: shoulder },
];
const RIDGE: SectionPlace = { aside: 0, out: 1, paint: rim };

/** How finely its blades are laid: the places along one, each with how thick and how tall it is there; and its section. */
export interface BladeDetail {
  stations: readonly { at: number; thick: number; tall: number }[];
  section: readonly SectionPlace[];
  /** How finely the heart they stand in is cut, and how much of the dome it fills. */
  heartCuts: number;
  heart: number;
}

const acrossBoth = (oneSide: readonly SectionPlace[]): readonly SectionPlace[] => [
  ...oneSide.map((place) => ({ ...place, aside: -place.aside })),
  RIDGE,
  ...[...oneSide].reverse(),
];
/** Near the eye: a blade is rounded over its shoulders and at its ends. */
export const BLADES_NEAR: BladeDetail = {
  stations: [
    { at: -1, thick: 0.06, tall: 0.8 },
    { at: -0.88, thick: 0.7, tall: 0.94 },
    { at: -0.5, thick: 1, tall: 1 },
    { at: 0, thick: 0.92, tall: 0.985 },
    { at: 0.5, thick: 1, tall: 1 },
    { at: 0.88, thick: 0.7, tall: 0.94 },
    { at: 1, thick: 0.06, tall: 0.8 },
  ],
  section: acrossBoth(ONE_SIDE),
  heartCuts: 2,
  heart: 0.76,
};
export const BLADES_OF_SMALL: BladeDetail = {
  stations: [
    { at: -1, thick: 0.06, tall: 0.8 },
    { at: -0.62, thick: 0.95, tall: 0.98 },
    { at: 0.62, thick: 0.95, tall: 0.98 },
    { at: 1, thick: 0.06, tall: 0.8 },
  ],
  section: acrossBoth(ONE_SIDE),
  heartCuts: 2,
  heart: 0.76,
};
/**
 * And from further off: the same blades, round along their tops, stout, and closed at their ends, on a heart that fills
 * the dome nearly to them. (Thin over a deep heart, one four metres off was a heap of torn paper plates.)
 */
export const BLADES_FURTHER: BladeDetail = {
  stations: [
    { at: -1, thick: 0.62, tall: 0.9 },
    { at: -0.6, thick: 1.4, tall: 0.985 },
    { at: 0.6, thick: 1.4, tall: 0.985 },
    { at: 1, thick: 0.62, tall: 0.9 },
  ],
  section: acrossBoth([
    { aside: 1, out: 0.84, paint: times(side, 0.75) },
    { aside: 0.7, out: 0.96, paint: times(shoulder, 1.08) },
  ]),
  heartCuts: 1,
  heart: 0.88,
};

const { reach, height, lowest } = CAULIFLOWER;

/** The place so far out along a way from the coral's middle. */
function outAlong([x, y, z]: Triple, far: number): Triple {
  const size = lengthOfSides(x, y, z);
  const up = lowest + (1 - lowest) * Math.max(0, y / size);
  return [(x / size) * reach * far, up * height * far, (z / size) * reach * far];
}

/** So much of each way, added up. */
function summed(...parts: readonly (readonly [Triple, number])[]): Triple {
  const sum: [number, number, number] = [0, 0, 0];
  for (const [[x, y, z], share] of parts) {
    sum[0] += x * share;
    sum[1] += y * share;
    sum[2] += z * share;
  }
  return sum;
}

/** Where along a blade its middle line is asked how near others are, in half-lengths. */
const MIDDLE_LINE = [-1, -0.5, 0, 0.5, 1];

function outward([x, y, z]: Triple): Triple {
  const size = lengthOfSides(x, y, z);
  return [x / size, y / size, z / size];
}

/** How far a line's nearest place is from the places laid already. */
function roomAround(line: readonly Triple[], laid: readonly Triple[]): number {
  let nearest = Infinity;
  for (const [x, y, z] of line) {
    for (const [otherX, otherY, otherZ] of laid) {
      nearest = Math.min(nearest, lengthOfSides(x - otherX, y - otherY, z - otherZ));
    }
  }
  return nearest;
}

/** How a blade lies on the dome: the way along it, the way across it, and places along its middle. */
interface Lie {
  along: Triple;
  aside: Triple;
  middleLine: readonly Triple[];
}

/** Of so many ways to turn a blade about its own way out, the one that keeps it clearest of those laid before it. */
function clearestLie(way: Triple, long: number, firstTurn: number, laid: readonly Triple[]): Lie {
  // Two ways along the dome, square to the blade's own way out and to one another.
  const [x, y, z] = way;
  const level = lengthOfSides(x, z) || 1;
  const round: Triple = [-z / level, 0, x / level];
  const upwards: Triple = [(-y * x) / level, level, (-y * z) / level];
  const turnedBy = (turn: number): Lie => {
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    const along = summed([round, c], [upwards, s]);
    return {
      along,
      aside: summed([upwards, c], [round, -s]),
      middleLine: MIDDLE_LINE.map((at) => outward(summed([way, 1], [along, at * long]))),
    };
  };
  let clearest = turnedBy(firstTurn);
  let room = roomAround(clearest.middleLine, laid);
  for (let tried = 1; tried < CAULIFLOWER.turnsTried; tried++) {
    const lie = turnedBy(firstTurn + (tried / CAULIFLOWER.turnsTried) * (FULL_TURN / 2));
    const itsRoom = roomAround(lie.middleLine, laid);
    if (itsRoom > room) [clearest, room] = [lie, itsRoom];
  }
  return clearest;
}

/** Lays one blade, which stands out from the dome this way: its section, set down at each place along it. */
function addBlade(
  mesh: MouldedMesh,
  random: Random,
  way: Triple,
  { stations, section }: BladeDetail,
  /** The middle lines of the blades laid already, to which its own is added. */
  laid: Triple[],
): void {
  const long = within(random, CAULIFLOWER.halfLong);
  const thick = within(random, CAULIFLOWER.halfThick);
  const winds = within(random, CAULIFLOWER.winds) * (random() < 0.5 ? 1 : -1);
  const waves = within(random, CAULIFLOWER.waves) * FULL_TURN;
  const phase = (random() - 0.5) * 1.2;
  const far = within(random, CAULIFLOWER.lengths);
  const shade = 0.9 + 0.2 * random();
  const lies = clearestLie(way, long, random() * FULL_TURN, laid);
  laid.push(...lies.middleLine);
  const { along, aside } = lies;

  const first = cornersOf(mesh);
  for (const { at, thick: thickHere, tall } of stations) {
    const winding = winds * Math.sin(at * waves * 0.5 + phase);
    // (the section is turned as the blade winds, to stay square to it)
    const slope = (winds * waves * 0.5 * Math.cos(at * waves * 0.5 + phase)) / long;
    const square = 1 / Math.sqrt(1 + slope * slope);
    for (const place of section) {
      const by = place.aside * thick * thickHere;
      const alongBy = at * long - by * slope * square;
      const asideBy = winding + by * square;
      const towards = summed([way, 1], [along, alongBy], [aside, asideBy]);
      const out = far * place.out * (place.out > 0.7 ? tall : 1);
      addCorner(mesh, outAlong(towards, out), times(place.paint, shade));
    }
  }
  const across = section.length;
  for (let station = 0; station < stations.length - 1; station++) {
    for (let place = 0; place < across - 1; place++) {
      const here = first + station * across + place;
      const next = here + across;
      mesh.triangles.push(here, here + 1, next, here + 1, next + 1, next);
    }
  }
}

/** Given a like stream of chance, each detail lays the same coral. */
export function cauliflowerCoral(
  random: Random,
  surface: Surface,
  detail: BladeDetail,
): BufferGeometry {
  const mesh = createMouldedMesh();
  addBall(mesh, detail.heartCuts, -0.3, (x, y, z) => {
    const [outX, up, outZ] = outAlong([x, y, z], detail.heart);
    return {
      place: [outX, y < 0 ? 0.2 * y : up, outZ],
      paint: times(deep, mix(1, 1.2, Math.max(0, y))),
    };
  });
  const laid: Triple[] = [];
  for (const way of waysAllRound(random, CAULIFLOWER.blades, 0.3)) {
    if (way[1] > 0.02) addBlade(mesh, random, way, detail, laid);
  }
  return finishedCoral(mesh, surface);
}
