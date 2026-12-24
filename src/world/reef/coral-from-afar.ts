import type { BufferGeometry } from 'three';
import { FULL_TURN, lengthOfSides, mix, type Triple } from '../../core/maths';
import { within, type Random, type RandomStreams } from '../../core/random';
import { createMouldedMesh, times, type MouldedMesh } from '../moulded-mesh';
import { finishedCoral, type Surface } from './coral-mesh';

// The corals as they are drawn some way off: by then the kinds that grow as a mound (boulders,
// cushions, cauliflowers) cannot be told apart but by their size and colour, so that all of them
// are one low lumpy shape, sized and tinted as each one is, and a whole square of the reef is
// drawn in one go for the mounds, one for the tables and one for the staghorn. (Each kind had a
// far shape of its own for each of its models: fifteen draws to a square, and every mound a
// polished ball with a dark rim, which from the air was a pebble.)

/** What a far coral's skin is like: of everything a little, for it is blurred by then. */
const MIXED: Surface = [0, 0.5, 0.5];

/** One dome of a clump: where its middle is, how wide and how high, and how light. */
interface Dome {
  x: number;
  z: number;
  radius: number;
  height: number;
  light: number;
}

/** So many corners round a dome at each of its rings, from its shoulder down to its rim. */
type DomeDetail = readonly { out: number; up: number; around: number; light: number }[];
const SHOULDERED: DomeDetail = [
  { out: 0.6, up: 0.84, around: 6, light: 0.96 },
  { out: 1, up: -0.12, around: 7, light: 0.52 },
];
const PLAIN: DomeDetail = [{ out: 1, up: -0.1, around: 6, light: 0.6 }];
/** No dome is a circle, nor level, nor of one shade: by these shares. */
const DOME_VARIES = { out: 0.16, up: 0.1, light: 0.16 };

/** Three or so domes grown into one another, of no two sizes: a coral, or several, seen from some way off. */
function clump(random: Random, domes: readonly Dome[], detail: DomeDetail): BufferGeometry {
  const mesh = createMouldedMesh();
  const varied = (share: number) => 1 + share * (random() * 2 - 1);
  for (const { x, z, radius, height, light } of domes) {
    const summit = mesh.places.length / 3;
    mesh.places.push(x, height, z);
    mesh.paint.push(...times([1.02, 1, 0.95], 1.04 * light));
    let inner = { first: summit, around: 0 };
    for (const ring of detail) {
      const first = mesh.places.length / 3;
      const turned = random() * FULL_TURN;
      for (let corner = 0; corner < ring.around; corner++) {
        const angle = turned + (corner * FULL_TURN) / ring.around;
        const across = radius * ring.out * varied(DOME_VARIES.out);
        mesh.places.push(
          x + Math.cos(angle) * across,
          height * (ring.up + DOME_VARIES.up * (random() * 2 - 1)),
          z + Math.sin(angle) * across,
        );
        const shade = ring.light * light * varied(DOME_VARIES.light);
        mesh.paint.push(...times([1.02, 1, 0.95], shade));
      }
      if (inner.around === 0) {
        for (let corner = 0; corner < ring.around; corner++) {
          mesh.triangles.push(summit, first + ((corner + 1) % ring.around), first + corner);
        }
      } else joinRings(mesh, inner, { first, around: ring.around });
      inner = { first, around: ring.around };
    }
  }
  return finishedCoral(mesh, MIXED);
}

/** Joins two rings of corners, which may be of different numbers, with a strip of triangles. */
function joinRings(
  mesh: MouldedMesh,
  inner: { first: number; around: number },
  outer: { first: number; around: number },
): void {
  let [i, o] = [0, 0];
  while (i < inner.around || o < outer.around) {
    const a = inner.first + (i % inner.around);
    const b = outer.first + (o % outer.around);
    // (whichever ring is behind goes on by one corner)
    if (o / outer.around <= i / inner.around) {
      mesh.triangles.push(a, outer.first + ((o + 1) % outer.around), b);
      o++;
    } else {
      mesh.triangles.push(a, inner.first + ((i + 1) % inner.around), b);
      i++;
    }
  }
}

const GREAT_CLUMP: readonly Dome[] = [
  { x: -0.1, z: 0.05, radius: 0.36, height: 0.42, light: 1 },
  { x: 0.24, z: 0.14, radius: 0.25, height: 0.31, light: 0.9 },
  { x: 0.08, z: -0.26, radius: 0.24, height: 0.27, light: 0.96 },
];
const SMALL_CLUMP: readonly Dome[] = [
  { x: -0.08, z: 0, radius: 0.38, height: 0.42, light: 1 },
  { x: 0.24, z: 0.12, radius: 0.25, height: 0.28, light: 0.88 },
];

/** A table: a thin ragged plate, pale at the rim, on a flaring stalk, with a smaller one over it. */
function table(random: Random): BufferGeometry {
  const mesh = createMouldedMesh();
  const plates = [
    { radius: 0.52, height: 0.3, x: 0, z: 0, around: 11 },
    { radius: 0.3, height: 0.44, x: 0.14, z: 0.1, around: 7 },
  ];
  for (const { radius, height, x, z, around } of plates) {
    const summit = mesh.places.length / 3;
    mesh.places.push(x, height * 0.94, z);
    mesh.paint.push(0.86, 0.84, 0.8);
    const rings = [
      { out: 0.78, y: height * 0.99, paint: [0.98, 0.96, 0.91] as Triple },
      { out: 1, y: height * 1.02, paint: [1.3, 1.24, 1.2] as Triple },
      { out: 0.2, y: -0.12, paint: [0.45, 0.43, 0.4] as Triple },
    ];
    const reaches = Array.from({ length: around }, () => 0.86 + 0.26 * random());
    rings.forEach(({ out, y, paint }, ring) => {
      for (let corner = 0; corner < around; corner++) {
        const angle = (corner * FULL_TURN) / around;
        const across = radius * out * (ring === 2 ? 1 : reaches[corner]);
        mesh.places.push(x + Math.cos(angle) * across, y, z + Math.sin(angle) * across);
        mesh.paint.push(...times(paint, 0.82 + 0.24 * random()));
      }
    });
    const first = summit + 1;
    for (let corner = 0; corner < around; corner++) {
      const next = (corner + 1) % around;
      mesh.triangles.push(summit, first + next, first + corner);
      for (const ring of [0, 1]) {
        const a = first + ring * around;
        const b = a + around;
        mesh.triangles.push(a + corner, a + next, b + corner, a + next, b + next, b + corner);
      }
    }
  }
  return finishedCoral(mesh, [0, 0, 2]);
}

const THICKET = {
  stems: 14,
  lengths: [0.52, 0.8] as const,
  leans: [0.1, 1.15] as const,
  /** Side branches spring from so far up a stem, and are so long. */
  sideBranches: [0.4, 0.62, 0.82],
  sideLengths: [0.15, 0.27] as const,
  /** (thicker than the near model's, or they are thinner than a dot) */
  thick: { stem: 0.042, side: 0.032 },
};

/**
 * Staghorn: the stems and side branches of the near model (branching-coral-shapes.ts), each one
 * pale-tipped spike of three sides. (As 26 fat spikes from one foot it was an agave, and turned
 * into a coral at ten paces.)
 */
function thicket(random: Random): BufferGeometry {
  const mesh = createMouldedMesh();
  const addSpike = (foot: Triple, tip: Triple, thick: number, light: number): void => {
    const first = mesh.places.length / 3;
    const turned = random() * FULL_TURN;
    for (let side = 0; side < 3; side++) {
      const round = turned + (side * FULL_TURN) / 3;
      mesh.places.push(
        foot[0] + Math.cos(round) * thick,
        foot[1],
        foot[2] + Math.sin(round) * thick,
      );
      mesh.paint.push(...times([1, 0.96, 0.92], light));
      mesh.triangles.push(first + 3, first + ((side + 1) % 3), first + side);
    }
    mesh.places.push(...tip);
    mesh.paint.push(1.25, 1.2, 1.24);
  };
  for (let stem = 0; stem < THICKET.stems; stem++) {
    const angle = stem * FULL_TURN * 0.382 + random() * 0.7;
    const outwards = Math.sqrt((stem + 0.5) / THICKET.stems);
    const lean = mix(THICKET.leans[0], THICKET.leans[1], outwards) * 0.8;
    const length = within(random, THICKET.lengths);
    const upright = length / lengthOfSides(1, lean);
    const root = 0.09 * outwards;
    const at = (share: number): Triple => {
      const out = root + upright * lean * share;
      return [Math.cos(angle) * out, upright * share - 0.05, Math.sin(angle) * out];
    };
    addSpike(at(0), at(1), THICKET.thick.stem, 0.5);
    for (const share of THICKET.sideBranches) {
      const from = at(share);
      const around = random() * FULL_TURN;
      const reach = within(random, THICKET.sideLengths) * (1.15 - 0.5 * share);
      const [outX, outZ] = [
        Math.cos(around) + Math.cos(angle) * lean * 0.4,
        Math.sin(around) + Math.sin(angle) * lean * 0.4,
      ];
      const up = 0.62 + 0.3 * share;
      const size = reach / lengthOfSides(outX, up, outZ);
      const tip: Triple = [from[0] + outX * size, from[1] + up * size, from[2] + outZ * size];
      addSpike(from, tip, THICKET.thick.side, 0.55 + 0.3 * share);
    }
  }
  return finishedCoral(mesh, [0, 0, 1]);
}

export interface CoralsFromAfar {
  mound: BufferGeometry;
  smallMound: BufferGeometry;
  table: BufferGeometry;
  thicket: BufferGeometry;
}

export function createCoralsFromAfar(randomStream: RandomStreams): CoralsFromAfar {
  return {
    mound: clump(randomStream('coral from afar, mound'), GREAT_CLUMP, SHOULDERED),
    smallMound: clump(randomStream('coral from afar, small mound'), SMALL_CLUMP, PLAIN),
    table: table(randomStream('coral from afar, table')),
    thicket: thicket(randomStream('coral from afar, staghorn')),
  };
}
