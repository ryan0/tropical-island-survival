import { FULL_TURN } from '../../core/maths';
import { within, type Random, type Range } from '../../core/random';
import type { GroundTile } from './ground-tile';
import { paintLitter } from './litter-painting';
import type { LitterPiece, Placement } from './litter-pieces';
import { litterTileConfig } from './litter-tile-config';
import {
  createCrumb,
  createGrassBlade,
  createSplinter,
  createStick,
  createWeedTuft,
} from './wrack-pieces';
import { wrackTileConfig } from './wrack-tile-config';

const { size: SIZE } = litterTileConfig;
const { span, colours, mat, grass, weed, sticks, splinters, crumbs } = wrackTileConfig;

function anywhere(random: Random): Placement {
  return { x: random() * SIZE, y: random() * SIZE, angle: random() * FULL_TURN };
}

function heapWrack(random: Random): LitterPiece[] {
  const pieces: LitterPiece[] = [];
  const scatter = (
    count: number,
    rank: Range,
    create: (random: Random, place: Placement, key: number) => LitterPiece,
  ) => {
    for (let i = 0; i < count; i++) {
      pieces.push(create(random, anywhere(random), within(random, rank)));
    }
  };
  scatter(grass.count, grass.rank, createGrassBlade);
  scatter(weed.count, weed.rank, createWeedTuft);
  scatter(sticks.count, sticks.rank, createStick);
  scatter(splinters.count, splinters.rank, createSplinter);

  // Crumbs lie at every depth, so that they fill the heap and are strewn beyond its edge.
  const drifts = Array.from({ length: crumbs.drifts }, () => anywhere(random));
  const reach = (crumbs.driftReach * SIZE) / span;
  for (let i = 0; i < crumbs.count; i++) {
    const place = anywhere(random);
    if (random() > crumbs.shareLoose) {
      const drift = drifts[Math.floor(random() * drifts.length)];
      // (two random numbers added together: thickest in the middle)
      place.x = drift.x + (random() + random() - 1) * 2 * reach;
      place.y = drift.y + (random() + random() - 1) * 2 * reach;
    }
    pieces.push(createCrumb(random, place, random()));
  }
  return pieces.sort((one, other) => one.key - other.key);
}

/**
 * What the sea leaves along its last tide's line, seen from straight above, as the trees' litter is
 * (litter-tile.ts): colours, and in alpha each thing's rank. The ground's colouring reads the one or
 * the other at a spot, never both.
 */
export function createWrackTile(random: Random): GroundTile {
  return paintLitter(heapWrack(random), colours.background, span, {
    ...mat,
    random,
    colours: colours.crumb,
  });
}
