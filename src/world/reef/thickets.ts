import type { CoralHead } from './coral-heads';
import type { PlacedCoral, PlacedCorals } from './coral-placer';
import { reefConfig } from './reef-config';

/**
 * The largest staghorn or table of each square of the reef, where it is large enough for a cloud
 * of small fish to hang over it as they do over a coral head.
 */
export function findThickets(corals: PlacedCorals): CoralHead[] {
  const { side, smallest, lowestWaterOver } = reefConfig.thickets;
  const largest = new Map<string, PlacedCoral>();
  for (const coral of [...corals.stag, ...corals.table].flat()) {
    if (coral.size < smallest || coral.y + 0.7 * coral.size > -lowestWaterOver) continue;
    const square = `${Math.floor(coral.x / side)},${Math.floor(coral.z / side)}`;
    if (coral.size > (largest.get(square)?.size ?? 0)) largest.set(square, coral);
  }
  return Array.from(largest.values(), ({ x, y, z, size }) => ({
    x,
    z,
    floor: y,
    radius: 0.55 * size,
    height: 0.7 * size,
  }));
}
