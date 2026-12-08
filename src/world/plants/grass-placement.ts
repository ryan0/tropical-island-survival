import { FULL_TURN, mix, type Rgb } from '../../core/maths';
import type { Random } from '../../core/random';
import {
  layerEdgeWander,
  soilPatches,
  turfColours,
  turfDryness,
  turfLushness,
} from '../ground-patterns';
import type { GroundHeight, Landmarks, Point } from '../landmarks';
import type { IsInRock } from '../rocks/rocks';
import { grassConfig, type RandomAmount, type TuftKind } from './grass-config';

// Where the grass grows. On land it is scattered over the whole ring, thickest round home, in
// tufts on the sand and gravel (the ground itself is no lawn: terrain-colour.glsl), by the turf's
// broad patterns, which the ground's low plants go by too: mostly short tufts with the odd tall
// clump, grass with seed heads among it, and dune grass on the sand below. Sea grass grows in
// beds on the lagoon floor.
// Everything takes its numbers from the grass's one stream in a fixed order, so changing what one
// tuft draws, or whether it draws at all, moves every tuft after it.

interface GroundSpot {
  x: number;
  z: number;
  /** The height of the ground there. */
  ground: number;
}

export interface Tuft extends GroundSpot {
  size: number;
  colour: Rgb;
}

export interface SeaGrassSpot {
  x: number;
  z: number;
  /** The height of the lagoon floor there. */
  floor: number;
}

export interface GrassPlacementDependencies {
  random: Random;
  groundHeight: GroundHeight;
  landmarks: Landmarks;
  sandbank: Point;
  isInRock: IsInRock;
  /** Whether the grove of tall trees stands over a point: no grass grows in its shade. */
  isUnderGrove: (x: number, z: number) => boolean;
}

interface TuftPlacer {
  random: Random;
  groundHeight: GroundHeight;
  landmarks: Landmarks;
  isUnderGrove: (x: number, z: number) => boolean;
  tufts: Record<TuftKind, Tuft[]>;
}

const { turf, seedHeads, dune, land } = grassConfig;

export function drawAmount(random: Random, { least, spread }: RandomAmount): number {
  return least + random() * spread;
}

/**
 * The colour of the ground's turf at a point, and how lush it is there, from 0 to 1: its colours
 * mixed as terrain-colour.glsl mixes them.
 */
function turfAt(x: number, z: number): { lushness: number; colour: Rgb } {
  const lushness = turfLushness(x, z);
  const dryness = turfDryness(x, z);
  const driedOut = dryness * dryness * 0.7;
  const { thin, lush, dry } = turfColours;
  const channel = (i: 0 | 1 | 2) => mix(mix(thin[i], lush[i], lushness), dry[i], driedOut);
  return { lushness, colour: [channel(0), channel(1), channel(2)] };
}

function hasRoom(tufts: TuftPlacer['tufts'], kind: TuftKind): boolean {
  return tufts[kind].length < grassConfig[kind].most;
}

function offerDuneGrass(placer: TuftPlacer, spot: GroundSpot, edge: number): void {
  const { random, tufts } = placer;
  const isOnDune = spot.ground > dune.lowestGround && edge > dune.lowestEdge;
  // (the pattern is read far from where the turf reads it, so that the two are not the one)
  const inAPatch = soilPatches(spot.x + 173, spot.z - 91) > dune.patchAbove;
  const share = inAPatch ? dune.share : dune.shareOutsideAPatch;
  if (!isOnDune || random() >= share || !hasRoom(tufts, 'dune')) return;

  const shade = drawAmount(random, dune.shade);
  // (a few grown ones and their young about them)
  const isGrown = random() < dune.grownShare;
  const size = isGrown
    ? dune.size.least + dune.size.spread * (0.5 + 0.5 * random())
    : drawAmount(random, dune.size) * dune.youngAreSmaller;
  // (no two tussocks alike: one in four is dry, nearly all straw)
  const [dryRed, dryGreen, dryBlue] = random() < dune.dryShare ? dune.dry : [1, 1, 1];
  const [red, green, blue] = dune.colour;
  tufts.dune.push({
    ...spot,
    size,
    colour: [red * shade * dryRed, green * shade * dryGreen, blue * shade * dryBlue],
  });
}

function addTuft(
  placer: TuftPlacer,
  kind: TuftKind,
  spot: GroundSpot,
  size: number,
  [red, green, blue]: Rgb,
): void {
  const { random, tufts } = placer;
  if (!hasRoom(tufts, kind)) return;

  const colour: Rgb = [
    red * drawAmount(random, land.tint),
    green,
    blue * drawAmount(random, land.tint),
  ];
  tufts[kind].push({ ...spot, size, colour });
}

function offerTurf(placer: TuftPlacer, spot: GroundSpot): void {
  const { random, landmarks } = placer;
  const { x, z } = spot;
  if (landmarks.pathDistance(x, z) < land.clearOfPaths) return;
  const soil = soilPatches(x, z);
  if (soil > land.bareSoil) return;
  if (soil > land.soilEdge && random() < land.leftOutAtSoilEdge) return;

  const { lushness, colour } = turfAt(x, z);
  // In patches, where the ground is lush, as the mats of creeper are: dotted evenly over all the
  // sand, the tufts were "identical upright grass tufts... dotted evenly over bare sand".
  const [fewBelow, allAbove] = land.gathersWhereLush;
  const inAPatch = Math.min(1, Math.max(0, (lushness - fewBelow) / (allAbove - fewBelow)));
  if (random() > land.leastOutsideAPatch + (1 - land.leastOutsideAPatch) * inAPatch) return;
  const pick = random();
  const shade = drawAmount(random, turf.shade);
  // Drawn even for a tuft that turns out to be seed-head grass, which then takes a size of its own.
  const { least, withLushness, spread } = turf.size;
  const spreadSize = least + withLushness * lushness + random() * spread;
  const clumpScale = random() < turf.tallClumps ? turf.tallScale : turf.shortScale;
  const turfSize = spreadSize * clumpScale;
  const grey = (colour[0] + colour[1] + colour[2]) / 3;
  const red = mix(colour[0], grey, turf.greyed) * shade;
  const green = mix(colour[1], grey, turf.greyed) * shade;
  const blue = mix(colour[2], grey, turf.greyed) * shade;

  if (pick > seedHeads.pickedAbove && pick <= seedHeads.pickedUpTo) {
    const size = drawAmount(random, seedHeads.size);
    const { turfShare, paler } = seedHeads;
    const paleColour: Rgb = [
      red * turfShare + paler[0],
      green * turfShare + paler[1],
      blue * turfShare + paler[2],
    ];
    addTuft(placer, 'seedHeads', spot, size, paleColour);
    return;
  }
  addTuft(placer, 'turf', spot, turfSize, [red, green, blue]);
}

/** Grass grows at a point if the ground there suits one of the kinds and it is not full. */
function offer(placer: TuftPlacer, x: number, z: number): void {
  // (none under the grove of tall trees, whose floor is bare in its shade)
  if (placer.isUnderGrove(x, z)) return;
  const ground = placer.groundHeight(x, z);
  if (ground < land.lowestGround || ground > land.highestGround) return;
  const { hut } = placer.landmarks;
  if (Math.hypot(x - hut.x, z - hut.z) < land.clearOfHut) return;

  const spot = { x, z, ground };
  const edge = ground + layerEdgeWander(x, z);
  if (edge < land.turfEdge) offerDuneGrass(placer, spot, edge);
  else offerTurf(placer, spot);
}

/** The tufts of each kind on land: points on the whole ring, fewer far from home, then the sandbank. */
export function placeTufts(dependencies: GrassPlacementDependencies): Record<TuftKind, Tuft[]> {
  const { random, groundHeight, landmarks, sandbank, isUnderGrove } = dependencies;
  const placer: TuftPlacer = {
    random,
    groundHeight,
    landmarks,
    isUnderGrove,
    tufts: { turf: [], seedHeads: [], dune: [] },
  };
  for (let tries = 0; tries < land.pointsOnTheRing; tries++) {
    const { x, z } = landmarks.ringPoint(random);
    if (random() < landmarks.nearHome(x, z)) offer(placer, x, z);
  }
  for (let tries = 0; tries < land.pointsOnTheSandbank; tries++) {
    const direction = random() * FULL_TURN;
    // (the square root spreads them evenly over its area)
    const distance = Math.sqrt(random()) * land.sandbankReach;
    offer(
      placer,
      sandbank.x + Math.cos(direction) * distance,
      sandbank.z + Math.sin(direction) * distance,
    );
  }
  return placer.tufts;
}

/** High in the middle of a bed of sea grass, falling away towards its edges. */
function seaGrassBeds(x: number, z: number): number {
  return (
    Math.sin(x * 0.05 + 2 + 1.3 * Math.sin(z * 0.04)) *
    Math.sin(z * 0.06 + 1.1 * Math.sin(x * 0.07))
  );
}

/** Spots for sea grass on the lagoon floor round home, in beds that thin towards their edges. */
export function placeSeaGrass(dependencies: GrassPlacementDependencies): SeaGrassSpot[] {
  const { random, groundHeight, landmarks, isInRock } = dependencies;
  const { home } = landmarks;
  const config = grassConfig.seaGrass;
  const spots: SeaGrassSpot[] = [];
  for (let tries = 0; tries < config.tries && spots.length < config.most; tries++) {
    const x = home.x + (random() * 2 - 1) * config.reachFromHome;
    const z = home.z + (random() * 2 - 1) * config.reachFromHome;
    const floor = groundHeight(x, z);
    if (floor > config.shallowestFloor || floor < config.deepestFloor) continue;
    if (seaGrassBeds(x, z) < drawAmount(random, config.bedThreshold)) continue;
    if (isInRock(x, z, config.clearOfRocks)) continue;
    spots.push({ x, z, floor });
  }
  return spots;
}
