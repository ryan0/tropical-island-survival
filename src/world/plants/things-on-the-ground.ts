import type { BufferGeometry } from 'three';
import { FULL_TURN, type Triple } from '../../core/maths';
import type { Random } from '../../core/random';
import type { PlantModel } from './plant-shape';
import { addBallTriangles, createTriangles, type Corner } from './plant-triangles';

// Things lying on the ground under the trees, and things washed up on the beach.

/** The ground's level in a model: every thing is planted with its origin so far under the ground (plants.ts). */
export const GROUND_IN_A_MODEL = 0.08;

// A fallen coconut in its husk, lying on its side: half as long again as it is thick, three-sided
// with rounded ridges, fat at the end it hung by and drawn to a blunt point at the other; its husk's
// fibres are the palm's bark, laid round it so that the bark's rings run from end to end. (As a
// knobbly ball of seven sides it was a brown stone; smooth and one colour, a yellow egg.)
const NUT = {
  round: 10,
  along: 8,
  halfLength: 0.95,
  // (stout, three-sided and blunt at both ends: slimmer, and running to a point, it was "one
  // pointed egg")
  thickness: 0.78,
  ridges: 0.17,
  fatterEnd: 0.16,
  /** How its outline runs to each end: the lower the number, the blunter (its stalk's end, its far end). */
  ends: [0.62, 0.86],
  /** Its husk's picture is laid so many times round it, and once along it: the fibres run from end to end. */
  huskRound: 3,
};

/** A fallen nut near the eye. */
export function coconut(): BufferGeometry {
  return nutOf(NUT.round, NUT.along);
}

/** The same nut from further off, and for its shadow. */
export function coconutFromAfar(): BufferGeometry {
  return nutOf(6, 4);
}

function nutOf(round: number, along: number): BufferGeometry {
  const triangles = createTriangles();
  const corners: Corner[] = [];
  for (let ring = 0; ring <= along; ring++) {
    for (let segment = 0; segment <= round; segment++) {
      const th = (segment / round) * FULL_TURN;
      const ph = (ring / along) * Math.PI;
      const alongIt = -Math.cos(ph);
      const towardsFarEnd = alongIt * 0.5 + 0.5;
      const across =
        Math.sin(ph) ** (NUT.ends[0] + (NUT.ends[1] - NUT.ends[0]) * towardsFarEnd) *
        NUT.thickness *
        (1 + NUT.ridges * Math.cos(th * 3)) *
        (1 - NUT.fatterEnd * alongIt);
      const up = Math.sin(th);
      // (dark underneath, where it turns to the sand it lies on and nothing lights it: lighter
      // there, a nut "seems to hover")
      const shade = 0.42 + 0.58 * (up * 0.5 + 0.5) ** 0.8;
      corners.push([
        alongIt * NUT.halfLength,
        across * up + NUT.thickness * 0.8,
        across * Math.cos(th),
        (segment / round) * NUT.huskRound,
        ring / along,
        alongIt * 0.5,
        up * Math.sin(ph) * 0.8 + 0.2,
        Math.cos(th) * Math.sin(ph),
        shade,
      ]);
    }
  }
  // (its rings run along it, not down it as a ball's do: its triangles are named the other way
  // round, or its outside would be its inside)
  addBallTriangles(corners, round, along, (a, b, c) => {
    triangles.add(a, c, b);
  });
  return triangles.geometry();
}

// An old nut's husk, open at the end it hung by: the nut is gone out of it, or a crab has been at
// it, its skin has weathered off, and its fibre stands in tufts round the hole
// (reference-photos/islet-plants/coconut-weathered-husk-peeling-on-sand-florida.jpg).
const OPEN_HUSK = {
  round: 12,
  roundFromAfar: 6,
  /** Its outline from its closed end to its open one: how far along (its half length is 1), and how thick. */
  outline: [
    [-0.86, 0],
    [-0.74, 0.34],
    [-0.42, 0.62],
    [0.02, 0.76],
    [0.42, 0.7],
    [0.66, 0.58],
  ] as const,
  /** Every other one of these is left out from afar. */
  fromAfar: [0, 2, 4, 5],
  /** How far its rim is torn, along it; the tufts of fibre that stand in it, and how long. */
  torn: 0.3,
  tufts: 30,
  tuftsLong: 0.42,
  /** The hollow: how deep, how wide at its floor, and how dark. */
  floorAt: 0.1,
  floorWide: 0.4,
  dark: 0.2,
  /** It lies tipped, its open end up by so much (radians). */
  tipped: 0.42,
  restsAt: 0.52,
};

function openHusk(random: Random, isNear: boolean): BufferGeometry {
  const { round, roundFromAfar, outline, fromAfar, torn, tufts, tuftsLong } = OPEN_HUSK;
  const sides = isNear ? round : roundFromAfar;
  const rows = outline.filter((_, row) => isNear || fromAfar.includes(row));
  const triangles = createTriangles();
  const [c, s] = [Math.cos(OPEN_HUSK.tipped), Math.sin(OPEN_HUSK.tipped)];
  const place = (along: number, across: number, th: number): Triple => {
    const ridged = across * (1 + 0.1 * Math.cos(th * 3));
    const [up, aside] = [Math.sin(th) * ridged, Math.cos(th) * ridged];
    return [along * c - up * s, along * s + up * c + OPEN_HUSK.restsAt, aside];
  };
  const rim = Array.from({ length: sides }, () => torn * (random() - 0.5));
  const row = (
    along: (side: number) => number,
    across: number,
    light: number,
    outwards: number,
  ): Corner[] =>
    Array.from({ length: sides + 1 }, (_, side): Corner => {
      const th = (side / sides) * FULL_TURN;
      const at = place(along(side % sides), across, th);
      const up = Math.sin(th) * outwards;
      return [
        ...at,
        (side / sides) * NUT.huskRound,
        at[0] * 0.5 + 0.5,
        -up * s,
        up * c * 0.85 + 0.25,
        Math.cos(th) * outwards,
        // (dark underneath, as a whole nut is)
        light * (outwards > 0 ? 0.45 + 0.55 * (Math.sin(th) * 0.5 + 0.5) : 1),
      ];
    });
  const last = rows.length - 1;
  const [rimAt, rimAcross] = rows[last];
  const laid = rows.map(([along, across], index) =>
    row((side) => along + (index === last ? rim[side] : 0), across, 1, 1),
  );
  laid.push(row((side) => rimAt + rim[side] * 0.8 - 0.03, rimAcross * 0.8, 0.8, -0.5));
  laid.push(row(() => OPEN_HUSK.floorAt, OPEN_HUSK.floorWide, OPEN_HUSK.dark, -0.3));
  for (let index = 1; index < laid.length; index++) {
    for (let side = 0; side < sides; side++) {
      const [a, b] = [laid[index - 1][side], laid[index - 1][side + 1]];
      const [d, e] = [laid[index][side], laid[index][side + 1]];
      triangles.add(a, e, b);
      triangles.add(a, d, e);
    }
  }
  const floor = laid[laid.length - 1];
  const heart: Corner = [...place(OPEN_HUSK.floorAt, 0, 0), 0, 0, c, s, 0, OPEN_HUSK.dark * 0.7];
  for (let side = 0; side < sides; side++) triangles.add(floor[side], heart, floor[side + 1]);
  if (!isNear) return triangles.geometry();
  for (let tuft = 0; tuft < tufts; tuft++) {
    const side = Math.floor(random() * sides);
    const th = ((side + random()) / sides) * FULL_TURN;
    const half = 0.03 + 0.04 * random();
    const long = tuftsLong * (0.3 + 0.7 * random());
    const light = 0.75 + 0.5 * random();
    const corner = (atTurn: number, along: number, across: number): Corner => [
      ...place(along, across, atTurn),
      (atTurn / FULL_TURN) * NUT.huskRound,
      along * 0.5 + 0.5,
      0,
      1,
      0,
      light,
    ];
    const foot = rimAt + rim[side] - 0.12;
    const a = corner(th - half, foot, rimAcross * 1.03);
    const b = corner(th + half, foot, rimAcross * 1.0);
    const tip = corner(
      th + half * (random() * 6 - 3),
      foot + long,
      rimAcross * (0.7 + 0.75 * random()),
    );
    triangles.add(a, b, tip);
    triangles.add(a, tip, b);
  }
  return triangles.geometry();
}

/** An old husk, open and empty, near the eye and from further off. */
export function emptyHusk(createRandom: () => Random): PlantModel {
  return { full: openHusk(createRandom(), true), simpler: openHusk(createRandom(), false) };
}
