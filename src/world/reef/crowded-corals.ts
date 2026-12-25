import { lengthOfSides } from '../../core/maths';
import { createKeptBySquare } from '../kept-by-square';
import { coralKinds } from './coral-kinds';
import { reefConfig } from './reef-config';
import type { TurnedCoral } from './turned-coral';

// No two corals grow in one place. The corals laid over the rock ask for room as they are laid
// (coral-cover.ts); those on the coral heads are thrown there blindly, thick enough to leave
// little bare, and one in some stood through another. The smaller of two such is left out. (It is
// taken out here, when each coral has its turn and its tint, so that no other is changed by it.)

const { sharesOfRadii, crowding, platesFrom } = reefConfig.standsApart;
/** Wider than any two corals reach towards one another (m). */
const ROOM_ASKED_IN_SQUARES_OF = 3;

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
    top: at[13] + upwards * coralKinds[coral.kind].tall,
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

/** Whether two corals stand nearer than there is room for both. */
function isCrowded(one: Stood, other: Stood): boolean {
  const level = lengthOfSides(one.x - other.x, one.z - other.z);
  const apart = lengthOfSides(level, one.y - other.y);
  return (
    apart < (one.solid + other.solid) * crowding ||
    standsThroughPlate(other, one, level) ||
    standsThroughPlate(one, other, level)
  );
}

/** The corals without those that stand through a larger one. */
export function withoutCrowded(corals: readonly TurnedCoral[]): TurnedCoral[] {
  const solidOnes = createKeptBySquare<Stood>(ROOM_ASKED_IN_SQUARES_OF);
  const kept = new Set<TurnedCoral>();
  // (the clams before all: they are few, and lie open to the light)
  const rank = ({ kind, size }: TurnedCoral) => (kind === 'clam' ? Infinity : size);
  const largestFirst = [...corals].sort((a, b) => (rank(a) === rank(b) ? 0 : rank(b) - rank(a)));
  for (const coral of largestFirst) {
    const asksForRoom = sharesOfRadii[coral.kind] > 0;
    if (asksForRoom) {
      const one = stood(coral);
      if (solidOnes.someNear(one.x, one.z, (other) => isCrowded(one, other))) continue;
      solidOnes.add(one.x, one.z, one);
    }
    kept.add(coral);
  }
  return corals.filter((coral) => kept.has(coral));
}
