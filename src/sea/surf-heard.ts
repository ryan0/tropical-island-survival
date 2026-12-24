import type { Camera } from 'three';
import { seaConfig } from './sea-config';
import { surfHeardConfig } from './surf-heard-config';
import type { WaveModel } from './wave-model';
import { lengthOfSides } from '../core/maths';

/** What is heard of the breaking waves where the player is, each part from 0 to 1. */
export interface SurfHeard {
  /** A thrown lip landing. The heavier the wave breaks, the more of it (heavinessOf). */
  thump: number;
  /** White water, near and further off. */
  roar: number;
  /** The froth of white water close by. */
  hiss: number;
}

interface SurfHeardDependencies {
  camera: Camera;
  /** A stream of its own, for the spots it listens at. */
  random: () => number;
  waves: WaveModel;
  /** How far from the centre the ocean's shoreline lies in a direction. */
  islandRadius: (direction: number) => number;
  /** Metres out from the shoreline of a line laid so far out where the reef is at its widest. */
  offshoreOfReef: (outsideShore: number, direction: number) => number;
  hear: (surf: Readonly<SurfHeard>) => void;
}

interface HeardFrame {
  time: number;
  dt: number;
  isCameraUnderWater: boolean;
  isSeaDrained: boolean;
}

export interface SurfHeardSystem {
  update: (frame: HeardFrame) => void;
}

const config = surfHeardConfig;
const PARTS = ['thump', 'roar', 'hiss'] as const;

const carriedOver = (metres: number, halvedAt: number): number => halvedAt / (halvedAt + metres);

/**
 * Listens to the waves that break on the reef and on the beach abreast of the player, and says how much of each part of
 * their sound reaches him (audio.ts makes the sound).
 */
export function createSurfHeard(dependencies: SurfHeardDependencies): SurfHeardSystem {
  const { camera, random, waves, islandRadius, offshoreOfReef, hear } = dependencies;
  const heard: SurfHeard = { thump: 0, roar: 0, hiss: 0 };
  const now: SurfHeard = { thump: 0, roar: 0, hiss: 0 };

  function listenTo(where: keyof typeof config.breaks, time: number, isUnderWater: boolean): void {
    const { spots, alongEachWay, fromLine } = config.breaks[where];
    const { x, y, z } = camera.position;
    const cameraDirection = Math.atan2(z, x);
    const alongInRadians = alongEachWay / islandRadius(cameraDirection);
    const line = where === 'reef' ? seaConfig.reefBreak : seaConfig.shoreBreak;
    for (let i = 0; i < spots; i++) {
      const direction = cameraDirection + (2 * random() - 1) * alongInRadians;
      const outsideShore = line + fromLine[0] + random() * (fromLine[1] - fromLine[0]);
      const fromCentre =
        islandRadius(direction) +
        (where === 'reef' ? offshoreOfReef(outsideShore, direction) : outsideShore);
      const spotX = Math.cos(direction) * fromCentre;
      const spotZ = Math.sin(direction) * fromCentre;
      if (!waves.breaksAt(spotX, spotZ, time)) continue;

      const { landingLip, bore, breakerHeight } = waves.spot;
      const away = lengthOfSides(spotX - x, y, spotZ - z);
      const white = (bore * breakerHeight) / spots;
      now.thump += ((landingLip * breakerHeight) / spots) * carriedOver(away, config.carries.thump);
      now.roar += white * carriedOver(away, config.carries.roar);
      // (froth is not heard through water)
      if (!isUnderWater) now.hiss += white * carriedOver(away, config.carries.hiss);
    }
  }

  return {
    update({ time, dt, isCameraUnderWater, isSeaDrained }) {
      now.thump = now.roar = now.hiss = 0;
      if (!isSeaDrained) {
        listenTo('reef', time, isCameraUnderWater);
        listenTo('shore', time, isCameraUnderWater);
      }
      for (const part of PARTS) {
        const loudness = Math.min(1, now[part] / config.loudestAt[part]);
        const pace = loudness > heard[part] ? config.grows[part] : config.dies[part];
        heard[part] += (loudness - heard[part]) * Math.min(1, dt * pace);
      }
      hear(heard);
    },
  };
}
