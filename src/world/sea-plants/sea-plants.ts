import { Color, InstancedMesh, Matrix4, Quaternion, Vector3, type Material } from 'three';
import { FULL_TURN, lengthOfSides, mix, smoothstep } from '../../core/maths';
import { within, type Random, type RandomStreams } from '../../core/random';
import type { SeaReach } from '../../sea/sea-reach';
import type { InstanceCells } from '../instance-cells';
import type { GroundHeight, Point } from '../landmarks';
import type { CoverPattern } from '../reef/coral-cover';
import type { StandingHeight } from '../reef/reef-footing';
import type { CoralHead, ReefZones } from '../reef/reef-layout';
import { reefConfig } from '../reef/reef-config';
import { valueNoise } from '../rocks/rock-noise';
import type { IsInRock } from '../rocks/rocks';
import type { GrassBeds } from './grass-beds';
import { createSeaPlantShapes } from './sea-plant-shapes';
import {
  SEA_PLANT_KINDS,
  seaPlantsConfig,
  type Patches,
  type SeaPlantKind,
} from './sea-plants-config';

// What grows under the sea and is no animal: turtle grass in patches on the sand of the shallows,
// and by the corals and round the heads' feet the chalky seaweed Halimeda, sea grapes, and on the
// shallow rock the golden-brown weeds (docs/REEF.md). Each kind is one model drawn many times.

export interface SeaPlantsDependencies {
  randomStream: RandomStreams;
  groundHeight: GroundHeight;
  /** The floor as its triangles are drawn, which the plants stand on. */
  floorAsDrawn: StandingHeight;
  zones: ReefZones;
  /** Where the corals grow. */
  cover: CoverPattern;
  heads: readonly CoralHead[];
  /** Every coral but the heads, by its size (how wide it is, m): no plant grows through one. */
  corals: readonly (Point & { size: number })[];
  /** Where the turtle grass grows. */
  beds: GrassBeds;
  isInRock: IsInRock;
  seaReach: SeaReach;
  instanceCells: InstanceCells;
  /** What they are drawn with: the coral's, swaying (reef-material.ts). */
  material: Material;
}

interface Spot extends Point {
  floor: number;
  /** How thickly its kind stands there, 0 to 1. */
  thick: number;
}

/** The tallest of them stands no higher over the floor than this (m). */
const TALLEST = 0.3;
/** How far from its foot a plant reaches. */
const REACH = 0.6;
const UP = new Vector3(0, 1, 0);

export function addSeaPlants(dependencies: SeaPlantsDependencies): void {
  const { randomStream, instanceCells, material, beds } = dependencies;
  const shapes = createSeaPlantShapes(randomStream);
  const squares = findSquares(dependencies);
  const isUnderCoral = createUnderCoral(dependencies.corals);
  SEA_PLANT_KINDS.forEach((kind, which) => {
    const random = randomStream(`sea plants ${kind}`);
    const { ground, thickest } = seaPlantsConfig.kinds[kind];
    const spots =
      ground === 'beds'
        ? scatter(
            dependencies,
            beds.squares,
            beds.side,
            thickest,
            isUnderCoral,
            random,
            ({ x, z }, _, least) => {
              const [aside, along] = [random() + random() - 1, random() + random() - 1];
              const by = seaPlantsConfig.beds.frayedBy;
              const leaves = beds.leaves(x + by * aside, z + by * along, least);
              return leaves <= least || beds.roomFor(x, z) <= least ? 0 : leaves;
            },
          )
        : scatter(
            dependencies,
            squares,
            seaPlantsConfig.square,
            thickest,
            isUnderCoral,
            random,
            byCorals(dependencies, ground.byCorals, which),
          );
    if (spots.length === 0) return;
    const { shape, simpler } = shapes[kind];
    const { shownWithin, shareFromAboveSea, simplerBeyond, drawnInSquares } =
      seaPlantsConfig.kinds[kind];
    const mesh = new InstancedMesh(shape, material, spots.length);
    mesh.name = `sea plant ${kind}`;
    turnAndTint(mesh, kind, spots, random);
    instanceCells.split(mesh, {
      kind: 'coral',
      reach: REACH,
      cellSize: drawnInSquares,
      shownWithin,
      shareFromAboveSea,
      simpler:
        simpler === undefined || simplerBeyond === null
          ? null
          : { shape: simpler, beyond: simplerBeyond, cellSize: drawnInSquares },
    });
  });
}

interface Square extends Point {
  isLagoon: boolean;
  heads: readonly CoralHead[];
}

/** The squares of the map with a floor that any of those by the corals grows at, and the heads that stand near each. */
function findSquares({ groundHeight, zones, heads }: SeaPlantsDependencies): Square[] {
  const { square, reach, byAHead } = seaPlantsConfig;
  const depths = SEA_PLANT_KINDS.flatMap((kind) => {
    const { ground } = seaPlantsConfig.kinds[kind];
    return ground === 'beds' ? [] : [...ground.byCorals.depths];
  });
  const [deepest, shallowest] = [Math.min(...depths), Math.max(...depths)];
  const squares: Square[] = [];
  for (let x = -reach; x < reach; x += square) {
    for (let z = -reach; z < reach; z += square) {
      const middle = { x: x + square / 2, z: z + square / 2 };
      const floor = groundHeight(middle.x, middle.z);
      if (floor > shallowest + 0.6 || floor < deepest - 1.5) continue;
      squares.push({
        x,
        z,
        isLagoon: zones.alongTheReef(middle.x, middle.z) < 0,
        heads: heads.filter(
          (head) =>
            lengthOfSides(head.x - middle.x, head.z - middle.z) < head.radius * byAHead + square,
        ),
      });
    }
  }
  return squares;
}

type IsUnderCoral = (place: Point) => boolean;

/** Whether a coral stands over a place, the corals sorted into squares of the map to be asked quickly. */
function createUnderCoral(corals: SeaPlantsDependencies['corals']): IsUnderCoral {
  const SQUARE = 2;
  /** (to where a coral is widest, less a little: a plant may grow against one) */
  const REACHES = 0.45;
  const over = new Map<string, (Point & { size: number })[]>();
  const squareOf = (value: number) => Math.floor(value / SQUARE);
  for (const coral of corals) {
    const reach = coral.size * REACHES;
    for (let column = squareOf(coral.x - reach); column <= squareOf(coral.x + reach); column++) {
      for (let row = squareOf(coral.z - reach); row <= squareOf(coral.z + reach); row++) {
        const key = `${column},${row}`;
        const here = over.get(key);
        if (here === undefined) over.set(key, [coral]);
        else here.push(coral);
      }
    }
  }
  return ({ x, z }) =>
    (over.get(`${squareOf(x)},${squareOf(z)}`) ?? []).some(
      (coral) => lengthOfSides(coral.x - x, coral.z - z) < coral.size * REACHES,
    );
}

/** How thickly a kind stands at a place, 0 to 1. Where it cannot be over `least` it is 0, and not worked out. */
type Thickness<Square> = (place: Point, square: Square, least: number) => number;

/** A kind that grows by the corals: in patches by a pattern of its own. */
function byCorals(
  { groundHeight, zones, cover }: SeaPlantsDependencies,
  { depths, across, grows }: Patches,
  which: number,
): Thickness<Square> {
  const { clearOfHeads, byAHead } = seaPlantsConfig;
  return (place, { isLagoon, heads }, least) => {
    const { x, z } = place;
    const pattern = smoothstep(
      grows[0],
      grows[1],
      0.66 * valueNoise(x / across + 7.3, which + 0.5, z / across - 3.1, 50 + which) +
        0.34 * valueNoise(x / 2.3, which + 0.5, z / 2.3, 60 + which),
    );
    if (pattern <= least) return 0;
    const floor = groundHeight(x, z);
    if (floor < depths[0] || floor > depths[1]) return 0;
    const outFrom = heads.map((head) => lengthOfSides(x - head.x, z - head.z) / head.radius);
    if (outFrom.some((out) => out < clearOfHeads)) return 0;
    if (outFrom.some((out) => out < byAHead)) return pattern;
    // (between the corals and at the edges of their patches, not under the thickest of them)
    const corals = cover.thickness(x, z, isLagoon);
    const between = smoothstep(0, 0.2, corals) * (1 - smoothstep(0.75, 1, corals));
    if (isLagoon) return pattern * between;
    return pattern * zones.reefHighGround(x, z) * Math.max(0.35, between);
  };
}

/** Spots for a kind, square by square: so many tried for in a square metre, and kept as thickly as it grows. */
function scatter<Square extends Point>(
  { groundHeight, floorAsDrawn, isInRock, seaReach }: SeaPlantsDependencies,
  squares: readonly Square[],
  side: number,
  tries: number,
  isUnderCoral: IsUnderCoral,
  random: Random,
  thickness: Thickness<Square>,
): Spot[] {
  const spots: Spot[] = [];
  for (const square of squares) {
    const count = Math.floor(tries * side * side + random());
    for (let tried = 0; tried < count; tried++) {
      const place = { x: square.x + random() * side, z: square.z + random() * side };
      const wanted = random();
      const thick = thickness(place, square, wanted);
      if (wanted >= thick) continue;
      const drawn = floorAsDrawn(place.x, place.z);
      const floor = Number.isFinite(drawn) ? drawn : groundHeight(place.x, place.z);
      // (all of it always under water: what is not is drawn twice while the eye is above)
      if (floor + TALLEST > -seaReach.alwaysUnder(place.x, place.z)) continue;
      if (isInRock(place.x, place.z, seaPlantsConfig.clearOfRocks) || isUnderCoral(place)) continue;
      spots.push({ ...place, floor, thick });
    }
  }
  return spots;
}

function turnAndTint(
  mesh: InstancedMesh,
  kind: SeaPlantKind,
  spots: readonly Spot[],
  random: Random,
): void {
  const { sizes, tints } = seaPlantsConfig.kinds[kind];
  const { outOfWater } = reefConfig;
  const matrix = new Matrix4();
  const turn = new Quaternion();
  const colour = new Color();
  const smallest = kind === 'seagrass' ? seaPlantsConfig.beds.smallestAtEdge : 1;
  spots.forEach(({ x, z, floor, thick }, index) => {
    const size = within(random, sizes) * mix(smallest, 1, thick);
    turn.setFromAxisAngle(UP, random() * FULL_TURN);
    matrix.compose(new Vector3(x, floor, z), turn, new Vector3(size, size, size));
    mesh.setMatrixAt(index, matrix);
    const tint = tints[Math.floor(random() * tints.length)];
    const brightness = 0.85 + random() * 0.3;
    colour.setRGB(
      tint[0] * brightness * outOfWater[0],
      tint[1] * brightness * outOfWater[1],
      tint[2] * brightness * outOfWater[2],
    );
    mesh.setColorAt(index, colour);
  });
}
