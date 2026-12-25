import { FULL_TURN, lengthOfSides, smoothstep, type Triple } from '../core/maths';
import type { Random } from '../core/random';

/** What a turn is cut by so that however many are turned by it one after another, none stands behind another. */
const GOLDEN = (1 + Math.sqrt(5)) / 2;
const GOLDEN_ANGLE = FULL_TURN / (GOLDEN * GOLDEN);

/** Ways spread evenly over a ball, each knocked a little out of its place by chance. */
export function waysAllRound(random: Random, count: number, knockedBy: number): Triple[] {
  const spacing = Math.sqrt((2 * FULL_TURN) / count);
  return Array.from({ length: count }, (_, i): Triple => {
    const y = 1 - (2 * (i + 0.5)) / count;
    const out = Math.sqrt(1 - y * y);
    const angle = i * GOLDEN_ANGLE;
    const knock = () => (random() - 0.5) * 2 * knockedBy * spacing;
    const [x2, y2, z2] = [
      Math.cos(angle) * out + knock(),
      y + knock(),
      Math.sin(angle) * out + knock(),
    ];
    const length = lengthOfSides(x2, y2, z2);
    return [x2 / length, y2 / length, z2 / length];
  });
}

export interface Lobe {
  /** 0 in the crease between two lobes, 1 at the top of one: round, and steepest at the crease. */
  risen: number;
  /** A number from -1 to 1 of this lobe's own. */
  own: number;
}

/** How far up a lobe's side, as a share of the way from one lobe to the next, its top begins. */
const LOBES_TOP_FROM = 0.42;
/** How far a lobe's own middle is from its furthest crease, in the same measure, and how far it falls by there. */
const LOBES_REACH = 0.7;
const FALL_FROM_TOP = 0.45;

/**
 * The skin of a ball cut up into so many lobes, as a boulder coral's is: each part of it belongs
 * to the lobe it lies nearest to, and where two are as near there is a crease.
 */
export function lobesOver(
  random: Random,
  count: number,
): (x: number, y: number, z: number) => Lobe {
  const middles = waysAllRound(random, count, 0.32);
  const owns = middles.map(() => random() * 2 - 1);
  const spacing = Math.sqrt((2 * FULL_TURN) / count);
  return (x, y, z) => {
    let nearest = Infinity;
    let next = Infinity;
    let which = 0;
    for (let i = 0; i < middles.length; i++) {
      const [mx, my, mz] = middles[i];
      const away = Math.sqrt((x - mx) ** 2 + (y - my) ** 2 + (z - mz) ** 2);
      if (away < nearest) {
        next = nearest;
        nearest = away;
        which = i;
      } else if (away < next) next = away;
    }
    const fromMiddle = nearest / (LOBES_REACH * spacing);
    return {
      risen:
        smoothstep(0, LOBES_TOP_FROM, (next - nearest) / spacing) *
        (1 - FALL_FROM_TOP * Math.min(1, fromMiddle * fromMiddle)),
      own: owns[which],
    };
  };
}
