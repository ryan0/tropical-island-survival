import { FULL_TURN } from '../../core/maths';
import { within, type Random } from '../../core/random';
import {
  addLeaf,
  bareHeading,
  barePlace,
  BLADE_TURN,
  createGrower,
  DOTS_PER_METRE,
  STEP,
  THINNEST_STEM,
  type Grower,
  type Plant,
  type Point,
} from './low-plants-grower';
import { leafColour } from './low-plants-leaves';
import { lowPlantsTileConfig } from './low-plants-tile-config';
import { growGapShoots, growRunners, growSideShoots } from './morning-glory';

const { rankBands, creeper, seedlings, leaves, colours } = lowPlantsTileConfig;
// A creeper's leaflets: three spread this far from the stem's heading, or a pair this far.
const LEAFLETS_IN_THREES = [-1.2, 0, 1.2];
const LEAFLETS_IN_PAIRS = [-1.4, 1.4];

/** A small-leaved creeper: thin wiry stems, leaflets in threes or pairs at each node. */
function growCreepers(grower: Grower, plants: Plant[]): void {
  const { random } = grower;
  for (let k = 0; k < creeper.plants; k++) {
    const plant: Plant = { reach: within(random, rankBands.creepers), stems: [], leaves: [] };
    const plantLightness = within(random, colours.plantLightness);
    const from = barePlace(grower);
    const starts: { from: Point; heading: number; length: number }[] = [
      { from, heading: bareHeading(grower, from), length: within(random, creeper.stemLength) },
    ];
    for (let start = starts.pop(); start !== undefined; start = starts.pop()) {
      let [x, y] = start.from;
      let heading = start.heading;
      let untilNode = within(random, creeper.nodeSpacing);
      const points = [x, y];
      for (let travelled = 0; travelled < start.length; travelled += STEP) {
        heading += (random() - 0.5) * creeper.bend * STEP;
        x += Math.cos(heading) * STEP * DOTS_PER_METRE;
        y += Math.sin(heading) * STEP * DOTS_PER_METRE;
        points.push(x, y);
        untilNode -= STEP;
        while (untilNode <= 0) {
          untilNode += within(random, creeper.nodeSpacing);
          const leafletAngles = random() < creeper.threes ? LEAFLETS_IN_THREES : LEAFLETS_IN_PAIRS;
          const turn = (random() * 2 - 1) * BLADE_TURN;
          for (const leafletAngle of leafletAngles) {
            const length =
              within(random, creeper.leafletLength) *
              within(random, leaves.foreshortening) *
              DOTS_PER_METRE;
            const angle = heading + leafletAngle + turn + (random() - 0.5) * BLADE_TURN;
            const stalk = length * 0.25;
            addLeaf(grower, plant, {
              at: [x + Math.cos(angle) * stalk, y + Math.sin(angle) * stalk],
              angle,
              length,
              width: within(random, creeper.leafletWidth),
              kind: 'creeper',
              colour: leafColour(random, colours.creeperLeaf, plantLightness),
            });
          }
          if (random() < creeper.branchChance) {
            starts.push({
              from: [x, y],
              heading: heading + (random() < 0.5 ? -1 : 1) * within(random, creeper.branchAngle),
              length: (start.length - travelled) * within(random, creeper.branchLength),
            });
          }
        }
      }
      plant.stems.push({
        points,
        width: Math.max(THINNEST_STEM, creeper.stemWidth * DOTS_PER_METRE),
        colour: colours.creeperStem,
      });
    }
    grower.crowding.add(plant.leaves);
    plants.push(plant);
  }
}

/** Seedlings and small herbs: rosettes of narrow leaves from one middle. */
function growSeedlings(grower: Grower, plants: Plant[]): void {
  const { random } = grower;
  for (let k = 0; k < seedlings.plants; k++) {
    const plant: Plant = { reach: within(random, rankBands.seedlings), stems: [], leaves: [] };
    const [x, y] = barePlace(grower);
    const count = Math.round(within(random, seedlings.leaves));
    const firstAngle = random() * FULL_TURN;
    const plantLightness = within(random, colours.plantLightness);
    const longest = within(random, seedlings.leafLength) * DOTS_PER_METRE;
    for (let leaf = 0; leaf < count; leaf++) {
      const angle = firstAngle + ((leaf + (random() - 0.5) * 0.5) / count) * FULL_TURN;
      addLeaf(grower, plant, {
        at: [x + Math.cos(angle) * 2, y + Math.sin(angle) * 2],
        angle,
        length: longest * within(random, seedlings.leafLengthShare),
        width: within(random, seedlings.leafWidth),
        kind: 'seedling',
        colour: leafColour(random, colours.seedlingLeaf, plantLightness),
      });
    }
    grower.crowding.add(plant.leaves);
    plants.push(plant);
  }
}

/**
 * Every plant on the tile, from the one that reaches least to the one that reaches furthest.
 * The long runners go down first and their side shoots, then seedlings, creepers and short
 * shoots where it is barest.
 */
export function growLowPlants(random: Random): Plant[] {
  const grower = createGrower(random);
  const plants: Plant[] = [];
  const runnerStems = growRunners(grower, plants);
  growSideShoots(grower, plants, runnerStems);
  growSeedlings(grower, plants);
  growCreepers(grower, plants);
  growGapShoots(grower, plants);
  return plants.sort((one, other) => one.reach - other.reach);
}
