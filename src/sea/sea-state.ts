import { createSpells, type Spells } from '../core/spells';
import { clamp } from '../core/maths';
import { skyConfig } from '../sky/sky-config';
import type { Chop } from './chop';
import { seaConfig } from './sea-config';

// How big the sea's two swells are at the moment. The groundswell comes from storms thousands of
// kilometres off and takes no notice of the weather here: it is what breaks on the reef. The
// windswell is raised by the wind that blows here, and follows it slowly; so is the chop on both.

export interface SeaState {
  /** The groundswell as a share of an ordinary day's: about 0.6 small, 1 usual, 1.5 large. */
  readonly groundswell: Spells;
  update(dt: number, wind: number): void;
  /** For tests, whose clock stands still: this groundswell, or the usual one, and the sea this wind raises. */
  set(groundswell: number | undefined, wind: number): void;
}

const { groundswell: groundswellConfig, windswell: windswellConfig } = seaConfig.swellStrengths;

/** The windswell a wind raises once it has blown for a while. */
function raisedBy(wind: number): number {
  return Math.max(windswellConfig.neverLess, wind / skyConfig.wind.usualBreeze);
}

/** @param strengths Where the two are kept, the groundswell's in x: a uniform of the waves' shaders. */
export function createSeaState(strengths: { x: number; y: number }, chop: Chop): SeaState {
  const groundswell = createSpells(groundswellConfig);
  // The wind the chop has been raised by so far.
  let chopsWind: number = skyConfig.wind.usualBreeze;

  return {
    groundswell,

    update(dt, wind) {
      groundswell.update(dt);
      strengths.x = groundswell.now;
      const most = dt / windswellConfig.secondsToChange;
      strengths.y += clamp(raisedBy(wind) - strengths.y, -most, most);
      const mostOfChop = dt / seaConfig.chop.secondsToChange;
      chopsWind += clamp(wind - chopsWind, -mostOfChop, mostOfChop);
      chop.raise(chopsWind);
    },

    set(size = groundswellConfig.whenClockIsStopped, wind) {
      strengths.x = size;
      strengths.y = raisedBy(wind);
      chopsWind = wind;
      chop.raise(wind);
    },
  };
}
