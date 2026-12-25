import { Float32BufferAttribute, type BufferGeometry } from 'three';
import { FULL_TURN, smoothstep, type Triple } from '../../core/maths';
import {
  addBall,
  addBranch,
  cornersOf,
  createMouldedMesh,
  finishedMesh,
  type MouldedMesh,
} from '../../world/moulded-mesh';
import { between, times } from '../../world/triples';

// The horned ghost crab of the Pacific's beaches (Ocypode ceratophthalmus), at its own size: a
// box of a body with square shoulders, carried high on legs that arch over it; one claw much the
// larger, and pale; its eyes on tall stalks, each with a horn above it. It looks along +x, its
// legs go out along z (the way it runs), and it stands on y = 0.

const BACK: Triple = [0.66, 0.63, 0.55];
const BLOTCH: Triple = [0.45, 0.42, 0.36];
const BELLY: Triple = [0.8, 0.76, 0.66];
const THIGH: Triple = [0.57, 0.53, 0.44];
const SHIN: Triple = [0.76, 0.7, 0.56];
const CLAW: Triple = [0.86, 0.8, 0.66];
const EYE: Triple = [0.05, 0.04, 0.03];
const STALK: Triple = [0.72, 0.64, 0.48];
const HORN: Triple = [0.3, 0.15, 0.08];

const SIDES = [-1, 1];
/** The body's half length, half height and half width at its shoulders, and how high its middle is (m). */
const BODY = { long: 0.03, high: 0.019, wide: 0.036, at: 0.037 };
interface Leg {
  /** Where it leaves the body. */
  hip: Triple;
  knee: Triple;
  foot: Triple;
}
/** The legs on the +z side, from the front pair to the back. */
const LEGS: readonly Leg[] = [
  { hip: [0.016, 0.03, 0.026], knee: [0.036, 0.057, 0.06], foot: [0.052, 0, 0.082] },
  { hip: [0.005, 0.029, 0.029], knee: [0.013, 0.066, 0.07], foot: [0.021, 0, 0.102] },
  { hip: [-0.006, 0.029, 0.028], knee: [-0.013, 0.064, 0.068], foot: [-0.019, 0, 0.1] },
  { hip: [-0.016, 0.029, 0.023], knee: [-0.034, 0.052, 0.053], foot: [-0.053, 0, 0.076] },
];

/** A box with its corners rounded off, made of a ball: each way out from the middle goes further towards a corner. */
const boxed = (way: number, squareness: number): number =>
  Math.sign(way) * Math.pow(Math.abs(way), squareness);

/** A place between two joints of a leg, raised a little, for its parts are bowed. */
function bowed(from: Triple, to: Triple, share: number, raised: number): Triple {
  const [x, y, z] = between(from, to, share);
  return [x, y + raised, z];
}

function addBody(mesh: MouldedMesh, cuts: number): void {
  addBall(mesh, cuts, -1, (x, y, z) => {
    const forward = boxed(x, 0.5);
    // (widest at the shoulders, and drawn in under the back to where the legs leave it)
    const wide = BODY.wide * (1 + 0.17 * forward) * (y < 0 ? 1 + 0.3 * y : 1);
    const blotched = Math.sin(x * 9 + z * 4) * Math.sin(z * 11 - x * 5) > 0.15;
    const back = blotched ? times(BLOTCH, 1.25) : BACK;
    return {
      place: [
        BODY.long * forward * (y < 0 ? 1 + 0.25 * y : 1),
        BODY.at + BODY.high * boxed(y, 0.75),
        wide * boxed(z, 0.5),
      ],
      paint: y > -0.05 ? back : BELLY,
    };
  });
}

/** A leg's joints on one side of the body. */
function jointsOn(side: number, { hip, knee, foot }: Leg): Leg {
  const onSide = ([x, y, z]: Triple): Triple => [x, y, z * side];
  return { hip: onSide(hip), knee: onSide(knee), foot: onSide(foot) };
}

function addLeg(mesh: MouldedMesh, side: number, leg: Leg): void {
  const { hip, knee, foot } = jointsOn(side, leg);
  addBranch(
    mesh,
    [
      { at: hip, radius: 0.005, paint: THIGH },
      { at: bowed(hip, knee, 0.5, 0.002), radius: 0.0074, paint: THIGH },
      { at: between(hip, knee, 0.93), radius: 0.0052, paint: THIGH },
      { at: between(knee, foot, 0.06), radius: 0.0044, paint: SHIN },
      { at: bowed(knee, foot, 0.5, 0.003), radius: 0.004, paint: SHIN },
      { at: between(knee, foot, 0.96), radius: 0.0014, paint: times(CLAW, 0.9) },
    ],
    5,
    2,
  );
}

/** An arm held bent before the body, with its hand turned in and down; `size` is 1 for the great claw. */
function addClaw(mesh: MouldedMesh, side: number, size: number): void {
  const shoulder: Triple = [0.022, 0.027, side * 0.02];
  const elbow: Triple = [0.042, 0.03, side * 0.04];
  const hand: Triple = [0.053, 0.022, side * 0.027];
  addBranch(
    mesh,
    [
      { at: shoulder, radius: 0.0055, paint: THIGH },
      { at: elbow, radius: 0.0062 * (0.6 + 0.4 * size), paint: SHIN },
      { at: between(elbow, hand, 0.6), radius: 0.006 * (0.5 + 0.5 * size), paint: CLAW },
    ],
    5,
    1,
  );
  const [handLong, handHigh, handThick] = [0.0135, 0.0125, 0.007].map((reach) => reach * size);
  addBall(mesh, 3, -1, (x, y, z) => ({
    place: [hand[0] + handThick * x, hand[1] + handHigh * y, hand[2] - side * handLong * z],
    paint: times(CLAW, 0.94 + 0.06 * y),
  }));
  // Its two fingers, the lower fixed and the upper hinged, a gap between them.
  for (const [up, spread] of [
    [0.5, 0.35],
    [-0.45, -0.75],
  ]) {
    const at = (out: number, lift: number): Triple => [
      hand[0] + 0.001,
      hand[1] + size * (0.012 * up + 0.012 * lift),
      hand[2] - side * size * (0.009 + out),
    ];
    addBranch(
      mesh,
      [
        { at: at(0, 0), radius: 0.005 * size, paint: CLAW },
        { at: at(0.009, spread * 0.4), radius: 0.0038 * size, paint: CLAW },
        { at: at(0.017, -0.35 + spread * 0.1), radius: 0.0015 * size, paint: CLAW },
      ],
      4,
      2,
    );
  }
}

function addEye(mesh: MouldedMesh, side: number): void {
  const at = (y: number, forward = 0): Triple => [0.021 + forward, y, side * 0.0115];
  addBranch(
    mesh,
    [
      { at: at(0.048), radius: 0.0025, paint: STALK },
      { at: at(0.057), radius: 0.0025, paint: STALK },
      { at: at(0.06), radius: 0.0044, paint: EYE },
      { at: at(0.066), radius: 0.0048, paint: EYE },
      { at: at(0.071), radius: 0.003, paint: STALK },
      { at: at(0.073), radius: 0.0014, paint: HORN },
      { at: at(0.083, -0.001), radius: 0.0009, paint: HORN },
    ],
    5,
    2,
  );
}

/** The corners of one leg, by their numbers in the model, and when in the crab's step it is lifted. */
interface LegOfModel {
  from: number;
  to: number;
  liftedAt: number;
}

/** Each leg is lifted while its neighbours stand, and the one across from it too. */
function liftedAt(leg: number, side: number): number {
  return (((leg + (side > 0 ? 1 : 0)) % 2) * 0.5 + 0.06 * leg) * FULL_TURN;
}

/**
 * The finished model with what its shader moves its legs by (crab-steps.ts): for each corner,
 * how much it goes with its foot, none at the hip and all at the ground, and when the foot is lifted.
 */
function withSteps(mesh: MouldedMesh, legs: readonly LegOfModel[]): BufferGeometry {
  const model = finishedMesh(mesh);
  const steps = new Float32Array(cornersOf(mesh) * 2);
  for (const { from, to, liftedAt: lifted } of legs) {
    for (let corner = from; corner < to; corner++) {
      const out = Math.abs(mesh.places[corner * 3 + 2]);
      steps[corner * 2] = smoothstep(0.024, 0.085, out);
      steps[corner * 2 + 1] = lifted;
    }
  }
  model.setAttribute('aStep', new Float32BufferAttribute(steps, 2));
  return model;
}

/** The crab from a few steps off, where it is a dozen dots across: its body, its legs bent at the knee, its hands and its eyes. */
export function createCrabShapeFromAfar(): BufferGeometry {
  const mesh = createMouldedMesh();
  addBody(mesh, 2);
  const sides = 3;
  const legs: LegOfModel[] = [];
  for (const side of SIDES) {
    LEGS.forEach((leg, i) => {
      const { hip, knee, foot } = jointsOn(side, leg);
      const from = cornersOf(mesh);
      addBranch(
        mesh,
        [
          { at: hip, radius: 0.006, paint: THIGH },
          { at: knee, radius: 0.0055, paint: times(THIGH, 1.1) },
          { at: foot, radius: 0.0018, paint: SHIN },
        ],
        sides,
        1,
      );
      legs.push({ from, to: cornersOf(mesh), liftedAt: liftedAt(i, side) });
    });
    addBranch(
      mesh,
      [
        { at: [0.021, 0.045, side * 0.0115], radius: 0.0035, paint: STALK },
        { at: [0.021, 0.07, side * 0.0115], radius: 0.0045, paint: EYE },
      ],
      sides,
      2,
    );
    const size = side > 0 ? 1 : 0.55;
    addBall(mesh, 1, -1, (x, y, z) => ({
      place: [
        0.053 + 0.008 * size * x,
        0.022 + 0.014 * size * y,
        side * (0.027 - 0.012 * size) + 0.021 * size * z,
      ],
      paint: CLAW,
    }));
  }
  return withSteps(mesh, legs);
}

export function createCrabShape(): BufferGeometry {
  const mesh = createMouldedMesh();
  const legs: LegOfModel[] = [];
  addBody(mesh, 5);
  for (const side of SIDES) {
    LEGS.forEach((leg, i) => {
      const from = cornersOf(mesh);
      addLeg(mesh, side, leg);
      legs.push({ from, to: cornersOf(mesh), liftedAt: liftedAt(i, side) });
    });
    addEye(mesh, side);
  }
  addClaw(mesh, 1, 1);
  addClaw(mesh, -1, 0.55);
  return withSteps(mesh, legs);
}
