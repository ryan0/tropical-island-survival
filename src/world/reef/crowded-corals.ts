import { lengthOfSides } from '../../core/maths';
import { reefConfig, type CoralKind } from './reef-config';
import type { TurnedCoral } from './turned-coral';

// No two corals grow in one place. The corals laid over the rock ask for room as they are laid
// (coral-cover.ts); those on the coral heads are thrown there blindly, thick enough to leave
// little bare, and one in some stood through another. The smaller of two such is left out. (It is
// taken out here, when each coral has its turn and its tint, so that no other is changed by it.)

const { sharesOfRadii, crowding, platesFrom } = reefConfig.standsApart;
const SQUARE = 3;
/** More squares than the atoll is across. */
const SQUARES_ACROSS = 4096;

interface Stood {
  coral: TurnedCoral;
  x: number;
  y: number;
  z: number;
  /** How high its top is, and how far out it is solid by its foot. */
  top: number;
  solid: number;
}

function stood(coral: TurnedCoral): Stood {
  const at = coral.matrix.elements;
  const upwards = lengthOfSides(at[4], at[5], at[6]);
  return {
    coral,
    x: coral.x,
    y: at[13],
    z: coral.z,
    top: at[13] + upwards * reefConfig.kinds[coral.kind].tall,
    solid: coral.size * sharesOfRadii[coral.kind],
  };
}

/** Whether a coral reaches through a table's plate from below it, or stands in it. */
function standsThroughPlate(table: Stood, other: Stood, apart: number): boolean {
  if (table.coral.kind !== 'table') return false;
  const plate = 0.5 * table.coral.size * crowding;
  const underside = table.y + platesFrom * (table.top - table.y);
  return apart < plate && other.top > underside && other.y < table.top;
}

/** The corals without those that stand through a larger one. */
export function withoutCrowded(corals: readonly TurnedCoral[]): TurnedCoral[] {
  const kept = new Map<number, Stood[]>();
  const squareOf = (value: number) => Math.floor(value / SQUARE);
  // (as one number: made of text, the keys were half of all this took)
  const keyOf = (column: number, row: number) => column * SQUARES_ACROSS + row;
  const asks = (kind: CoralKind) => sharesOfRadii[kind] > 0;

  function hasRoom(one: Stood): boolean {
    for (let column = squareOf(one.x) - 1; column <= squareOf(one.x) + 1; column++) {
      for (let row = squareOf(one.z) - 1; row <= squareOf(one.z) + 1; row++) {
        for (const other of kept.get(keyOf(column, row)) ?? []) {
          const level = lengthOfSides(one.x - other.x, one.z - other.z);
          const apart = lengthOfSides(level, one.y - other.y);
          if (apart < (one.solid + other.solid) * crowding) return false;
          if (standsThroughPlate(other, one, level) || standsThroughPlate(one, other, level))
            return false;
        }
      }
    }
    return true;
  }

  const standing = new Set<TurnedCoral>();
  // (the clams before all: they are few, and lie open to the light)
  const rank = ({ kind, size }: TurnedCoral) => (kind === 'clam' ? Infinity : size);
  const largestFirst = [...corals].sort((a, b) => (rank(a) === rank(b) ? 0 : rank(b) - rank(a)));
  for (const coral of largestFirst) {
    if (!asks(coral.kind)) {
      standing.add(coral);
      continue;
    }
    const one = stood(coral);
    if (!hasRoom(one)) continue;
    standing.add(coral);
    const key = keyOf(squareOf(one.x), squareOf(one.z));
    const here = kept.get(key);
    if (here === undefined) kept.set(key, [one]);
    else here.push(one);
  }
  return corals.filter((coral) => standing.has(coral));
}
