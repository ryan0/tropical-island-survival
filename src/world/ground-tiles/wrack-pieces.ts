import { FULL_TURN } from '../../core/maths';
import { within, type Random, type Range } from '../../core/random';
import { pickColour, type LitterPiece, type Placement } from './litter-pieces';
import { PLAIN_LOOK, type Blade, type Look, type Rgb } from './litter-raster';
import { litterTileConfig } from './litter-tile-config';
import { wrackTileConfig } from './wrack-tile-config';

const { span, colours, shadow, bottomOfHeap, grass, weed, sticks, splinters, crumbs } =
  wrackTileConfig;
const DOTS_PER_METRE = litterTileConfig.size / span;
/** Half the width of the thinnest thing the picture can hold unbroken, in dots. */
const THINNEST = 0.8;

function dots(random: Random, metres: Range): number {
  return within(random, metres) * DOTS_PER_METRE;
}

/** The lower a thing lies in the heap, the less of the sky it sees. */
function lightAt(key: number): number {
  return bottomOfHeap + (1 - bottomOfHeap) * Math.min(1, key * 1.25);
}

function look(random: Random, palette: readonly Rgb[], key: number, more: Partial<Look>): Look {
  return {
    ...PLAIN_LOOK,
    colour: pickColour(random, palette, lightAt(key)),
    shadowReach: shadow.ofLongThings,
    shadowDarkness: shadow.darkness,
    ...more,
  };
}

/** A line that winds as it goes, first one way and then, more or less, the other. */
function windingBlade(
  random: Random,
  { x, y, angle }: Placement,
  length: number,
  stretches: number,
  winds: number,
  halfWidth: (share: number) => number,
): Blade {
  const blade: Blade = { xs: [x], ys: [y], left: [halfWidth(0)], right: [halfWidth(0)] };
  const turnFirst = winds * (2 * random() - 1);
  const turnThen = winds * (2 * random() - 1);
  let heading = angle;
  let [atX, atY] = [x, y];
  for (let i = 1; i <= stretches; i++) {
    const share = i / stretches;
    heading += (turnFirst * (1 - share) + turnThen * share) / stretches;
    atX += (Math.cos(heading) * length) / stretches;
    atY += (Math.sin(heading) * length) / stretches;
    blade.xs.push(atX);
    blade.ys.push(atY);
    blade.left.push(halfWidth(share));
    blade.right.push(halfWidth(share));
  }
  return blade;
}

/** A dead blade of turtle grass: a ribbon that winds, narrow where it lies on its edge, its ends torn. */
export function createGrassBlade(random: Random, place: Placement, key: number): LitterPiece {
  const length = dots(random, grass.length);
  const half = dots(random, grass.width) / 2;
  const onEdgeAt = random() * 1.4;
  const halfWidth = (share: number) => {
    const away = Math.min(1, Math.abs(share - onEdgeAt) / 0.16);
    return Math.max(THINNEST, half * (0.4 + 0.6 * away) * (share > 0.92 ? 0.7 : 1));
  };
  const stretches = Math.max(4, Math.round(length / 14));
  const patchFrom = random() * 0.7;
  return {
    key,
    blades: [windingBlade(random, place, length, stretches, grass.winds, halfWidth)],
    look: look(random, colours.grass, key, {
      fold: 0.12,
      litSide: random() < 0.5 ? -1 : 1,
      twistAt: onEdgeAt,
      streaks: 4,
      streakRun: 40,
      streakStrength: 0.3,
      patchFrom,
      patchTo: patchFrom + within(random, [0.15, 0.5]),
      patchShade: random() < 0.4 ? 1.35 : 0.8,
      grain: 0.16,
    }),
  };
}

/** A tuft of brown weed: a few thin strands from one holdfast, each with short shoots along it. */
export function createWeedTuft(random: Random, place: Placement, key: number): LitterPiece {
  const blades: Blade[] = [];
  const strands = Math.round(within(random, weed.strands));
  for (let strand = 0; strand < strands; strand++) {
    const length = dots(random, weed.length);
    const from = { ...place, angle: random() * FULL_TURN };
    const every = weed.shootEvery * DOTS_PER_METRE;
    const stretches = Math.max(3, Math.round(length / every));
    const stem = windingBlade(random, from, length, stretches, weed.winds, () => THINNEST);
    blades.push(stem);
    for (let joint = 1; joint < stem.xs.length; joint++) {
      const angle = random() * FULL_TURN;
      const shoot = dots(random, weed.shootLength);
      const [x, y] = [stem.xs[joint], stem.ys[joint]];
      blades.push({
        xs: [x, x + Math.cos(angle) * shoot],
        ys: [y, y + Math.sin(angle) * shoot],
        left: [THINNEST, THINNEST * 1.5],
        right: [THINNEST, THINNEST * 1.5],
      });
    }
  }
  return { key, blades, look: look(random, colours.weed, key, { grain: 0.2 }) };
}

/** A piece of wood, round, its grain along it: bent a little, broken off square. */
function createWood(
  random: Random,
  place: Placement,
  key: number,
  length: number,
  halfWidth: number,
  shadowReach: number,
): LitterPiece {
  const stretches = Math.max(1, Math.round(length / 26));
  const taper = within(random, [0.55, 1]);
  const knot = random();
  return {
    key,
    blades: [
      windingBlade(random, place, length, stretches, 0.7, (share) =>
        Math.max(
          THINNEST,
          halfWidth * (1 - (1 - taper) * share) * (Math.abs(share - knot) < 0.08 ? 1.3 : 1),
        ),
      ),
    ],
    look: look(random, colours.wood, key, {
      shadowReach,
      centreBand: 0.8,
      centreShade: 1.22,
      streaks: 5,
      streakRun: 18,
      streakStrength: 0.34,
      grain: 0.14,
    }),
  };
}

export function createStick(random: Random, place: Placement, key: number): LitterPiece {
  const half = dots(random, sticks.thickness) / 2;
  return createWood(random, place, key, dots(random, sticks.length), half, shadow.ofLongThings);
}

export function createSplinter(random: Random, place: Placement, key: number): LitterPiece {
  const length = dots(random, splinters.length);
  const half = (length * within(random, splinters.thickness)) / 2;
  return createWood(random, place, key, length, half, shadow.ofLongThings * 0.7);
}

export function createCrumb(random: Random, place: Placement, key: number): LitterPiece {
  const [least, most] = crumbs.size;
  const across = (least + (most - least) * random() ** crumbs.smallBias) * DOTS_PER_METRE;
  const { x, y, angle } = place;
  const half = across * within(random, [0.22, 0.5]);
  const palette = random() < crumbs.shareCoral ? colours.coral : colours.crumb;
  return {
    key,
    blades: [
      {
        xs: [x, x + Math.cos(angle) * across],
        ys: [y, y + Math.sin(angle) * across],
        left: [half, half * within(random, [0.4, 1])],
        right: [half * within(random, [0.4, 1]), half],
      },
    ],
    look: look(random, palette, key, { shadowReach: shadow.ofCrumbs, grain: 0.25 }),
  };
}
