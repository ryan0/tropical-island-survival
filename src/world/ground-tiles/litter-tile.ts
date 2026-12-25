import { within, type Random } from '../../core/random';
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
} from './litter-pieces';
import { litterTileConfig } from './litter-tile-config';
import { pickColour, type LitterPiece } from './lying-pieces';
import { anywhere, inADrift, scattered } from './scattering';

const { span, colours, leaflets, ribs, broadLeaves, huskFlakes, twigs, stalks, bits } =
  litterTileConfig;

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
  pieces.push(
    ...scattered(random, broadLeaves, createBroadLeaf),
    ...scattered(random, huskFlakes, createHuskFlake),
    ...scattered(random, ribs, createRib),
    ...scattered(random, twigs, createTwig),
    ...scattered(random, stalks, createStalk),
  );

  // Most of the broken bits gather in drifts; the rest lie anywhere.
  const drifts = Array.from({ length: bits.drifts }, () => anywhere(random));
  const driftReach = dots(random, [bits.driftReach, bits.driftReach]);
  for (let i = 0; i < bits.count; i++) {
    const place = inADrift(random, drifts, bits.shareLoose, () => gaussian(random) * driftReach);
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
