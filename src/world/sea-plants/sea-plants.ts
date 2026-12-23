import { Color, InstancedMesh, Matrix4, Quaternion, Vector3, type Material } from 'three';
import { FULL_TURN, smoothstep } from '../../core/maths';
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
import { createSeaPlantShapes } from './sea-plant-shapes';
import { SEA_PLANT_KINDS, seaPlantsConfig, type SeaPlantKind } from './sea-plants-config';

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
  isInRock: IsInRock;
  seaReach: SeaReach;
  instanceCells: InstanceCells;
  /** What they are drawn with: the coral's, swaying (reef-material.ts). */
  material: Material;
}

interface Spot extends Point {
  floor: number;
}

/** The tallest of them stands no higher over the floor than this (m). */
const TALLEST = 0.3;
/** How far from its foot a plant reaches. */
const REACH = 0.6;
const UP = new Vector3(0, 1, 0);

export function addSeaPlants(dependencies: SeaPlantsDependencies): void {
  const { randomStream, instanceCells, material } = dependencies;
  const shapes = createSeaPlantShapes(randomStream);
  const squares = findSquares(dependencies);
  const isUnderCoral = createUnderCoral(dependencies.corals);
  SEA_PLANT_KINDS.forEach((kind, which) => {
    const random = randomStream(`sea plants ${kind}`);
    const spots = placeKind(dependencies, kind, which, squares, isUnderCoral, random);
    if (spots.length === 0) return;
    const { shape, simpler } = shapes[kind];
    const { shownWithin, simplerBeyond } = seaPlantsConfig.kinds[kind];
    const mesh = new InstancedMesh(shape, material, spots.length);
    mesh.name = `sea plant ${kind}`;
    turnAndTint(mesh, kind, spots, random);
    instanceCells.split(mesh, {
      kind: 'coral',
      reach: REACH,
      cellSize: seaPlantsConfig.drawnInSquares,
      shownWithin,
      shareFromAboveSea: seaPlantsConfig.shareFromAboveSea,
      simpler:
        simpler === undefined || simplerBeyond === null
          ? null
          : {
              shape: simpler,
              beyond: simplerBeyond,
              cellSize: seaPlantsConfig.drawnInSquares,
            },
    });
  });
}

interface Square extends Point {
  isLagoon: boolean;
  heads: readonly CoralHead[];
}

/** The squares of the map with a floor that any of them grows at, and the heads that stand near each. */
function findSquares({ groundHeight, zones, heads }: SeaPlantsDependencies): Square[] {
  const { square, reach, byAHead } = seaPlantsConfig;
  const depths = SEA_PLANT_KINDS.flatMap((kind) => [...seaPlantsConfig.kinds[kind].depths]);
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
            Math.hypot(head.x - middle.x, head.z - middle.z) < head.radius * byAHead + square,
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
      (coral) => Math.hypot(coral.x - x, coral.z - z) < coral.size * REACHES,
    );
}

/** Where one kind stands: in patches by a pattern of its own, on the ground that suits it. */
function placeKind(
  { groundHeight, floorAsDrawn, zones, cover, isInRock, seaReach }: SeaPlantsDependencies,
  kind: SeaPlantKind,
  which: number,
  squares: readonly Square[],
  isUnderCoral: IsUnderCoral,
  random: Random,
): Spot[] {
  const { square, clearOfRocks, clearOfHeads, byAHead } = seaPlantsConfig;
  const { ground, depths, patches, grows, thickest } = seaPlantsConfig.kinds[kind];

  /** How well its patches stand at a place, 0 to 1: great soft ones, broken up by small ones. */
  const pattern = ({ x, z }: Point) =>
    smoothstep(
      grows[0],
      grows[1],
      0.66 * valueNoise(x / patches + 7.3, which + 0.5, z / patches - 3.1, 50 + which) +
        0.34 * valueNoise(x / 2.3, which + 0.5, z / 2.3, 60 + which),
    );

  /** How well the ground suits it, 0 to 1. */
  function suits(place: Point, { isLagoon, heads }: Square): number {
    const outFrom = heads.map(
      (head) => Math.hypot(place.x - head.x, place.z - head.z) / head.radius,
    );
    if (outFrom.some((out) => out < clearOfHeads)) return 0;
    const corals = cover.thickness(place.x, place.z, isLagoon);
    if (ground === 'sand') {
      const rock = isLagoon ? 0 : zones.reefHighGround(place.x, place.z);
      return (1 - smoothstep(0.02, 0.3, corals)) * (1 - smoothstep(0.1, 0.5, rock));
    }
    if (outFrom.some((out) => out < byAHead)) return 1;
    const rock = isLagoon ? 0 : zones.reefHighGround(place.x, place.z);
    // (between the corals and at the edges of their patches, not under the thickest of them)
    const between = smoothstep(0, 0.2, corals) * (1 - smoothstep(0.75, 1, corals));
    return isLagoon ? between : rock * Math.max(0.35, between);
  }

  const spots: Spot[] = [];
  for (const here of squares) {
    const tries = Math.floor(thickest * square * square + random());
    // (most squares have none of it: three looks say so before every try is worked out)
    const isBare = [0.1, 0.5, 0.9].every(
      (share) => pattern({ x: here.x + share * square, z: here.z + share * square }) === 0,
    );
    if (isBare) continue;
    for (let tried = 0; tried < tries; tried++) {
      const place = { x: here.x + random() * square, z: here.z + random() * square };
      const wanted = random();
      const well = pattern(place);
      if (wanted >= well || wanted >= well * suits(place, here)) continue;
      const depth = groundHeight(place.x, place.z);
      if (depth < depths[0] || depth > depths[1]) continue;
      const drawn = floorAsDrawn(place.x, place.z);
      const floor = Number.isFinite(drawn) ? drawn : depth;
      // (all of it always under water: what is not is drawn twice while the eye is above)
      if (floor + TALLEST > -seaReach.alwaysUnder(place.x, place.z)) continue;
      if (isInRock(place.x, place.z, clearOfRocks) || isUnderCoral(place)) continue;
      spots.push({ ...place, floor });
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
  spots.forEach(({ x, z, floor }, index) => {
    const size = within(random, sizes);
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
