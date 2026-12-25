import { lengthOfSides, mix, smoothstep } from '../../core/maths';
import { createGroundNoise } from '../ground-noise';
import type { GroundHeight, Point } from '../landmarks';
import type { CoverPattern } from '../reef/coral-cover';
import type { CoralHead, ReefZones } from '../reef/reef-layout';
import { valueNoise } from '../rocks/rock-noise';
import { worldConfig } from '../world-config';
import { seaPlantsConfig } from './sea-plants-config';

// Where the turtle grass has its beds. The grass is placed by this, and the ground is painted by
// it (reef-map.ts writes it into the reef's map): a bed keeps its sand, so that no grass stands on
// bare rock, and far off, where a leaf is finer than a dot, it is a darker patch of the floor.

export interface GrassBeds {
  /** The squares of the map with any of it, by the corner nearest north-west, and how wide each is. */
  squares: readonly Point[];
  side: number;
  /** How thick a bed is at a place, 0 to 1, as the reef's map has it. */
  thickness: (x: number, z: number) => number;
  /** Whether the grass could stand at a place, bed or none, 0 to 1: on sand, at its depth, and clear of the corals. */
  roomFor: (x: number, z: number) => number;
  /**
   * How thickly leaves stand there, 0 to 1: as the ground is drawn, which parts a bed into clumps and hollows. Where it
   * cannot be over `least` it is 0, and not worked out.
   */
  leaves: (x: number, z: number, least: number) => number;
}

export interface GrassBedsDependencies {
  groundHeight: GroundHeight;
  zones: ReefZones;
  cover: CoverPattern;
  heads: readonly CoralHead[];
}

const { beds, square: side, reach, clearOfHeads } = seaPlantsConfig;
/** Its edge towards deeper and shallower water comes in over so much of depth (m). */
const DEPTH_EDGE = 0.35;

const isByHead = (head: CoralHead, x: number, z: number) =>
  lengthOfSides(x - head.x, z - head.z) < head.radius * clearOfHeads;

/** The beds' own pattern: broad patches with ragged edges, and holes and tongues in those. */
function pattern(x: number, z: number): number {
  const noise = (across: number, seed: number) =>
    valueNoise(x / across + 7.3, seed * 0.41, z / across - 3.1, seed);
  const { broad, ragged, fine } = beds.patches;
  const together = 0.58 * noise(broad, 51) + 0.27 * noise(ragged, 52) + 0.15 * noise(fine, 53);
  return smoothstep(beds.grows[0], beds.grows[1], together);
}

/** The ground's noise, read as the ground's shader reads it: smoothed between the picture's dots, and repeating. */
function createNoiseReader(): (x: number, z: number) => number {
  const { data, width } = createGroundNoise().image;
  const { dotsACell } = worldConfig.groundNoise;
  const dotAt = (column: number, row: number) =>
    data[(((row % width) + width) % width) * width + (((column % width) + width) % width)] / 255;
  return (x, z) => {
    const across = x * dotsACell - 0.5;
    const down = z * dotsACell - 0.5;
    const [column, row] = [Math.floor(across), Math.floor(down)];
    const [toNext, toFar] = [across - column, down - row];
    const near = mix(dotAt(column, row), dotAt(column + 1, row), toNext);
    const far = mix(dotAt(column, row + 1), dotAt(column + 1, row + 1), toNext);
    return mix(near, far, toFar);
  };
}

export function createGrassBeds(dependencies: GrassBedsDependencies): GrassBeds {
  const { groundHeight, zones, cover, heads } = dependencies;
  const [deepest, shallowest] = beds.depths;
  const noise = createNoiseReader();

  function thickness(x: number, z: number): number {
    const grows = pattern(x, z);
    return grows === 0 ? 0 : grows * roomFor(x, z);
  }

  function roomFor(x: number, z: number): number {
    const floor = groundHeight(x, z);
    const inDepth =
      smoothstep(deepest, deepest + DEPTH_EDGE, floor) *
      (1 - smoothstep(shallowest - DEPTH_EDGE, shallowest, floor));
    if (inDepth === 0) return 0;
    const isLagoon = zones.alongTheReef(x, z) < 0;
    if (cover.thickness(x, z, isLagoon) > 0) return 0;
    const onRock = isLagoon ? 0 : smoothstep(0.05, 0.3, zones.reefHighGround(x, z));
    let clear = 1;
    for (const head of heads) {
      const out = lengthOfSides(x - head.x, z - head.z) / head.radius;
      if (out < clearOfHeads + 0.3) {
        clear = Math.min(clear, smoothstep(clearOfHeads, clearOfHeads + 0.3, out));
      }
    }
    return inDepth * (1 - onRock) * clear;
  }

  // (terrain-colour.glsl's lines for turtle grass, but for the finest fray of its edge)
  function leaves(x: number, z: number, least: number): number {
    const stretches = noise(x * 0.37 + 14, z * 0.37 + 14) - 0.5;
    const clumps = noise(x * 1.1 + 77, z * 1.1 + 77) - 0.5;
    const tufts = noise(x * 3.1 + 31, z * 3.1 + 31) - 0.5;
    const parted = 1.8 * stretches + 1.5 * clumps + tufts - 0.5;
    if (smoothstep(0.05, 0.4, 0.9 + parted) <= least) return 0;
    const strayX = 4 * stretches + 1.6 * clumps;
    const strayZ = 4 * (noise(z * 0.37 + 52, x * 0.37 + 52) - 0.5) + 1.6 * tufts;
    // (what the bed's pattern alone rules out, before what costs more to ask)
    const grows = pattern(x + strayX, z + strayZ);
    if (grows === 0 || smoothstep(0.05, 0.4, 0.9 * grows + parted) <= least) return 0;
    if (heads.some((head) => isByHead(head, x, z))) return 0;
    const bedHere = grows * roomFor(x + strayX, z + strayZ);
    return bedHere === 0 ? 0 : smoothstep(0.05, 0.4, 0.9 * bedHere + parted);
  }

  const squares: Point[] = [];
  const STEPS = 4;
  for (let x = -reach; x < reach; x += side) {
    for (let z = -reach; z < reach; z += side) {
      const floor = groundHeight(x + side / 2, z + side / 2);
      if (floor > shallowest + 0.6 || floor < deepest - 1) continue;
      let hasAny = false;
      for (let step = 0; step < STEPS * STEPS && !hasAny; step++) {
        const [column, row] = [step % STEPS, Math.floor(step / STEPS)];
        const at = (index: number) => ((index + 0.5) / STEPS) * side;
        hasAny = thickness(x + at(column), z + at(row)) > 0;
      }
      if (hasAny) squares.push({ x, z });
    }
  }
  return { squares, side, thickness, roomFor, leaves };
}
