import type { BufferGeometry } from 'three';
import { FULL_TURN, type Triple } from '../../core/maths';
import type { Random } from '../../core/random';
import { addBall, createMouldedMesh, finishedMesh, type MouldedMesh } from '../moulded-mesh';

// The small things that lie on the beach, which are looked at from a step away with nothing round
// them but sand. Metres, for one of size one; painted light and dark, for each one's own colour.

function addCorner(mesh: MouldedMesh, place: Triple, light: number): number {
  mesh.places.push(...place);
  mesh.paint.push(light, light, light);
  return mesh.places.length / 3 - 1;
}

/** Joins two rows of as many corners each, one behind the other, by a strip of triangles. */
function joinRows(mesh: MouldedMesh, first: readonly number[], second: readonly number[]): void {
  for (let k = 0; k < first.length - 1; k++) {
    mesh.triangles.push(first[k], first[k + 1], second[k]);
    mesh.triangles.push(first[k + 1], second[k + 1], second[k]);
  }
}

// A sea star cast up on the sand: five round arms, each a little bent and none quite as long as
// the next, with a row of pale knobs along its ridge. (Cut from flat triangles in one bright
// colour it was "an orange sticker".) Metres, for one of size one.
const ARMS = 5;
const REACH = 0.09;
/** Half an arm's width at its root and near its tip, and how high it stands there. */
const HALF_WIDE = { atRoot: 0.029, atTip: 0.0085 };
const HIGH = { atRoot: 0.019, atTip: 0.008 };
/** How far along an arm each of its rounds of corners lies, as a share of its length: every other one is a knob. */
const ROUNDS = [0.2, 0.31, 0.42, 0.53, 0.64, 0.75, 0.85, 0.94, 0.99];
/** The web between two arms' roots stands so high, as a share of the arm, and is gone by so far along it. */
const WEB = { high: 0.92, goneBy: 0.52 };
/** Across an arm: how far aside, how high, and how light. */
const SKIN: readonly (readonly [aside: number, high: number, light: number])[] = [
  [-1, 0, 0.68],
  [-0.74, 0.66, 0.84],
  [0, 1, 1],
  [0.74, 0.66, 0.84],
  [1, 0, 0.68],
];
const KNOB = { light: 1.22, higher: 1.08 };
const BETWEEN_KNOBS = { light: 0.82, higher: 0.95 };
/** How far an arm's tip is bent aside, and how much its length differs, as shares of its length. */
const BENDS_BY = 0.2;
const LONGER_BY = 0.13;

/** A sea star lying flat, its middle at the origin. */
export function createSeaStar(random: Random): BufferGeometry {
  const mesh = createMouldedMesh();
  const middle = addCorner(mesh, [0, HIGH.atRoot * 1.05, 0], 1.05);
  const roots: number[][] = [];
  for (let arm = 0; arm < ARMS; arm++) {
    const angle = (arm / ARMS) * FULL_TURN;
    const [c, s] = [Math.cos(angle), Math.sin(angle)];
    const long = REACH * (1 + (random() * 2 - 1) * LONGER_BY);
    const bend = (random() * 2 - 1) * BENDS_BY * long;
    let before: number[] | null = null;
    ROUNDS.forEach((share, round) => {
      const isKnob = round % 2 === 1;
      const isTip = round === ROUNDS.length - 1;
      const ridge = isKnob ? KNOB : BETWEEN_KNOBS;
      const out = share * long;
      const aside = bend * share * share;
      const narrows = isTip ? 0.45 : 1;
      // (two arms' roots meet half way between them, and neither goes past that)
      const halfWide = Math.min(
        (HALF_WIDE.atRoot + (HALF_WIDE.atTip - HALF_WIDE.atRoot) * share) * narrows,
        out * Math.tan(Math.PI / ARMS),
      );
      const high = (HIGH.atRoot + (HIGH.atTip - HIGH.atRoot) * share) * narrows;
      const web = WEB.high * Math.max(0, 1 - share / WEB.goneBy);
      const across = SKIN.map(([to, up, light], place) => {
        const isRidge = place === 2;
        const w = aside + to * halfWide;
        return addCorner(
          mesh,
          [
            c * out - s * w,
            high * Math.max(up, web) * (isRidge ? ridge.higher : 1),
            s * out + c * w,
          ],
          light * (isRidge ? ridge.light : 1),
        );
      });
      if (before === null) roots.push(across);
      else joinRows(mesh, before, across);
      before = across;
    });
  }
  roots.forEach((root, arm) => {
    for (let k = 0; k < SKIN.length - 1; k++) mesh.triangles.push(middle, root[k + 1], root[k]);
    const next = roots[(arm + 1) % ARMS];
    mesh.triangles.push(middle, next[0], root[SKIN.length - 1]);
  });
  return finishedMesh(mesh);
}

// A cockle's valve, lying as a dome: a fan of ribs from its hinge.
const COCKLE = {
  long: 0.05,
  high: 0.019,
  /** Its ribs, and the rows of corners from hinge to margin. */
  ribs: 9,
  rows: [0.08, 0.3, 0.58, 0.84, 1],
  /** How far to either side of its middle the fan opens (radians). */
  opens: 1.32,
  furrow: { light: 0.7, lower: 0.88 },
  /** Its rings of growth, from hinge to margin: the last is where it meets the sand, and dark. */
  rings: [0.78, 1.04, 0.84, 1.02, 0.62],
};

/** Half a cockle, dome up, its hinge towards -z. */
export function createCockle(): BufferGeometry {
  const mesh = createMouldedMesh();
  const { long, high, ribs, rows, opens, furrow, rings } = COCKLE;
  const across = ribs * 2;
  const laid = rows.map((share, row) =>
    Array.from({ length: across + 1 }, (_, k) => {
      const isFurrow = k % 2 === 0;
      const angle = (k / across - 0.5) * 2 * opens;
      // (the margin is a rounded fan's: furthest opposite the hinge)
      const out = share * long * (0.62 + 0.38 * Math.cos(angle));
      const domed = Math.pow(Math.sin(Math.PI * Math.pow(share, 0.62)), 0.7);
      const beside = 1 - Math.pow(Math.abs(k / across - 0.5) * 2, 3);
      const light = (isFurrow ? furrow.light : 1) * rings[row];
      return addCorner(
        mesh,
        [
          Math.sin(angle) * out,
          Math.max(0, high * domed * beside * (isFurrow ? furrow.lower : 1)),
          Math.cos(angle) * out - long * 0.5,
        ],
        light,
      );
    }),
  );
  for (let row = 1; row < laid.length; row++) joinRows(mesh, laid[row], laid[row - 1]);
  const hinge = addCorner(mesh, [0, high * 0.32, -long * 0.53], 0.95);
  for (let k = 0; k < across; k++) mesh.triangles.push(hinge, laid[0][k], laid[0][k + 1]);
  return finishedMesh(mesh);
}

// A spired shell lying on its side: whorls that narrow to a point, a dark seam between each two.
const SPIRE = {
  long: 0.062,
  halfWide: 0.0125,
  whorls: 5,
  sides: 7,
  seam: { light: 0.6, narrower: 0.8 },
};

/** A spired shell, its point towards +x, half its girth above y = 0. */
export function createSpiredShell(): BufferGeometry {
  const mesh = createMouldedMesh();
  const { long, halfWide, whorls, sides, seam } = SPIRE;
  const rounds = whorls * 2;
  const ring = (round: number): number[] => {
    const isSeam = round % 2 === 0;
    const share = round / rounds;
    const radius = halfWide * Math.pow(1 - share, 0.85) * (isSeam ? seam.narrower : 1);
    return Array.from({ length: sides + 1 }, (_, k) => {
      const angle = (k / sides) * FULL_TURN;
      // (a whorl goes round as a screw does: one side of each round is further on than the other)
      const along = (share + (Math.cos(angle) * 0.45) / rounds) * long - long * 0.42;
      return addCorner(
        mesh,
        [along, Math.sin(angle) * radius, Math.cos(angle) * radius],
        // (dark underneath, where it lies on the sand)
        (isSeam ? seam.light : 1) * (0.55 + 0.45 * (Math.sin(angle) * 0.5 + 0.5) ** 0.6),
      );
    });
  };
  const laid = Array.from({ length: rounds }, (_, round) => ring(round));
  for (let round = 1; round < laid.length; round++) joinRows(mesh, laid[round], laid[round - 1]);
  const point = addCorner(mesh, [long * 0.58, 0, 0], 0.85);
  // (dark: as light as its side, seen from its end it was a brown button. Deeper in, the sand showed in it.)
  const mouth = addCorner(mesh, [-long * 0.41, 0, 0], 0.3);
  for (let k = 0; k < sides; k++) {
    mesh.triangles.push(laid[rounds - 1][k + 1], laid[rounds - 1][k], point);
    mesh.triangles.push(laid[0][k], laid[0][k + 1], mouth);
  }
  return finishedMesh(mesh);
}

/**
 * How far a worn lump's outline swells and shrinks, the size of one before it is flattened (m), how
 * much of its light it loses in its hollows, and how dark it is at the sand. (Of one light, and no
 * darker at its foot, it was an egg laid on a picture. Swelling half as much again, its few sides
 * showed.)
 */
const PEBBLE = {
  radius: 0.05,
  swells: 0.13,
  flattened: [1, 0.55, 0.8] as const,
  hollows: 0.12,
  atTheSand: 0.55,
};

/** A lump of coral worn round by the sea, half in the sand. */
export function createPebble(random: Random): BufferGeometry {
  const mesh = createMouldedMesh();
  const [a, b, c] = [random() * FULL_TURN, random() * FULL_TURN, random() * FULL_TURN];
  addBall(mesh, 2, -0.35, (x, y, z) => {
    const swell =
      Math.sin(2.3 * x + a) * Math.cos(1.9 * z + b) + 0.6 * Math.sin(3.1 * y + 2.2 * x + c);
    const radius = PEBBLE.radius * (1 + PEBBLE.swells * swell);
    const upwards = Math.min(1, Math.max(0, (y + 0.35) / 0.7));
    const light =
      (0.95 + PEBBLE.hollows * swell) * (PEBBLE.atTheSand + (1 - PEBBLE.atTheSand) * upwards);
    return {
      place: [
        x * radius * PEBBLE.flattened[0],
        y * radius * PEBBLE.flattened[1],
        z * radius * PEBBLE.flattened[2],
      ],
      paint: [light, light, light],
    };
  });
  return finishedMesh(mesh);
}
