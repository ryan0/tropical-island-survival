import { clamp, FULL_TURN, mix, type Rgb } from '../../core/maths';
import { within, type Random, type Range } from '../../core/random';
import {
  addLeaf,
  bareHeading,
  barePlace,
  BLADE_TURN,
  DOTS_PER_METRE,
  STEP,
  THINNEST_STEM,
  type Grower,
  type Plant,
  type Point,
  type Stem,
} from './low-plants-grower';
import { leafColour } from './low-plants-leaves';
import { lowPlantsTileConfig } from './low-plants-tile-config';

// Beach morning glory, which makes most of the mat: long runners, and short shoots off them and
// between them.

const { size: SIZE, rankBands, morningGlory, leaves, colours } = lowPlantsTileConfig;

/** How far a runner reaches, within the band of its kind: the longer, for a runner of the kind, the further. */
function reachIn(
  random: Random,
  [low, high]: Range,
  length: number,
  [shortest, longest]: Range,
): number {
  const lengthShare = (length - shortest) / (longest - shortest);
  return low + (high - low) * (0.75 * lengthShare + 0.25 * random());
}

function mixColours(one: Rgb, other: Rgb, share: number): Rgb {
  return [mix(one[0], other[0], share), mix(one[1], other[1], share), mix(one[2], other[2], share)];
}

function morningGloryLeaf(
  grower: Grower,
  plant: Plant,
  [x, y]: Point,
  heading: number,
  side: number,
  growth: number,
  plantLightness: number,
): void {
  const { random } = grower;
  const stalkAngle = heading + side * within(random, morningGlory.stalkAngle);
  const stalk = within(random, morningGlory.stalkLength) * growth;
  const base: Point = [
    x + Math.cos(stalkAngle) * stalk * DOTS_PER_METRE,
    y + Math.sin(stalkAngle) * stalk * DOTS_PER_METRE,
  ];
  const colour = leafColour(random, colours.leaf, plantLightness);
  if (stalk >= leaves.shortestStalkSeen) {
    plant.stems.push({
      points: [x, y, base[0], base[1]],
      width: THINNEST_STEM,
      colour: mixColours(colour, colours.paleStem, 0.4),
    });
  }
  addLeaf(grower, plant, {
    at: base,
    angle: stalkAngle + (random() * 2 - 1) * BLADE_TURN,
    length:
      within(random, morningGlory.leafLength) *
      growth *
      within(random, leaves.foreshortening) *
      DOTS_PER_METRE,
    width: within(random, morningGlory.leafWidth) * within(random, morningGlory.foldedWidth),
    kind: 'morningGlory',
    colour,
    notchDepth: within(random, morningGlory.notchDepth),
  });
}

interface Runner {
  /** Where it starts, in dots. */
  from: Point;
  heading: number;
  length: number;
  /**
   * A long runner is old: woody brown, bare of leaves in stretches, its leaves in clusters. A
   * short shoot is young: green, every node in leaf.
   */
  isLong: boolean;
  branchesLeft: number;
}

function runnerStemColour(random: Random, isLong: boolean): Rgb {
  const woody = mixColours(colours.stem, colours.paleStem, random());
  return isLong ? woody : mixColours(woody, colours.leaf, colours.youngStemGreen);
}

/** A runner of beach morning glory, walked from its start, leaves alternating along it. */
function growRunner(grower: Grower, plant: Plant, runner: Runner, plantLightness: number): void {
  const { random } = grower;
  let [x, y] = runner.from;
  let heading = runner.heading;
  let turning = 0;
  let untilNode = within(random, morningGlory.nodeSpacing) * random();
  let side = random() < 0.5 ? 1 : -1;
  const bareStretchPhase = random() * FULL_TURN;
  const bareStretchLength = within(random, morningGlory.bareStretchLength);
  const tipLength = Math.min(morningGlory.tipLength, runner.length / 2);
  const clusterChance = runner.isLong
    ? morningGlory.clusterChance
    : morningGlory.shootClusterChance;
  const points = [x, y];
  plant.stems.push({
    points,
    width: Math.max(THINNEST_STEM, within(random, morningGlory.stemWidth) * DOTS_PER_METRE),
    colour: runnerStemColour(random, runner.isLong),
  });

  for (let travelled = 0; travelled < runner.length; travelled += STEP) {
    turning = turning * 0.85 + (random() - 0.5) * morningGlory.bend;
    heading += turning * STEP;
    x += Math.cos(heading) * STEP * DOTS_PER_METRE;
    y += Math.sin(heading) * STEP * DOTS_PER_METRE;
    points.push(x, y);
    untilNode -= STEP;
    while (untilNode <= 0) {
      const lengthLeft = runner.length - travelled;
      const towardsTip = clamp(lengthLeft / tipLength, 0, 1);
      untilNode += within(random, morningGlory.nodeSpacing) * (0.3 + 0.7 * towardsTip);
      side = random() < 0.85 ? -side : side;
      const bareness = runner.isLong
        ? morningGlory.bareNodeChance *
          (1 + Math.sin((travelled / bareStretchLength) * FULL_TURN + bareStretchPhase))
        : 0;
      if (random() >= bareness) {
        const growth = 0.5 + 0.5 * towardsTip;
        morningGloryLeaf(grower, plant, [x, y], heading, side, growth, plantLightness);
        // A short leafy shoot from the leaf's axil: the leaves gather in clusters along a runner.
        if (random() < clusterChance * towardsTip) {
          const extraLeaves = Math.round(within(random, morningGlory.leavesInCluster));
          for (let leaf = 0; leaf < extraLeaves; leaf++) {
            const clusterSide = random() < 0.5 ? 1 : -1;
            const clusterGrowth = growth * within(random, morningGlory.clusterLeafSize);
            morningGloryLeaf(
              grower,
              plant,
              [x, y],
              heading,
              clusterSide,
              clusterGrowth,
              plantLightness,
            );
          }
        }
      }
      if (runner.branchesLeft > 0 && lengthLeft > 0.2 && random() < morningGlory.branchChance) {
        runner.branchesLeft--;
        const branch: Runner = {
          from: [x, y],
          heading: heading - side * within(random, morningGlory.branchAngle),
          length: lengthLeft * within(random, morningGlory.branchLength),
          isLong: runner.isLong,
          branchesLeft: 0,
        };
        growRunner(grower, plant, branch, plantLightness);
      }
    }
  }
}

/** A plant that is one runner and its branches. Returns the runner's stem. */
function plantRunner(grower: Grower, plants: Plant[], reach: number, runner: Runner): Stem {
  const plant: Plant = { reach, stems: [], leaves: [] };
  growRunner(grower, plant, runner, within(grower.random, colours.plantLightness));
  grower.crowding.add(plant.leaves);
  plants.push(plant);
  return plant.stems[0];
}

/** The long runners, which reach furthest and rank highest. Returns their stems, for shoots to branch from. */
export function growRunners(grower: Grower, plants: Plant[]): Stem[] {
  const { random } = grower;
  const { runnerLength } = morningGlory;
  return Array.from({ length: morningGlory.runners }, () => {
    const length = within(random, runnerLength);
    const reach = reachIn(random, rankBands.runners, length, runnerLength);
    return plantRunner(grower, plants, reach, {
      from: [random() * SIZE, random() * SIZE],
      heading: random() * FULL_TURN,
      length,
      isLong: true,
      branchesLeft: 3,
    });
  });
}

/**
 * Short shoots off the long runners, ranked next below them: as the threshold falls, the green
 * thickens along the runners first, in clumps, before it fills the sand between.
 */
export function growSideShoots(
  grower: Grower,
  plants: Plant[],
  runnerStems: readonly Stem[],
): void {
  const { random } = grower;
  const { shootLength } = morningGlory;
  for (let k = 0; k < morningGlory.sideShoots; k++) {
    const length = within(random, shootLength);
    const { points } = runnerStems[Math.floor(random() * runnerStems.length)];
    const at = 2 * Math.floor(random() * (points.length / 2 - 1));
    const runnerHeading = Math.atan2(points[at + 3] - points[at + 1], points[at + 2] - points[at]);
    const reach = reachIn(random, rankBands.sideShoots, length, shootLength);
    const side = random() < 0.5 ? -1 : 1;
    plantRunner(grower, plants, reach, {
      from: [points[at], points[at + 1]],
      heading: runnerHeading + side * within(random, morningGlory.sideShootAngle),
      length,
      isLong: false,
      branchesLeft: 1,
    });
  }
}

/** Short shoots where the sand is still barest, ranked lowest: what closes up the densest mat. */
export function growGapShoots(grower: Grower, plants: Plant[]): void {
  const { random } = grower;
  const { shootLength } = morningGlory;
  for (let k = 0; k < morningGlory.gapShoots; k++) {
    const length = within(random, shootLength);
    const from = barePlace(grower);
    const reach = reachIn(random, rankBands.gapShoots, length, shootLength);
    plantRunner(grower, plants, reach, {
      from,
      heading: bareHeading(grower, from),
      length,
      isLong: false,
      branchesLeft: 1,
    });
  }
}
