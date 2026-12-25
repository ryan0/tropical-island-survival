import { InstancedMesh, Matrix4, Quaternion, Vector3, type Material } from 'three';
import { FULL_TURN, lengthOfSides, mix, smoothstep } from '../../core/maths';
import { within, type Random, type RandomStreams, type Range } from '../../core/random';
import type { SeaReach } from '../../sea/sea-reach';
import type { InstanceCells } from '../instance-cells';
import { createKeptBySquare } from '../kept-by-square';
import type { GroundHeight, Point } from '../landmarks';
import { squaresOfFloor, tryPlacesIn, type FloorSquare } from '../placing';
import type { CoverPattern } from '../reef/coral-cover';
import type { StandingHeight } from '../reef/reef-footing';
import type { CoralHead } from '../reef/coral-heads';
import type { ReefZones } from '../reef/reef-layout';
import { colourOutOfWater } from '../reef/turned-coral';
import { valueNoise } from '../value-noise';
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
        ? scatter(dependencies, inTheBeds(beds, random), thickest, isUnderCoral, random)
        : scatter(
            dependencies,
            byTheCorals(dependencies, squares, ground.byCorals, which),
            thickest,
            isUnderCoral,
            random,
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
      isMadeWhenNear: true,
      simpler:
        simpler === undefined || simplerBeyond === null
          ? null
          : { shape: simpler, beyond: simplerBeyond, cellSize: drawnInSquares },
    });
  });
}

interface SquareByCorals extends FloorSquare {
  isLagoon: boolean;
  /** The heads that stand near it. */
  heads: readonly CoralHead[];
}

/** The squares of the map with a floor that any of those by the corals grows at. */
function findSquares({ groundHeight, zones, heads }: SeaPlantsDependencies): SquareByCorals[] {
  const { square: side, reach, byAHead } = seaPlantsConfig;
  const depths = SEA_PLANT_KINDS.flatMap((kind) => {
    const { ground } = seaPlantsConfig.kinds[kind];
    return ground === 'beds' ? [] : [...ground.byCorals.depths];
  });
  const floors: Range = [Math.min(...depths) - 1.5, Math.max(...depths) + 0.6];
  return squaresOfFloor(groundHeight, reach, side, floors).map((square) => {
    const { x, z } = square.middle;
    return {
      ...square,
      isLagoon: zones.alongTheReef(x, z) < 0,
      heads: heads.filter(
        (head) => lengthOfSides(head.x - x, head.z - z) < head.radius * byAHead + side,
      ),
    };
  });
}

type IsUnderCoral = (place: Point) => boolean;

/** Whether a coral stands over a place. */
function createUnderCoral(corals: SeaPlantsDependencies['corals']): IsUnderCoral {
  /** (to where a coral is widest, less a little: a plant may grow against one) */
  const REACHES = 0.45;
  const WIDEST_REACH = 2;
  const standing = createKeptBySquare<Point & { size: number }>(WIDEST_REACH);
  for (const coral of corals) standing.add(coral.x, coral.z, coral);
  return ({ x, z }) =>
    standing.someNear(
      x,
      z,
      (coral) => lengthOfSides(coral.x - x, coral.z - z) < coral.size * REACHES,
    );
}

/** Where a kind grows: the squares of the map it is tried for in, so wide, and how thickly it stands in each. */
interface GrowsIn<Square extends Point> {
  squares: readonly Square[];
  side: number;
  /** How thickly it stands at a place, 0 to 1. Where it cannot be over `least` it is 0, and not worked out. */
  thickness: (place: Point, square: Square, least: number) => number;
}

/** Turtle grass: in its beds, frayed at their edges by the kind's own chance. */
function inTheBeds(beds: GrassBeds, random: Random): GrowsIn<Point> {
  const { frayedBy } = seaPlantsConfig.beds;
  return {
    squares: beds.squares,
    side: beds.side,
    thickness({ x, z }, _, least) {
      const [aside, along] = [random() + random() - 1, random() + random() - 1];
      const leaves = beds.leaves(x + frayedBy * aside, z + frayedBy * along, least);
      return leaves <= least || beds.roomFor(x, z) <= least ? 0 : leaves;
    },
  };
}

/** A kind that grows by the corals: in patches by a pattern of its own. */
function byTheCorals(
  { groundHeight, zones, cover }: SeaPlantsDependencies,
  squares: readonly SquareByCorals[],
  { depths, across, grows }: Patches,
  which: number,
): GrowsIn<SquareByCorals> {
  const { clearOfHeads, byAHead } = seaPlantsConfig;
  const thickness: GrowsIn<SquareByCorals>['thickness'] = ({ x, z }, square, least) => {
    const { isLagoon, heads } = square;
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
  return { squares, side: seaPlantsConfig.square, thickness };
}

/** Spots for a kind, square by square: so many tried for in a square metre, and kept as thickly as it grows. */
function scatter<Square extends Point>(
  { groundHeight, floorAsDrawn, isInRock, seaReach }: SeaPlantsDependencies,
  { squares, side, thickness }: GrowsIn<Square>,
  tries: number,
  isUnderCoral: IsUnderCoral,
  random: Random,
): Spot[] {
  const spots: Spot[] = [];
  tryPlacesIn(squares, side, tries, random, (place, square) => {
    const { x, z } = place;
    const wanted = random();
    const thick = thickness(place, square, wanted);
    if (wanted >= thick) return;
    const drawn = floorAsDrawn(x, z);
    const floor = Number.isFinite(drawn) ? drawn : groundHeight(x, z);
    // (all of it always under water: what is not is drawn twice while the eye is above)
    if (floor + TALLEST > -seaReach.alwaysUnder(x, z)) return;
    if (isInRock(x, z, seaPlantsConfig.clearOfRocks) || isUnderCoral(place)) return;
    spots.push({ x, z, floor, thick });
  });
  return spots;
}

function turnAndTint(
  mesh: InstancedMesh,
  kind: SeaPlantKind,
  spots: readonly Spot[],
  random: Random,
): void {
  const { sizes, tints } = seaPlantsConfig.kinds[kind];
  const matrix = new Matrix4();
  const turn = new Quaternion();
  const smallest = kind === 'seagrass' ? seaPlantsConfig.beds.smallestAtEdge : 1;
  spots.forEach(({ x, z, floor, thick }, index) => {
    const size = within(random, sizes) * mix(smallest, 1, thick);
    turn.setFromAxisAngle(UP, random() * FULL_TURN);
    matrix.compose(new Vector3(x, floor, z), turn, new Vector3(size, size, size));
    mesh.setMatrixAt(index, matrix);
    const tint = tints[Math.floor(random() * tints.length)];
    mesh.setColorAt(index, colourOutOfWater(tint, 0.85 + random() * 0.3));
  });
}
