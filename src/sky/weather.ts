import { createSpells, type Spells } from '../core/spells';
import { cloudsConfig } from './clouds-config';
import { skyConfig } from './sky-config';
import { lengthOfSides } from '../core/maths';
import { windStrengthAt } from './wind-speed';

export interface Weather {
  /** 0 a clear sky to 1 the full field of cloud. */
  cloudCover: Spells;
  /** Its strength, 0 none to 1 (wind-speed.ts has what that is in kilometres an hour). */
  wind: Spells;
  update(dt: number): void;
  /** For tests, whose clock stands still: this weather at once, or the usual if none is given. */
  set(cloudCover?: number, wind?: number): void;
}

/** The way the wind blows, level and of unit length (x, z): the way the clouds drift. */
export function windDirection(): [number, number] {
  const [x, z] = cloudsConfig.drift;
  return [x / lengthOfSides(x, z), z / lengthOfSides(x, z)];
}

export function createWeather(): Weather {
  const cloudCover = createSpells(skyConfig.cloudCover);
  const wind = createSpells({
    ...skyConfig.wind,
    spells: skyConfig.wind.spells.map(([speed, seconds]) => [windStrengthAt(speed), seconds]),
  });

  return {
    cloudCover,
    wind,

    update(dt) {
      wind.update(dt);
      cloudCover.update(dt);
    },

    set(
      cover = skyConfig.cloudCover.whenClockIsStopped,
      windStrength = skyConfig.wind.whenClockIsStopped,
    ) {
      cloudCover.set(cover);
      wind.set(windStrength);
    },
  };
}
