import { BufferAttribute, BufferGeometry, Vector3 } from 'three';
import { FULL_TURN, lengthOfSides, smoothstep, type Triple } from '../core/maths';
import type { Random } from '../core/random';

// What the corals and the crabs are built with: a mesh added to corner by corner, whose triangles
// share their corners, so that a thing is round to the light and a corner is worked out once. It
// is added to in two ways: branches, laid along a path and rounded at the tip; and balls of even
// triangles, each corner of them moved and painted by a rule.

export interface MouldedMesh {
  places: number[];
  paint: number[];
  triangles: number[];
}

export function createMouldedMesh(): MouldedMesh {
  return { places: [], paint: [], triangles: [] };
}

function addCorner(mesh: MouldedMesh, place: Triple, paint: Triple): number {
  mesh.places.push(...place);
  mesh.paint.push(...paint);
  return mesh.places.length / 3 - 1;
}

/** The finished model, painted, and round to the light. */
export function finishedMesh(mesh: MouldedMesh): BufferGeometry {
  const model = new BufferGeometry();
  model.setAttribute('position', new BufferAttribute(Float32Array.from(mesh.places), 3));
  model.setAttribute('color', new BufferAttribute(Float32Array.from(mesh.paint), 3));
  model.setIndex(new BufferAttribute(Uint16Array.from(mesh.triangles), 1));
  model.computeVertexNormals();
  return model;
}

/** A place along a branch: where it is, how thick the branch is there, and its paint. */
export interface BranchStop {
  at: Triple;
  radius: number;
  paint: Triple;
  /** How many times wider than round it is there, along the branch's `broadside`, and as much thinner across. Round if left out. */
  flattened?: number;
}

const along = new Vector3();
const across = new Vector3();
const beside = new Vector3();

/**
 * Lays a branch through its stops, of so many sides, and rounds it off past the last of them by
 * `tipLength` radii, to a point of `tipPaint` if it has one of its own. Its foot is left open: it
 * stands in something. A blade, flatter than round, is widest along `broadside`.
 */
export function addBranch(
  mesh: MouldedMesh,
  stops: readonly BranchStop[],
  sides: number,
  tipLength: number,
  tipPaint?: Triple,
  broadside?: Triple,
): void {
  let ringBefore = -1;
  stops.forEach(({ at, radius, paint, flattened = 1 }, index) => {
    const from = stops[Math.max(0, index - 1)].at;
    const to = stops[Math.min(stops.length - 1, index + 1)].at;
    along.set(to[0] - from[0], to[1] - from[1], to[2] - from[2]).normalize();
    // (the same way across at every stop, squared to the branch there, so that it does not twist)
    if (index === 0) {
      if (broadside !== undefined) across.set(...broadside);
      else across.set(Math.abs(along.y) > 0.9 ? 1 : 0, Math.abs(along.y) > 0.9 ? 0 : 1, 0);
    }
    across.addScaledVector(along, -across.dot(along)).normalize();
    beside.crossVectors(along, across);
    const ring = mesh.places.length / 3;
    for (let side = 0; side < sides; side++) {
      const angle = (side * FULL_TURN) / sides;
      const c = Math.cos(angle) * radius * flattened;
      const s = (Math.sin(angle) * radius) / flattened;
      addCorner(
        mesh,
        [
          at[0] + across.x * c + beside.x * s,
          at[1] + across.y * c + beside.y * s,
          at[2] + across.z * c + beside.z * s,
        ],
        paint,
      );
    }
    if (ringBefore >= 0) {
      for (let side = 0; side < sides; side++) {
        const next = (side + 1) % sides;
        mesh.triangles.push(ringBefore + side, ringBefore + next, ring + side);
        mesh.triangles.push(ring + side, ringBefore + next, ring + next);
      }
    }
    ringBefore = ring;
  });

  const { at, radius, paint } = stops[stops.length - 1];
  const reach = radius * tipLength;
  const tip = addCorner(
    mesh,
    [at[0] + along.x * reach, at[1] + along.y * reach, at[2] + along.z * reach],
    tipPaint ?? paint,
  );
  for (let side = 0; side < sides; side++) {
    mesh.triangles.push(ringBefore + side, ringBefore + ((side + 1) % sides), tip);
  }
}

// The corners of a solid of twenty even triangles, and its faces.
const GOLDEN = (1 + Math.sqrt(5)) / 2;
const TWENTY_SIDED = {
  corners: [
    [-1, GOLDEN, 0],
    [1, GOLDEN, 0],
    [-1, -GOLDEN, 0],
    [1, -GOLDEN, 0],
    [0, -1, GOLDEN],
    [0, 1, GOLDEN],
    [0, -1, -GOLDEN],
    [0, 1, -GOLDEN],
    [GOLDEN, 0, -1],
    [GOLDEN, 0, 1],
    [-GOLDEN, 0, -1],
    [-GOLDEN, 0, 1],
  ] as readonly Triple[],
  faces: [
    [0, 11, 5],
    [0, 5, 1],
    [0, 1, 7],
    [0, 7, 10],
    [0, 10, 11],
    [1, 5, 9],
    [5, 11, 4],
    [11, 10, 2],
    [10, 7, 6],
    [7, 1, 8],
    [3, 9, 4],
    [3, 4, 2],
    [3, 2, 6],
    [3, 6, 8],
    [3, 8, 9],
    [4, 9, 5],
    [2, 4, 11],
    [6, 2, 10],
    [8, 6, 7],
    [9, 8, 1],
  ] as readonly Triple[],
};

/** Where a corner of a ball goes, given which way it lies from the ball's middle, and its paint. */
export type Moulded = (x: number, y: number, z: number) => { place: Triple; paint: Triple };

/**
 * Adds a ball of even triangles, each side of its twenty faces cut in `cuts`, with every corner
 * moved and painted. Nothing is laid below `downTo` (the height of its lowest corners on a ball
 * of radius 1): what stands on the floor needs no underside. (Of even triangles, and not of rings
 * and slices: those crowd at the top, where a coral is looked at most.)
 */
export function addBall(mesh: MouldedMesh, cuts: number, downTo: number, moulded: Moulded): void {
  const cornerAt = new Map<string, number>();
  const heights = new Map<number, number>();
  const cornerFor = (x: number, y: number, z: number): number => {
    const length = lengthOfSides(x, y, z);
    // (what lies lower is brought up to the lowest it goes, so that its edge is even)
    const dy = Math.max(downTo, y / length);
    const out = Math.sqrt(1 - dy * dy) / (lengthOfSides(x, z) || 1);
    const [dx, dz] = [x * out, z * out];
    const key = `${dx.toFixed(4)},${dy.toFixed(4)},${dz.toFixed(4)}`;
    const known = cornerAt.get(key);
    if (known !== undefined) return known;
    const { place, paint } = moulded(dx, dy, dz);
    const corner = addCorner(mesh, place, paint);
    cornerAt.set(key, corner);
    heights.set(corner, dy);
    return corner;
  };
  for (const [a, b, c] of TWENTY_SIDED.faces) {
    const [first, second, third] = [a, b, c].map((corner) => TWENTY_SIDED.corners[corner]);
    // (each corner of a face is a corner of up to six triangles, and is looked up once)
    const ofFace = new Int32Array((cuts + 1) * (cuts + 1)).fill(-1);
    const at = (i: number, j: number): number => {
      const known = ofFace[i * (cuts + 1) + j];
      if (known >= 0) return known;
      const k = cuts - i - j;
      return (ofFace[i * (cuts + 1) + j] = cornerFor(
        first[0] * k + second[0] * i + third[0] * j,
        first[1] * k + second[1] * i + third[1] * j,
        first[2] * k + second[2] * i + third[2] * j,
      ));
    };
    const add = (...corners: [number, number, number]) => {
      if (corners.every((corner) => (heights.get(corner) ?? 0) <= downTo)) return;
      mesh.triangles.push(...corners);
    };
    for (let i = 0; i < cuts; i++) {
      for (let j = 0; j < cuts - i; j++) {
        add(at(i, j), at(i + 1, j), at(i, j + 1));
        if (i + j < cuts - 1) add(at(i + 1, j), at(i + 1, j + 1), at(i, j + 1));
      }
    }
  }
}

/** Ways spread evenly over a ball, each knocked a little out of its place by chance. */
export function waysAllRound(random: Random, count: number, knockedBy: number): Triple[] {
  const goldenAngle = FULL_TURN / (GOLDEN * GOLDEN);
  const spacing = Math.sqrt((2 * FULL_TURN) / count);
  return Array.from({ length: count }, (_, i): Triple => {
    const y = 1 - (2 * (i + 0.5)) / count;
    const out = Math.sqrt(1 - y * y);
    const angle = i * goldenAngle;
    const knock = () => (random() - 0.5) * 2 * knockedBy * spacing;
    const [x2, y2, z2] = [
      Math.cos(angle) * out + knock(),
      y + knock(),
      Math.sin(angle) * out + knock(),
    ];
    const length = lengthOfSides(x2, y2, z2);
    return [x2 / length, y2 / length, z2 / length];
  });
}

export interface Lobe {
  /** 0 in the crease between two lobes, 1 at the top of one: round, and steepest at the crease. */
  risen: number;
  /** A number from -1 to 1 of this lobe's own. */
  own: number;
}

/** How far up a lobe's side, as a share of the way from one lobe to the next, its top begins. */
const LOBES_TOP_FROM = 0.42;
/** How far a lobe's own middle is from its furthest crease, in the same measure, and how far it falls by there. */
const LOBES_REACH = 0.7;
const FALL_FROM_TOP = 0.45;

/**
 * The skin of a ball cut up into so many lobes, as a boulder coral's is: each part of it belongs
 * to the lobe it lies nearest to, and where two are as near there is a crease.
 */
export function lobesOver(
  random: Random,
  count: number,
): (x: number, y: number, z: number) => Lobe {
  const middles = waysAllRound(random, count, 0.32);
  const owns = middles.map(() => random() * 2 - 1);
  const spacing = Math.sqrt((2 * FULL_TURN) / count);
  return (x, y, z) => {
    let nearest = Infinity;
    let next = Infinity;
    let which = 0;
    for (let i = 0; i < middles.length; i++) {
      const [mx, my, mz] = middles[i];
      const away = Math.sqrt((x - mx) ** 2 + (y - my) ** 2 + (z - mz) ** 2);
      if (away < nearest) {
        next = nearest;
        nearest = away;
        which = i;
      } else if (away < next) next = away;
    }
    const fromMiddle = nearest / (LOBES_REACH * spacing);
    return {
      risen:
        smoothstep(0, LOBES_TOP_FROM, (next - nearest) / spacing) *
        (1 - FALL_FROM_TOP * Math.min(1, fromMiddle * fromMiddle)),
      own: owns[which],
    };
  };
}

export function times(paint: Triple, by: number): Triple {
  return [paint[0] * by, paint[1] * by, paint[2] * by];
}
