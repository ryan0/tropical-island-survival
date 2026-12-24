/** Something of the weather or the sea that comes and goes in spells: the cloud, the wind, the groundswell. */
export interface Spells {
  /** Its strength at the moment. */
  readonly now: number;
  /** Holds it at a strength, reached in a few seconds; null lets it follow its spells again. */
  choose: (strength: number | null) => void;
}

export interface SpellsConfig {
  /** [how strong, for how many seconds], gone through over and over. */
  spells: readonly (readonly [strength: number, seconds: number])[];
  secondsToChange: number;
  secondsToChangeWhenChosen: number;
}

export interface RunningSpells extends Spells {
  update(dt: number): void;
  set(strength: number): void;
}

/** Steps through the spells, easing from each strength to the next rather than switching. */
export function createSpells(config: SpellsConfig): RunningSpells {
  let index = 0;
  let secondsLeft = config.spells[0][1];
  let now = config.spells[0][0];
  let chosen: number | null = null;

  return {
    get now() {
      return now;
    },

    choose(strength) {
      chosen = strength;
    },

    set(strength) {
      now = strength;
    },

    update(dt) {
      secondsLeft -= dt;
      if (secondsLeft <= 0) {
        index = (index + 1) % config.spells.length;
        secondsLeft = config.spells[index][1];
      }
      const most =
        chosen !== null ? dt / config.secondsToChangeWhenChosen : dt / config.secondsToChange;
      const wanted = chosen ?? config.spells[index][0];
      now += Math.max(-most, Math.min(most, wanted - now));
    },
  };
}
