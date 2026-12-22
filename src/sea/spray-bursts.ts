import { FULL_TURN } from '../core/maths';
import type { Random } from '../core/random';
import type { SurfObstacle } from './spray';
import { sprayConfig } from './spray-config';
import type { SprayDroplets } from './spray-droplets';

// What breaking water throws: droplets, small and bright, and mist, which starts larger and
// fainter and grows.

/** A spot on the reef where a wave is breaking. */
export interface BreakingSpot {
  x: number;
  z: number;
  /** The water's height there. */
  surface: number;
  /** A step of length one towards the atoll's centre: the way the wave is going. */
  inwardX: number;
  inwardZ: number;
  breakerHeight: number;
}

export interface SprayBursts {
  fromBurstingCrest(spot: BreakingSpot): void;
  fromLandingLip(spot: BreakingSpot): void;
  fromFallingLip(spot: BreakingSpot): void;
  fromBore(spot: BreakingSpot): void;
  /** `force` is how hard the water hits it. */
  fromObstacle(obstacle: SurfObstacle, surface: number, force: number): void;
}

const config = sprayConfig;

export function createSprayBursts(random: Random, droplets: SprayDroplets): SprayBursts {
  return {
    // The white mass a landed lip throws up sheds spray from its top, all along the crest:
    // droplets thrown up and on ahead of the wave, and small clouds of mist that rise off it.
    fromBurstingCrest({ x, z, surface, inwardX, inwardZ, breakerHeight }) {
      const lift = Math.sqrt(breakerHeight + 0.08);
      const { startAt, thrownOnAt } = config.onCrest;
      const lowestStart = startAt[0] * breakerHeight;
      const startsOver = (startAt[1] - startAt[0]) * breakerHeight;
      const slowest = thrownOnAt[0];
      const speedsOver = thrownOnAt[1] - thrownOnAt[0];
      for (let i = 0; i < config.onCrest.droplets; i++) {
        const speed = slowest + random() * speedsOver;
        droplets.launch(
          x + (random() - 0.5) * 1.6,
          surface + lowestStart + random() * startsOver,
          z + (random() - 0.5) * 1.6,
          inwardX * speed + (random() - 0.5) * 1.6,
          (1.2 + random() * 3.2) * lift,
          inwardZ * speed + (random() - 0.5) * 1.6,
          0.5 + random() * 0.7,
          0.04 + random() * 0.07,
          0.06,
          0.85,
        );
      }
      for (let i = 0; i < config.onCrest.mists; i++) {
        const speed = slowest + random() * speedsOver;
        droplets.launch(
          x + (random() - 0.5) * 2,
          surface + lowestStart + random() * startsOver,
          z + (random() - 0.5) * 2,
          inwardX * speed,
          (0.6 + random() * 1.8) * lift,
          inwardZ * speed,
          0.7 + random() * 0.9,
          0.5 + random() * 0.7,
          1.0,
          config.onCrest.mistBrightness,
        );
      }
    },

    fromLandingLip({ x, z, surface, inwardX, inwardZ, breakerHeight }) {
      // Bigger waves throw higher, though not in proportion.
      const lift = Math.sqrt(breakerHeight + 0.08);
      const [startLow, startHigh] = config.landingLip.dropletsStartAt;
      const count =
        config.landingLip.fewestDroplets +
        Math.floor(random() * config.landingLip.dropletsPerMetre * breakerHeight);
      for (let i = 0; i < count; i++) {
        droplets.launch(
          x + inwardX * 0.3 + (random() - 0.5) * 0.9,
          surface + (startLow + random() * (startHigh - startLow)) * breakerHeight,
          z + inwardZ * 0.3 + (random() - 0.5) * 0.9,
          inwardX * (1 + random() * 2.4) + (random() - 0.5) * 1.4,
          (1.6 + random() * 3.4) * lift,
          inwardZ * (1 + random() * 2.4) + (random() - 0.5) * 1.4,
          0.6 + random() * 0.7,
          0.035 + random() * 0.055,
          0.05,
          0.85,
        );
      }
      if (random() < config.landingLip.puffChance) {
        droplets.launch(
          x,
          surface + 0.25,
          z,
          inwardX * 0.9,
          0.9 + random(),
          inwardZ * 0.9,
          1.2 + random() * 0.9,
          0.45 + random() * 0.5,
          1.1,
          0.15,
        );
      }
      // The burst where the lip lands: clouds of mist thrown up and forward.
      droplets.launch(
        x,
        surface + 0.3,
        z,
        inwardX * (0.6 + random() * 1.6),
        (1.1 + random() * 1.5) * lift,
        inwardZ * (0.6 + random() * 1.6),
        1.6 + random() * 1.2,
        1.0 + random() * 1.2,
        2.4,
        0.1,
      );
      droplets.launch(
        x + (random() - 0.5) * 2,
        surface + 0.2,
        z + (random() - 0.5) * 2,
        inwardX * (0.4 + random()),
        (0.7 + random() * 1.0) * lift,
        inwardZ * (0.4 + random()),
        1.8 + random() * 1.2,
        1.2 + random() * 1.2,
        2.0,
        0.08,
      );
      // A big wave's lip lands hard: white is thrown up higher than the wave stood.
      if (breakerHeight > config.landingLip.highCloudAbove) {
        droplets.launch(
          x + (random() - 0.5) * 1.5,
          surface + 0.4,
          z + (random() - 0.5) * 1.5,
          inwardX * (0.8 + random() * 1.2),
          (1.4 + random() * 1.2) * lift * config.landingLip.highCloudLift,
          inwardZ * (0.8 + random() * 1.2),
          1.4 + random() * 0.8,
          1.2 + random() * 1.0,
          2.8,
          config.landingLip.highCloudBrightness,
        );
      }
    },

    // Droplets off the top of a lip as it falls fly back, out to sea.
    fromFallingLip({ x, z, surface, inwardX, inwardZ, breakerHeight }) {
      droplets.launch(
        x,
        surface + 0.25 * breakerHeight + 0.1,
        z,
        -inwardX * (0.4 + random()) + (random() - 0.5) * 0.5,
        0.8 + random() * 1.3,
        -inwardZ * (0.4 + random()) + (random() - 0.5) * 0.5,
        0.45 + random() * 0.5,
        0.03 + random() * 0.04,
        0.04,
        0.8,
      );
      // Spindrift: mist torn off the top of the lip and carried back over the wave.
      if (random() < config.fallingLip.spindriftChance) {
        droplets.launch(
          x,
          surface + 0.45 * breakerHeight + 0.15,
          z,
          -inwardX * (1.2 + random() * 1.8),
          0.9 + random() * 1.4,
          -inwardZ * (1.2 + random() * 1.8),
          1.3 + random() * 0.9,
          0.4 + random() * 0.5,
          1.5,
          0.11,
        );
      }
    },

    fromBore({ x, z, surface, inwardX, inwardZ, breakerHeight }) {
      droplets.launch(
        x,
        surface + 0.05,
        z,
        inwardX * (0.5 + random() * 1.2),
        0.7 + random() * 1.5,
        inwardZ * (0.5 + random() * 1.2),
        0.4 + random() * 0.45,
        0.03 + random() * 0.045,
        0.04,
        0.8,
      );
      // White water carries a low cloud of mist along with it.
      droplets.launch(
        x + (random() - 0.5) * 1.5,
        surface + 0.1 + 0.3 * breakerHeight,
        z + (random() - 0.5) * 1.5,
        inwardX * (1.4 + random()),
        0.3 + random() * 0.6,
        inwardZ * (1.4 + random()),
        1.0 + random() * 0.8,
        0.6 + random() * 0.8 + breakerHeight,
        1.3,
        0.09,
      );
      if (random() < config.bore.secondCloudChance) {
        droplets.launch(
          x + (random() - 0.5) * 1.5,
          surface + 0.2 + 0.4 * breakerHeight,
          z + (random() - 0.5) * 1.5,
          inwardX * (1.2 + random()),
          0.5 + random() * 0.9,
          inwardZ * (1.2 + random()),
          1.4 + random() * 1.1,
          0.8 + random() * 1.0 + breakerHeight,
          1.5,
          0.08,
        );
      }
    },

    // Droplets thrown out all round it from its edge, the harder it is hit the higher, and now
    // and then a puff of mist over it.
    fromObstacle({ x, z, radius }, surface, force) {
      const count =
        config.obstacles.fewestDroplets +
        Math.floor(force * config.obstacles.dropletsPerForce * random());
      for (let i = 0; i < count; i++) {
        const angle = random() * FULL_TURN;
        droplets.launch(
          x + Math.cos(angle) * radius * 0.9,
          surface + 0.05,
          z + Math.sin(angle) * radius * 0.9,
          Math.cos(angle) * (0.4 + random() * 1.2),
          (1.1 + random() * 2.1) * Math.min(1.5, 0.5 + force),
          Math.sin(angle) * (0.4 + random() * 1.2),
          0.45 + random() * 0.5,
          0.03 + random() * 0.05,
          0.04,
          0.85,
        );
      }
      if (random() < config.obstacles.puffChance) {
        droplets.launch(
          x,
          surface + 0.15,
          z,
          0,
          0.5 + random() * 0.5,
          0,
          0.9 + random() * 0.5,
          0.3 + random() * 0.3 + radius * 0.3,
          0.8,
          0.12,
        );
      }
    },
  };
}
