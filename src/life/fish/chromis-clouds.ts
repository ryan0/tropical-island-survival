import { FULL_TURN, lengthOfSides } from '../../core/maths';
import { within, type Random } from '../../core/random';
import type { GroundHeight } from '../../world/landmarks';
import type { CoralHead } from '../../world/reef/coral-heads';
import { fishConfig } from './fish-config';

// Blue-green chromis, the small fish that hang in a cloud over every great coral of a lagoon and pick what the
// water brings them. Which corals have a cloud, and where each fish of it keeps; how they swim is chromis-swimming.ts.

export interface ChromisCloudsDependencies {
  random: Random;
  groundHeight: GroundHeight;
  heads: readonly CoralHead[];
  thickets: readonly CoralHead[];
}

export interface OneChromis {
  /** Its own place, from the coral's middle, as shares of the coral's width and height. */
  outX: number;
  outZ: number;
  up: number;
  length: number;
  pace: number;
  phase: number;
}

export interface ChromisCloud {
  coral: CoralHead;
  fish: OneChromis[];
}

const config = fishConfig.chromis;
const { smallestHead, highest } = fishConfig.roundCorals;

/** The clouds over the greater coral heads, and over every thicket. */
export function createChromisClouds(dependencies: ChromisCloudsDependencies): ChromisCloud[] {
  const { random, groundHeight, heads, thickets } = dependencies;

  /** Hangs so many fish over a coral, in knots, each over a part of the coral that its fish keep to. */
  function gather(coral: CoralHead, count: number): ChromisCloud {
    const { x, z, floor, radius, height } = coral;
    const lowest = config.overTheFloor;
    const topmost = highest - config.underTheSurface;
    const knots = Array.from(
      { length: Math.max(1, Math.round(count / config.inAKnot)) },
      (_, knot) => {
        const around = random() * FULL_TURN;
        const rise = knot === 0 ? within(random, [0.75, 0.95]) : within(random, [0.3, 0.9]);
        const level = Math.sqrt(1 - rise * rise);
        return { x: Math.cos(around) * level, up: rise, z: Math.sin(around) * level };
      },
    );
    const fish: OneChromis[] = [];
    for (let tries = 0; fish.length < count && tries < 12 * count; tries++) {
      const knot = knots[tries % knots.length];
      const out = within(random, config.keepsOut);
      const outX = knot.x * out + (scattered() * config.knotReach) / radius;
      const outZ = knot.z * out + (scattered() * config.knotReach) / radius;
      const up = knot.up * out + (0.6 * scattered() * config.knotReach) / height;
      const y = floor + up * height;
      const ground = groundHeight(x + outX * radius, z + outZ * radius);
      if (lengthOfSides(outX, up, outZ) < config.keepsOut[0]) continue;
      if (y > topmost || y < ground + lowest) continue;
      fish.push({
        outX,
        outZ,
        up,
        length: within(random, config.length),
        pace: within(random, config.strayPace),
        phase: random() * FULL_TURN,
      });
    }
    return { coral, fish };
  }

  /** From -1 to 1, and most often near 0. */
  function scattered(): number {
    return random() + random() - 1;
  }

  const { least, forEachMetre, most } = config.fish;
  return [
    ...heads
      .filter(({ radius }) => radius > smallestHead)
      .map((head) =>
        gather(
          head,
          Math.min(most, Math.round(least + forEachMetre * (head.radius - smallestHead))),
        ),
      ),
    ...thickets.map((thicket) => gather(thicket, Math.round(within(random, config.overThicket)))),
  ];
}
