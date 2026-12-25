import { BufferAttribute, BufferGeometry } from 'three';
import { FULL_TURN, mix, type Triple } from '../../core/maths';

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

export interface SeaBirdShape {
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

export const WHITE_TERN: SeaBirdShape = {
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

export const BLACK_NODDY: SeaBirdShape = {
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

const CORNERS_PER_RING = 6;
/** The rings the cap lies on, and how high up on them it begins (the up part of the way out from the middle). */
const CAP_RINGS: readonly number[] = [2, 3];
const CAP_FROM = 0.4;
/** How far a wing's front edge faces forward and its back edge backward: it is arched, not flat. */
const FRONT_LEANS = 0.45;
const BACK_LEANS = -0.3;
const SIDES = [1, -1] as const;

/**
 * The bird with its wings spread level. `aWing` says of each corner which wing it is of: 1 the
 * right, -1 the left, 0 the body, which its shader leaves as it is (sea-bird-wings.ts).
 */
export function createSeaBirdShape(bird: SeaBirdShape): BufferGeometry {
  const { body, wing, tail, eye, paint } = bird;
  const places: number[] = [];
  const normals: number[] = [];
  const colours: number[] = [];
  const wings: number[] = [];
  const triangles: number[] = [];
  const corner = (place: Triple, normal: Triple, colour: Triple, ofWing = 0): number => {
    places.push(...place);
    normals.push(...normal);
    colours.push(...colour);
    wings.push(ofWing);
    return wings.length - 1;
  };

  let ringBefore: number[] = [];
  body.forEach((ring, index) => {
    const before = body[Math.max(0, index - 1)];
    const after = body[Math.min(body.length - 1, index + 1)];
    // (it faces forward where it narrows towards the bill, and back where it narrows to the tail)
    const leans = (after.wide - before.wide) / (before.x - after.x);
    const isBill = index < 2;
    // The bill's last ring is painted as the head too, or the bill's black would run into its white.
    const paintings = index === 1 ? [paint.bill, paint.body] : [isBill ? paint.bill : paint.body];
    for (const [painting, colour] of paintings.entries()) {
      const corners = Array.from({ length: CORNERS_PER_RING }, (_, i) => {
        const angle = ((i + 0.5) / CORNERS_PER_RING) * FULL_TURN;
        const up = Math.sin(angle);
        const aside = Math.cos(angle);
        const isCap = CAP_RINGS.includes(index) && up > CAP_FROM;
        return corner(
          [ring.x, ring.y + ring.deep * up, ring.wide * aside],
          [-leans, up, aside],
          isCap ? paint.cap : colour,
        );
      });
      if (painting === 0 && index > 0) {
        for (let i = 0; i < CORNERS_PER_RING; i++) {
          const next = (i + 1) % CORNERS_PER_RING;
          triangles.push(ringBefore[i], ringBefore[next], corners[i]);
          triangles.push(ringBefore[next], corners[next], corners[i]);
        }
      }
      ringBefore = corners;
    }
  });

  if (eye !== null) {
    for (const side of SIDES) {
      const { x, y, radius } = eye;
      const z = side * (body[3].wide + 0.0015);
      const facing: Triple = [0, 0, side];
      const [front, top, back, bottom] = [
        [x + radius, y],
        [x, y + radius],
        [x - radius, y],
        [x, y - radius],
      ].map(([ex, ey]) => corner([ex, ey, z], facing, paint.eye));
      if (side === 1) triangles.push(front, top, back, front, back, bottom);
      else triangles.push(front, back, top, front, bottom, back);
    }
  }

  const up: Triple = [0, 1, 0];
  const tailY = body[body.length - 1].y;
  const notch = corner([tail.notch, tailY, 0], up, paint.tail);
  const [leftRoot, rightRoot] = [-1, 1].map((side) =>
    corner([tail.root, tailY, side * tail.rootWide], up, paint.body),
  );
  triangles.push(leftRoot, notch, rightRoot);
  for (const side of SIDES) {
    const tip = corner([tail.tip, tailY + 0.002, side * tail.spread], up, paint.tail);
    if (side === 1) triangles.push(rightRoot, notch, tip);
    else triangles.push(leftRoot, tip, notch);
  }

  for (const side of SIDES) {
    let frontBefore = -1;
    let backBefore = -1;
    wing.forEach(({ out, front, back }, index) => {
      const share = index / (wing.length - 1);
      const edge: Triple = [
        mix(paint.wing[0], paint.wingEdge[0], share),
        mix(paint.wing[1], paint.wingEdge[1], share),
        mix(paint.wing[2], paint.wingEdge[2], share),
      ];
      const y = 0.012;
      const frontCorner = corner([front, y, side * out], [FRONT_LEANS, 1, 0], paint.wing, side);
      const backCorner = corner([back, y, side * out], [BACK_LEANS, 1, 0], edge, side);
      if (index > 0) {
        const quad = [frontBefore, backBefore, frontCorner, frontCorner, backBefore, backCorner];
        triangles.push(...(side === 1 ? quad : quad.reverse()));
      }
      frontBefore = frontCorner;
      backBefore = backCorner;
    });
  }

  const model = new BufferGeometry();
  model.setAttribute('position', new BufferAttribute(Float32Array.from(places), 3));
  model.setAttribute('normal', new BufferAttribute(Float32Array.from(normals), 3));
  model.setAttribute('color', new BufferAttribute(Float32Array.from(colours), 3));
  model.setAttribute('aWing', new BufferAttribute(Float32Array.from(wings), 1));
  model.setIndex(triangles);
  model.normalizeNormals();
  return model;
}
