import type { BufferGeometry } from 'three';
import { mix, smoothstep, type Triple } from '../../core/maths';
import type { Random, RandomStreams } from '../../core/random';
import {
  BUSH_FURTHER,
  BUSH_NEAR,
  bushyCoral,
  CAULIFLOWER_FURTHER,
  CAULIFLOWER_NEAR,
  cauliflowerCoral,
  simpleBushyCoral,
  staghornCoral,
  STAGHORN_FROM_AFAR,
  STAGHORN_NEAR,
} from './branching-coral-shapes';
import { addBall, createMouldedMesh, lobesOver, times, type Moulded } from '../moulded-mesh';
import { finishedCoral, type Surface } from './coral-mesh';
import { lumpyField } from './painted-shapes';
import { reefConfig, type CoralKind } from './reef-config';
import { tableCoral, TABLE_FROM_AFAR, TABLE_NEAR } from './table-coral-shape';

// Each model is about a metre across at size 1.

export interface CoralShapes {
  shapes: BufferGeometry[];
  /** For a kind seen at arm's length: the finer shape of each model, for the few near the eye. */
  closeUp?: BufferGeometry[];
  /** The simpler shape of each model, for those far off. */
  fromAfar?: BufferGeometry[];
}

// What the corals' surfaces are like close to, as shares of the three patterns in their picture
// (coral-surface-picture.ts): a brain coral's winding ridges, a boulder coral's fine skin, and
// the warts of the branching, table and cauliflower corals.
const RIDGED: Surface = [1, 0, 0];
const FINE_SKINNED: Surface = [0, 1, 0];
const WARTY: Surface = [0, 0, 1];
/** A table's top is packed with branchlets, several times as far apart as warts (coral-colour.glsl). */
const BRANCHLETS: Surface = [0, 0, 2];
const SMOOTH: Surface = [0, 0, 0];
/** Old dead coral rock, pitted and crusted: a little of the skin and of the warts. */
const WEATHERED: Surface = [0, 0.35, 0.35];

// A coral head's colours, as its tint is multiplied by them: the living boulder coral of its
// sides is a khaki; its dead top is pale rock, crusted pink in patches and tufted with a
// yellow-green turf of algae in others.
const LIVING_SIDE: Triple = [1.05, 1.0, 0.82];
const DEAD_TOP: Triple = [1.12, 1.1, 1.04];
const PINK_CRUST: Triple = [1.16, 0.92, 0.98];
const ALGAL_TURF: Triple = [0.9, 0.96, 0.66];

/**
 * A head stands on the floor under its middle, and the floor is seldom level: so its sides go on
 * down below its foot in a skirt, or its downhill side hung in the water. The skirt is this
 * share of the ball below its middle, and reaches this many of the head's heights down for each
 * unit of the ball's.
 */
const HEAD_SKIRT = { downTo: -0.38, depth: 3.2 };
/** How many lobes the skin of a head's ball is cut into, and how deep the creases are, as a share of its width. */
const HEAD_LOBES = { count: 120, depth: 0.13 };

/**
 * A coral head: a great boulder coral that has grown up to the surface and can grow no higher.
 * Its sides are alive, in rounded lobes with dark creases between them; its top, which the low
 * tides kill, is flat old rock on which other corals stand. `cuts` is how finely it is cut.
 */
function coralHead(random: Random, cuts: number): BufferGeometry {
  const lumps = lumpyField(random, 3);
  const otherLumps = lumpyField(random, 3);
  const outlinePhase = lumps(1, 2, 3) * 9;
  const lobeAt = lobesOver(random, HEAD_LOBES.count);
  const livingAt = (x: number, y: number, z: number) =>
    smoothstep(0.62, 0.84, Math.hypot(x, z) + 0.12 * otherLumps(x * 4, y * 4, z * 4));

  const moulded: Moulded = (x, y, z) => {
    const isSkirt = y < 0;
    // (a corner of the skirt stands under the ball's rim)
    const out = Math.hypot(x, z);
    const across = isSkirt ? 1 : out;
    const rimX = isSkirt ? x / out : x;
    const rimZ = isSkirt ? z / out : z;
    const angle = Math.atan2(z, x);
    const outline =
      1.03 +
      0.09 * Math.sin(angle * 2 + outlinePhase) +
      0.06 * Math.sin(angle * 5 + 1.7) +
      0.07 * lumps(rimX * 3, y * 3, rimZ * 3);
    const top = Math.pow(Math.max(0, 1 - Math.pow(across, 3.5)), 0.5);
    const height = top * (0.92 + 0.08 * otherLumps(x * 4, 0, z * 4));
    const onSide = smoothstep(0.5, 0.86, across);
    const { risen, own } = lobeAt(x, y, z);
    const isLiving = livingAt(rimX, y, rimZ);
    // The foot spreads a little, so that the head runs into the sea floor.
    const foot = Math.max(0, 1 - height / 0.3);
    const swell = HEAD_LOBES.depth * (risen - 0.6 + 0.35 * own * risen);
    const reach = outline * (1 + onSide * swell + 0.08 * foot);
    const place: Triple = isSkirt
      ? [rimX * reach, y * HEAD_SKIRT.depth, rimZ * reach]
      : [x * reach, height * (1 + (0.25 + 0.75 * onSide) * swell), z * reach];

    // Light on a lobe and dark in a crease, and darker low down, out of the light.
    const side =
      mix(0.42, 1.06 + 0.1 * own, risen) *
      (0.68 + 0.32 * smoothstep(0, 0.55, isSkirt ? 0 : height));
    const crust = lumps(x * 3 + 3, y * 4, z * 3 + 1);
    const turf = otherLumps(x * 5, y * 5, z * 5);
    const rock = (0.84 + 0.2 * otherLumps(x * 9, y * 9, z * 9)) * mix(0.72, 1, risen);
    const dead = crust > 0.3 ? PINK_CRUST : turf > 0.45 ? ALGAL_TURF : DEAD_TOP;
    const paint: Triple = [
      mix(dead[0] * rock, LIVING_SIDE[0] * side, isLiving),
      mix(dead[1] * rock, LIVING_SIDE[1] * side, isLiving),
      mix(dead[2] * rock, LIVING_SIDE[2] * side, isLiving),
    ];
    return { place, paint };
  };
  const mesh = createMouldedMesh();
  addBall(mesh, cuts, HEAD_SKIRT.downTo, moulded);
  return finishedCoral(mesh, (x, _y, z) => {
    const isLiving = smoothstep(0.66, 0.9, Math.hypot(x, z));
    return [
      0,
      mix(WEATHERED[1], FINE_SKINNED[1], isLiving),
      mix(WEATHERED[2], FINE_SKINNED[2], isLiving),
    ];
  });
}

/** A piece of broken dead coral, for the rubble that lies round the foot of a head: knobbed, and worn. */
function rubbleLump(random: Random, cuts: number): BufferGeometry {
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
const BOULDERS: readonly Boulder[] = [
  { lobes: 88, creases: 0.17, height: 0.42, swellings: 0.12, surface: FINE_SKINNED },
  { lobes: 48, creases: 0.05, height: 0.38, swellings: 0.16, surface: RIDGED },
  { lobes: 46, creases: 0.19, height: 0.46, swellings: 0.24, surface: FINE_SKINNED },
];

/** Boulder and brain corals (Porites, Platygyra): a dome of rounded lobes, dark in the creases. */
function boulderCoral(random: Random, boulder: Boulder, cuts: number): BufferGeometry {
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

/** How finely each boulder is cut: near the eye, some way off, and far off or for the many small ones. */
const BOULDER_CUTS = { closeUp: 15, usual: 6, fromAfar: 2 };
const CLAM_CUTS = { usual: 7, fromAfar: 3 };
const HEAD_CUTS = { closeUp: 22, usual: 12, fromAfar: 5 };
/** And the many small mounds, cushions and lumps of rubble, near and far. */
const SMALL_CUTS = { usual: 3, fromAfar: 2 };

/** Giant clam: two fat ribbed shells a little open, the fleshy lips between them in a vivid colour. */
function giantClam(lip: Triple, cuts: number): BufferGeometry {
  const mesh = createMouldedMesh();
  addBall(mesh, cuts, -0.5, (dx, dy, dz) => {
    const [x, y, z] = [dx * 0.5, dy * 0.5, dz * 0.5];
    const rib = 1 + 0.07 * Math.sin(x * 26);
    const place: Triple = [x * 1.25, y * 0.62 * rib + 0.12, z * 0.8 * rib];
    // How far from the wavy slit along the top, in widths of the slit, which opens upwards.
    const fromSlit =
      Math.abs(place[2] - 0.05 * Math.sin(place[0] * 16)) / (0.05 + 0.1 * Math.max(0, place[1]));
    if (place[1] > 0.2 && fromSlit < 1.3) return { place, paint: times(lip, 1.2 - 0.5 * fromSlit) };
    return { place, paint: times([1, 1, 1], 0.75 + 0.3 * Math.sin(place[0] * 26)) };
  });
  return finishedCoral(mesh, SMOOTH);
}

/**
 * Every coral model. Each has a stream of chance of its own, by its name, so that a model's finer
 * and simpler shapes are the same coral, and changing one changes no other.
 */
export function createCoralShapes(randomStream: RandomStreams): Record<CoralKind, CoralShapes> {
  const { kinds, clamLips } = reefConfig;
  const models = (
    kind: CoralKind,
    make: (random: Random, index: number) => BufferGeometry,
  ): BufferGeometry[] =>
    Array.from({ length: kinds[kind].shapes }, (_, index) =>
      make(randomStream(`coral shape ${kind} ${index}`), index),
    );
  const boulders = (cuts: number) =>
    models('brain', (random, index) =>
      boulderCoral(random, BOULDERS[index % BOULDERS.length], cuts),
    );

  const smallBoulders = (cuts: number) =>
    models('smallBrain', (random, index) =>
      boulderCoral(random, BOULDERS[(index + 1) % BOULDERS.length], cuts),
    );

  return {
    head: {
      closeUp: models('head', (random) => coralHead(random, HEAD_CUTS.closeUp)),
      shapes: models('head', (random) => coralHead(random, HEAD_CUTS.usual)),
      fromAfar: models('head', (random) => coralHead(random, HEAD_CUTS.fromAfar)),
    },
    rubble: {
      shapes: models('rubble', (random) => rubbleLump(random, SMALL_CUTS.usual)),
      fromAfar: models('rubble', (random) => rubbleLump(random, SMALL_CUTS.fromAfar)),
    },
    brain: {
      closeUp: boulders(BOULDER_CUTS.closeUp),
      shapes: boulders(BOULDER_CUTS.usual),
      fromAfar: boulders(BOULDER_CUTS.fromAfar),
    },
    bush: {
      closeUp: models('bush', (random) => bushyCoral(random, WARTY, BUSH_NEAR)),
      shapes: models('bush', (random) => bushyCoral(random, WARTY, BUSH_FURTHER)),
      fromAfar: models('bush', (random) => simpleBushyCoral(random, WARTY, SMALL_CUTS.fromAfar)),
    },
    stag: {
      shapes: models('stag', (random) => staghornCoral(random, WARTY, STAGHORN_NEAR)),
      fromAfar: models('stag', (random) => staghornCoral(random, WARTY, STAGHORN_FROM_AFAR)),
    },
    // (of one plate, of two and of three)
    table: {
      shapes: models('table', (random, index) =>
        tableCoral(random, index + 1, BRANCHLETS, TABLE_NEAR),
      ),
      fromAfar: models('table', (random, index) =>
        tableCoral(random, index + 1, BRANCHLETS, TABLE_FROM_AFAR),
      ),
    },
    knob: {
      closeUp: models('knob', (random) => cauliflowerCoral(random, WARTY, CAULIFLOWER_NEAR)),
      shapes: models('knob', (random) => cauliflowerCoral(random, WARTY, CAULIFLOWER_FURTHER)),
      fromAfar: models('knob', (random) => simpleBushyCoral(random, WARTY, SMALL_CUTS.fromAfar)),
    },
    smallKnob: {
      shapes: models('smallKnob', (random) => simpleBushyCoral(random, WARTY, SMALL_CUTS.usual)),
      fromAfar: models('smallKnob', (random) =>
        simpleBushyCoral(random, WARTY, SMALL_CUTS.fromAfar),
      ),
    },
    smallBrain: {
      shapes: smallBoulders(SMALL_CUTS.usual),
      fromAfar: smallBoulders(SMALL_CUTS.fromAfar),
    },
    clam: {
      shapes: clamLips.map((lip) => giantClam(lip, CLAM_CUTS.usual)),
      fromAfar: clamLips.map((lip) => giantClam(lip, CLAM_CUTS.fromAfar)),
    },
  };
}
