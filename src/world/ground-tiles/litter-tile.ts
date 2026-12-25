import { within, type Random, type Range } from '../../core/random';
import type { GroundTile } from './ground-tile';
import { paintLitter } from './litter-painting';
import {
  createBit,
  createBroadLeaf,
  createHuskFlake,
  createLeaflet,
  createRib,
  createStalk,
  createTwig,
  dots,
  leafletLength,
  leafletWidth,
  pickColour,
  type LitterPiece,
  type Placement,
} from './litter-pieces';
import { litterTileConfig } from './litter-tile-config';

const {
  size: SIZE,
  span,
  colours,
  leaflets,
  ribs,
  broadLeaves,
  huskFlakes,
  twigs,
  stalks,
  bits,
} = litterTileConfig;

function anywhere(random: Random): Placement {
  return { x: random() * SIZE, y: random() * SIZE, angle: random() * Math.PI * 2 };
}

function gaussian(random: Random): number {
  return Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());
}

/** Where a frond fell: its leaflets nearly parallel, side by side, much the same colour and age. */
function frondFall(random: Random): LitterPiece[] {
  const centre = anywhere(random);
  const key = within(random, leaflets.rank);
  const colour = pickColour(random, colours.leaflet);
  const count = Math.round(within(random, leaflets.perFall));
  const width = leafletWidth(random);
  const fallWidth = dots(random, [leaflets.fallWidth, leaflets.fallWidth]);
  return Array.from({ length: count }, () => {
    const length = leafletLength(random);
    const angle = centre.angle + (random() - 0.5) * 2 * leaflets.fallSpread;
    const across = (random() - 0.5) * fallWidth;
    const along = (random() - 0.5) * length * 0.4 - length / 2;
    const place = {
      x: centre.x + Math.cos(angle) * along - Math.sin(angle) * across,
      y: centre.y + Math.sin(angle) * along + Math.cos(angle) * across,
      angle,
    };
    return createLeaflet(random, place, {
      colour: pickColour(random, [colour]),
      key: key + (random() - 0.5) * 0.04,
      length,
      width: width * within(random, [0.8, 1.2]),
    });
  });
}

/** Every thing in the litter, in the order they are laid down: the lowest-ranked first. */
function scatterLitter(random: Random): LitterPiece[] {
  const pieces: LitterPiece[] = [];
  for (let i = 0; i < leaflets.frondFalls; i++) pieces.push(...frondFall(random));
  for (let i = 0; i < leaflets.singles; i++) {
    pieces.push(
      createLeaflet(random, anywhere(random), {
        colour: pickColour(random, colours.leaflet),
        key: within(random, leaflets.rank),
        length: leafletLength(random),
        width: leafletWidth(random),
      }),
    );
  }
  const scatter = (
    count: number,
    rank: Range,
    create: (random: Random, place: Placement, key: number) => LitterPiece,
  ) => {
    for (let i = 0; i < count; i++)
      pieces.push(create(random, anywhere(random), within(random, rank)));
  };
  scatter(broadLeaves.count, broadLeaves.rank, createBroadLeaf);
  scatter(huskFlakes.count, huskFlakes.rank, createHuskFlake);
  scatter(ribs.count, ribs.rank, createRib);
  scatter(twigs.count, twigs.rank, createTwig);
  scatter(stalks.count, stalks.rank, createStalk);

  // Most of the broken bits gather in drifts; the rest lie anywhere.
  const drifts = Array.from({ length: bits.drifts }, () => anywhere(random));
  const driftReach = dots(random, [bits.driftReach, bits.driftReach]);
  for (let i = 0; i < bits.count; i++) {
    const place = anywhere(random);
    if (random() > bits.shareLoose) {
      const drift = drifts[Math.floor(random() * drifts.length)];
      place.x = drift.x + gaussian(random) * driftReach;
      place.y = drift.y + gaussian(random) * driftReach;
    }
    pieces.push(createBit(random, place, within(random, bits.rank)));
  }
  return pieces.sort((one, other) => one.key - other.key);
}

/**
 * The litter under coconut palms and beach trees, seen from straight above: dead leaflets, dry
 * leaves, husk, twigs and a mat of broken bits.
 */
export function createLitterTile(random: Random): GroundTile {
  return paintLitter(scatterLitter(random), colours.background, span);
}
