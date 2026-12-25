/** A stream of numbers from 0 up to 1. A stream of the same name gives the same numbers each run. */
export type Random = () => number;

/** A new stream of the name, for a system that places several kinds of thing to name its own. */
export type RandomStreams = (name: string) => Random;

export type Range = readonly [low: number, high: number];

export function within(random: Random, [low, high]: Range): number {
  return low + (high - low) * random();
}

/** A number to be drawn at random, from `least` up to `spread` more. */
export interface RandomAmount {
  least: number;
  spread: number;
}

export function amount(random: Random, { least, spread }: RandomAmount): number {
  return least + random() * spread;
}

/** A number from 0 to 1 that is a spot's own, one for each `which`: the same wherever it is asked, and no stream's. */
export function ofItsOwn(x: number, z: number, which: number): number {
  const mixed = Math.sin(x * 12.9898 + z * 78.233 + which * 37.719) * 43758.5453;
  return mixed - Math.floor(mixed);
}

/**
 * Seeded streams, so that the island is the same on every load and a screenshot or a bug report
 * always refers to the same rock. Each part that scatters things draws from its own stream, by
 * name, so that changing how one kind of thing is placed does not move all the others.
 */
export function createRandomStreams(seed: number): RandomStreams {
  return (name) => {
    let state = seed >>> 0;
    for (let i = 0; i < name.length; i++) {
      state = Math.imul(state ^ name.charCodeAt(i), 0x9e3779b1) >>> 0;
    }
    return () => {
      state = (state + 0x6d2b79f5) | 0;
      let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
      mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
      return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
    };
  };
}

/**
 * A stream from a seed of its own: for a picture or a shape that is to stay as it is whatever else is
 * drawn, and whatever seed the island is laid out by.
 */
export function randomFrom(seed: number): Random {
  let state = seed;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

/**
 * A stream seeded from another, by a quick shift-and-mix generator: for the million numbers of a
 * picture, one for each dot, which the stream's own would take several times as long to give.
 */
export function quickRandom(random: Random): Random {
  let state = Math.floor(random() * 0xffffffff) | 1;
  return () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return (state >>> 0) / 0x100000000;
  };
}
