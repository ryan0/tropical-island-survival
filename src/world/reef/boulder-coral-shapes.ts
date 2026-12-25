import type { BufferGeometry } from 'three';
import { mix, smoothstep } from '../../core/maths';
import type { Random } from '../../core/random';
import { times } from '../../core/triples';
import { lobesOver } from '../lobes';
import { addBall, createMouldedMesh } from '../moulded-mesh';
import { finishedCoral, FINE_SKINNED, RIDGED, WEATHERED, type Surface } from './coral-mesh';
import { lumpyField } from './lumpy-field';

// The corals that grow as a lump: boulder and brain corals, great and small, and the broken dead
// pieces of them that lie about.

/** What one boulder or brain coral is like. */
interface Boulder {
  lobes: number;
  /** How deep the creases between its lobes are, as a share of its width. */
  creases: number;
  height: number;
  /** How far it departs from a plain dome, in broad swellings. */
  swellings: number;
  surface: Surface;
}

// (a dome of close-set lobes; a brain coral, near smooth; a taller one of big knobs)
export const BOULDERS: readonly Boulder[] = [
  { lobes: 88, creases: 0.17, height: 0.42, swellings: 0.12, surface: FINE_SKINNED },
  { lobes: 48, creases: 0.05, height: 0.38, swellings: 0.16, surface: RIDGED },
  { lobes: 46, creases: 0.19, height: 0.46, swellings: 0.24, surface: FINE_SKINNED },
];

/** The small ones, of fewer lobes: a small coral's are as wide as a great one's. */
export const SMALL_BOULDERS: readonly Boulder[] = [
  { lobes: 14, creases: 0.05, height: 0.4, swellings: 0.18, surface: RIDGED },
  { lobes: 26, creases: 0.15, height: 0.44, swellings: 0.2, surface: FINE_SKINNED },
];

/** Boulder and brain corals (Porites, Platygyra): a dome of rounded lobes, dark in the creases. */
export function boulderCoral(random: Random, boulder: Boulder, cuts: number): BufferGeometry {
  const lumps = lumpyField(random, 3);
  const lobeAt = lobesOver(random, boulder.lobes);
  const mesh = createMouldedMesh();
  addBall(mesh, cuts, -0.3, (x, y, z) => {
    const { risen, own } = lobeAt(x, y, z);
    const swollen = 1 + boulder.swellings * lumps(x * 1.6, y * 1.6, z * 1.6);
    const k = swollen * (1 + boulder.creases * (risen - 0.7 + 0.4 * own * risen));
    // (it is drawn in at its foot, where the sand scours it)
    const waist = y < 0.12 ? 0.94 + 0.5 * Math.min(0.12, Math.max(-0.1, y)) : 1;
    const lit = 0.66 + 0.4 * smoothstep(-0.2, 0.75, y);
    return {
      place: [x * 0.5 * k * waist, y * boulder.height * k, z * 0.5 * k * waist],
      paint: times([1.02, 1, 0.94], mix(0.4, 1.1 + 0.08 * own, risen) * lit),
    };
  });
  return finishedCoral(mesh, boulder.surface);
}

/** A piece of broken dead coral, for the rubble that lies round the foot of a head: knobbed, and worn. */
export function rubbleLump(random: Random, cuts: number): BufferGeometry {
  const lumps = lumpyField(random, 3);
  const lobeAt = lobesOver(random, 16);
  const mesh = createMouldedMesh();
  addBall(mesh, cuts, -0.45, (x, y, z) => {
    const { risen, own } = lobeAt(x, y, z);
    const k = 0.5 * (0.78 + 0.24 * risen + 0.1 * own + 0.2 * lumps(x * 2, y * 2, z * 2));
    return {
      place: [x * k, y * k * 0.72, z * k],
      paint: times([1, 0.99, 0.95], mix(0.55, 1.02, risen) * (0.82 + 0.3 * y)),
    };
  });
  return finishedCoral(mesh, WEATHERED);
}
