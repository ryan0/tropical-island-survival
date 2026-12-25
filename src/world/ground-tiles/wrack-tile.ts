import type { Random } from '../../core/random';
import type { GroundTile } from './ground-tile';
import { paintLitter } from './litter-painting';
import { litterTileConfig } from './litter-tile-config';
import type { LitterPiece } from './lying-pieces';
import { anywhere, inADrift, scattered } from './scattering';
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

function heapWrack(random: Random): LitterPiece[] {
  const pieces = [
    ...scattered(random, grass, createGrassBlade),
    ...scattered(random, weed, createWeedTuft),
    ...scattered(random, sticks, createStick),
    ...scattered(random, splinters, createSplinter),
  ];

  // Crumbs lie at every depth, so that they fill the heap and are strewn beyond its edge.
  const drifts = Array.from({ length: crumbs.drifts }, () => anywhere(random));
  const reach = (crumbs.driftReach * SIZE) / span;
  // (two random numbers added together: thickest in the middle)
  const stray = () => (random() + random() - 1) * 2 * reach;
  for (let i = 0; i < crumbs.count; i++) {
    const place = inADrift(random, drifts, crumbs.shareLoose, stray);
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
