import { FULL_TURN } from '../../core/maths';
import { within, type Random, type Range } from '../../core/random';
import { litterTileConfig } from './litter-tile-config';
import type { LitterPiece, Placement } from './lying-pieces';

// Where the litter's things and the wrack's lie in their pictures, which are of one size.

const { size } = litterTileConfig;

/** Somewhere in the picture, turned any way. */
export function anywhere(random: Random): Placement {
  return { x: random() * size, y: random() * size, angle: random() * FULL_TURN };
}

/** So many things of one kind anywhere in the picture, each as high in the heap as its kind lies. */
export function scattered(
  random: Random,
  { count, rank }: { count: number; rank: Range },
  create: (random: Random, place: Placement, key: number) => LitterPiece,
): LitterPiece[] {
  return Array.from({ length: count }, () =>
    create(random, anywhere(random), within(random, rank)),
  );
}

/** A place for something that gathers: `stray` dots each way from the middle of one of the drifts, or loose, anywhere. */
export function inADrift(
  random: Random,
  drifts: readonly Placement[],
  shareLoose: number,
  stray: () => number,
): Placement {
  const place = anywhere(random);
  if (random() > shareLoose) {
    const drift = drifts[Math.floor(random() * drifts.length)];
    place.x = drift.x + stray();
    place.y = drift.y + stray();
  }
  return place;
}
