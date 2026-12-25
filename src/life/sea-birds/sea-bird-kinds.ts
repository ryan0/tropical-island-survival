import type { Triple } from '../../core/maths';

// The two birds of the atoll's air, modelled from photographs: the white tern, all white with a
// great dark eye, and the black noddy, sooty with a pale cap. Lengths are the real birds', in
// metres. The nose points along +x, up is +y and the right wing lies along +z.

/** A cut through the body: how far along it, how high its middle, and how wide and how deep it is there. */
interface BodyRing {
  x: number;
  y: number;
  wide: number;
  deep: number;
}

/** A cut through a wing: how far out from the body's middle, and where its front and its back edge are. */
interface WingCut {
  out: number;
  front: number;
  back: number;
}

/** What the wings hinge on: how far out from the body's middle the shoulder and the wrist are. */
export interface WingHinges {
  shoulder: number;
  wrist: number;
}

export interface SeaBirdKind {
  /** From the tip of the bill to the root of the tail. The second ring is where the bill begins. */
  body: readonly BodyRing[];
  wing: readonly WingCut[];
  hinges: WingHinges;
  /** The tail: its root and half its width there, its two outer tips and the notch between them. */
  tail: { root: number; rootWide: number; tip: number; notch: number; spread: number };
  eye: { x: number; y: number; radius: number } | null;
  paint: {
    body: Triple;
    /** The top of the head. */
    cap: Triple;
    bill: Triple;
    eye: Triple;
    wing: Triple;
    /** The wing's back edge out towards its tip. */
    wingEdge: Triple;
    tail: Triple;
  };
}

export const WHITE_TERN: SeaBirdKind = {
  body: [
    { x: 0.168, y: 0.008, wide: 0.0015, deep: 0.0015 },
    { x: 0.124, y: 0.004, wide: 0.006, deep: 0.007 },
    { x: 0.108, y: 0.006, wide: 0.018, deep: 0.019 },
    { x: 0.085, y: 0.007, wide: 0.024, deep: 0.025 },
    { x: 0.056, y: 0.002, wide: 0.022, deep: 0.023 },
    { x: 0.015, y: -0.003, wide: 0.031, deep: 0.033 },
    { x: -0.045, y: -0.001, wide: 0.024, deep: 0.022 },
    { x: -0.095, y: 0.004, wide: 0.011, deep: 0.006 },
  ],
  wing: [
    { out: 0.018, front: 0.05, back: -0.045 },
    { out: 0.09, front: 0.07, back: -0.036 },
    { out: 0.16, front: 0.082, back: -0.022 },
    { out: 0.235, front: 0.056, back: -0.034 },
    { out: 0.315, front: 0.008, back: -0.056 },
    { out: 0.39, front: -0.06, back: -0.072 },
  ],
  hinges: { shoulder: 0.018, wrist: 0.16 },
  tail: { root: -0.06, rootWide: 0.014, tip: -0.158, notch: -0.128, spread: 0.042 },
  eye: { x: 0.093, y: 0.013, radius: 0.0085 },
  paint: {
    body: [0.76, 0.79, 0.82],
    cap: [0.76, 0.79, 0.82],
    bill: [0.03, 0.035, 0.06],
    eye: [0.015, 0.015, 0.02],
    wing: [0.76, 0.79, 0.82],
    wingEdge: [0.66, 0.69, 0.73],
    tail: [0.72, 0.75, 0.78],
  },
};

export const BLACK_NODDY: SeaBirdKind = {
  body: [
    { x: 0.2, y: -0.003, wide: 0.0015, deep: 0.0015 },
    { x: 0.146, y: 0.002, wide: 0.005, deep: 0.006 },
    { x: 0.128, y: 0.005, wide: 0.016, deep: 0.018 },
    { x: 0.1, y: 0.006, wide: 0.022, deep: 0.023 },
    { x: 0.066, y: 0.001, wide: 0.022, deep: 0.023 },
    { x: 0.015, y: -0.003, wide: 0.032, deep: 0.033 },
    { x: -0.055, y: -0.001, wide: 0.025, deep: 0.022 },
    { x: -0.11, y: 0.004, wide: 0.014, deep: 0.007 },
  ],
  wing: [
    { out: 0.018, front: 0.048, back: -0.05 },
    { out: 0.085, front: 0.064, back: -0.044 },
    { out: 0.15, front: 0.076, back: -0.03 },
    { out: 0.225, front: 0.05, back: -0.038 },
    { out: 0.3, front: 0.004, back: -0.058 },
    { out: 0.37, front: -0.066, back: -0.078 },
  ],
  hinges: { shoulder: 0.018, wrist: 0.15 },
  tail: { root: -0.07, rootWide: 0.016, tip: -0.182, notch: -0.17, spread: 0.034 },
  eye: null,
  paint: {
    body: [0.125, 0.105, 0.095],
    cap: [0.6, 0.59, 0.58],
    bill: [0.015, 0.015, 0.015],
    eye: [0.01, 0.01, 0.01],
    wing: [0.15, 0.125, 0.108],
    wingEdge: [0.09, 0.075, 0.066],
    tail: [0.13, 0.11, 0.1],
  },
};
