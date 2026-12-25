import { litterTileConfig } from './litter-tile-config';
import { lengthOfSides, type Rgb } from '../../core/maths';
import { evenRanks, laidAs, RANK_FALLS_OUTSIDE, rankDot, shareOfRank } from './thing-ranks';
import { findColumns, rowsOf, type TurnedBox } from './turned-box';

const { size: SIZE, contactShadow, edgeShade } = litterTileConfig;
const WRAP = SIZE - 1;
// Grain and streaks read a table of random numbers this many a side, rather than work one out for every dot.
const NOISE_SIZE = 256;
const NOISE_WRAP = NOISE_SIZE - 1;

/** The litter as it is painted: each dot's colour, and the rank of the thing that lies on top there. */
export interface LitterPicture {
  /** Red, green and blue of each dot, 0 to 1. */
  colour: Float32Array;
  /** Which thing's rank each dot has, and how much of it (thing-ranks.ts). */
  laid: Float32Array;
  ranks: Float32Array;
  /** Random numbers from -0.5 to 0.5, the same each time. */
  noise: Float32Array;
}

function hash(a: number, b: number): number {
  let h = Math.imul(a, 0x27d4eb2d) ^ Math.imul(b + 0x3c6ef372, 0x165667b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
}

export function createLitterPicture([red, green, blue]: Rgb, things: number): LitterPicture {
  const colour = new Float32Array(SIZE * SIZE * 3);
  for (let i = 0; i < colour.length; i += 3) {
    colour[i] = red;
    colour[i + 1] = green;
    colour[i + 2] = blue;
  }
  const noise = new Float32Array(NOISE_SIZE * NOISE_SIZE);
  for (let i = 0; i < noise.length; i++) noise[i] = hash(i & NOISE_WRAP, i >> 8) - 0.5;
  return { colour, laid: new Float32Array(SIZE * SIZE), ranks: evenRanks(things), noise };
}

/**
 * A long thing lying flat: a line of points through its middle, in the picture's dots, and how
 * far it reaches to each side of each point. Its ends are cut straight across.
 */
export interface Blade {
  xs: number[];
  ys: number[];
  left: number[];
  right: number[];
}

/**
 * How a thing is coloured, worked out for each dot from where the dot lies along it (0 to 1) and
 * across it (-1 its left edge, 0 its middle, 1 its right edge). A shade of 1 changes nothing.
 */
export interface Look {
  colour: Rgb;
  /** How far beyond its edge it darkens what lies under it, in dots: a thin thing casts a thin contact shadow. */
  shadowReach: number;
  /** And by how much, where it lies on it. */
  shadowDarkness: number;
  /** A folded blade: the half facing the sky this much lighter, the other this much darker. */
  fold: number;
  /** Which half faces the sky (1 the right, -1 the left) up to the twist, where they change sides. */
  litSide: number;
  twistAt: number;
  /** A midrib, this many dots to each side of the middle. */
  midribWidth: number;
  midribShade: number;
  /** Streaks along the thing: how many across its whole width, how many dots each runs unbroken, how strong. */
  streaks: number;
  streakRun: number;
  streakStrength: number;
  /** Veins leaving the midrib towards the tip: how far apart along, how far they slant along per width. */
  veinSpacing: number;
  veinSlant: number;
  veinShade: number;
  /** A shade strongest down the middle, fading out by this share of the width. */
  centreBand: number;
  centreShade: number;
  /** A rolled left margin, as a share of the width, showing the paler underside. */
  rolled: number;
  rolledShade: number;
  /** A second colour from this far across to the right edge, such as a husk's skin; above 1 for none. */
  skinFrom: number;
  skin: Rgb;
  /** A soft weathered blotch, strongest at its middle, over this stretch along the thing. */
  patchFrom: number;
  patchTo: number;
  patchShade: number;
  /** How much each dot strays at random, as sand-blasted, mouldy stuff does. */
  grain: number;
}

export const PLAIN_LOOK: Look = {
  colour: [0.5, 0.5, 0.5],
  shadowReach: contactShadow.reach,
  shadowDarkness: contactShadow.darkness,
  fold: 0,
  litSide: 1,
  twistAt: 2,
  midribWidth: 0,
  midribShade: 1,
  streaks: 0,
  streakRun: 1,
  streakStrength: 0,
  veinSpacing: 0,
  veinSlant: 0,
  veinShade: 1,
  centreBand: 0,
  centreShade: 1,
  rolled: 0,
  rolledShade: 1,
  skinFrom: 2,
  skin: [0.5, 0.5, 0.5],
  patchFrom: 2,
  patchTo: 2,
  patchShade: 1,
  grain: 0,
};

/** The part of a blade between two of its points, in the picture's dots. */
interface Stretch {
  x: number;
  y: number;
  length: number;
  /** How wide it is to each side where it begins, and how much wider where it ends. */
  left: number;
  leftChange: number;
  right: number;
  rightChange: number;
  /** Where it may mark the picture, about where it begins. */
  box: TurnedBox;
  isFirst: boolean;
  isLast: boolean;
}

/** How far a blade turns where one stretch meets the next, in radians. */
function turnAt(blade: Blade, point: number): number {
  const { xs, ys } = blade;
  if (point <= 0 || point >= xs.length - 1) return 0;
  const inX = xs[point] - xs[point - 1];
  const inY = ys[point] - ys[point - 1];
  const outX = xs[point + 1] - xs[point];
  const outY = ys[point + 1] - ys[point];
  return Math.abs(Math.atan2(inX * outY - inY * outX, inX * outX + inY * outY));
}

/** A blade's stretches. `margin` is how far beyond its edge it marks the picture. */
function stretchesOf(blade: Blade, margin: number): Stretch[] {
  const { xs, ys, left, right } = blade;
  const last = xs.length - 2;
  const stretches: Stretch[] = [];
  for (let i = 0; i <= last; i++) {
    const length = lengthOfSides(xs[i + 1] - xs[i], ys[i + 1] - ys[i]);
    if (length === 0) continue;
    const reach = Math.max(left[i], left[i + 1], right[i], right[i + 1]) + margin;
    // Where a blade bends, two stretches leave a wedge between them on the outside of the bend, so
    // each reaches into its neighbour by as much; the ends get a soft edge of their own.
    const intoNeighbour = (point: number) => reach * Math.min(1, turnAt(blade, point)) + 0.3;
    stretches.push({
      x: xs[i],
      y: ys[i],
      length,
      left: left[i],
      leftChange: left[i + 1] - left[i],
      right: right[i],
      rightChange: right[i + 1] - right[i],
      box: {
        cos: (xs[i + 1] - xs[i]) * (1 / length),
        sin: (ys[i + 1] - ys[i]) * (1 / length),
        alongFrom: -(i === 0 ? RANK_FALLS_OUTSIDE : intoNeighbour(i)),
        alongTo: length + (i === last ? RANK_FALLS_OUTSIDE : intoNeighbour(i + 1)),
        acrossFrom: -reach,
        acrossTo: reach,
      },
      isFirst: i === 0,
      isLast: i === last,
    });
  }
  return stretches;
}

/**
 * What a thing's own colour is multiplied by at a place on it: `alongShare` of its length along it, and
 * across it -1 its left edge to 1 its right, which is `acrossDots` from its middle.
 */
type ShadeAt = (alongShare: number, acrossShare: number, acrossDots: number) => number;

function shadingOf(look: Look, length: number, order: number, noise: Float32Array): ShadeAt {
  const { fold, litSide, twistAt, midribWidth, midribShade, streaks, streakRun, streakStrength } =
    look;
  const { veinSpacing, veinSlant, veinShade, centreBand, centreShade, rolled, rolledShade } = look;
  const { patchFrom, patchTo, patchShade } = look;
  const patchMiddle = (patchFrom + patchTo) / 2;
  const perPatchHalf = 2 / Math.max(1e-6, patchTo - patchFrom);
  const runsPerShare = length / streakRun;
  const veinsPerShare = 1 / Math.max(1e-6, veinSpacing);
  const streakSeed = order * 13;

  return (alongShare, acrossShare, acrossDots) => {
    const outward = acrossShare < 0 ? -acrossShare : acrossShare;
    let shade = 1;
    if (fold !== 0) {
      const side = alongShare < twistAt ? litSide : -litSide;
      shade *= acrossShare * side > 0 ? 1 + fold : 1 - fold;
    }
    if (outward < centreBand) shade *= 1 + (centreShade - 1) * (1 - outward / centreBand);
    if (acrossShare < rolled - 1) shade *= rolledShade;
    if (alongShare > patchFrom && alongShare < patchTo && outward < 1) {
      const fromPatch = (alongShare - patchMiddle) * perPatchHalf;
      shade *= 1 + (patchShade - 1) * (1 - fromPatch * fromPatch) * (1 - outward * outward);
    }
    if (streaks > 0) {
      const streak = Math.floor((acrossShare + 1) * streaks * 0.5) + streakSeed;
      const run = Math.floor(alongShare * runsPerShare);
      shade *= 1 + streakStrength * noise[((run & NOISE_WRAP) << 8) + (streak & NOISE_WRAP)];
    }
    if (veinSpacing > 0 && outward < 0.85) {
      const slanted = (alongShare - veinSlant * outward) * veinsPerShare;
      const offVein = Math.abs(slanted - Math.round(slanted)) * veinSpacing * length;
      if (offVein < 0.5 && slanted > 0.5) shade *= veinShade;
    }
    if (acrossDots < midribWidth) shade *= midribShade;
    return shade;
  };
}

/**
 * Paints a blade into the picture as the thing of the given order, one stretch between two of its
 * points at a time, over just the dots each stretch covers. A dot takes the thing's colour as far
 * as the thing covers it (a soft edge about a dot wide), darker near the edge; a dot just outside,
 * where something earlier lies, is darkened by the contact shadow, and a bare one has the thing's
 * colour as far out as its rank falls. Every dot wraps round the picture's edges.
 */
export function paintBlade(picture: LitterPicture, blade: Blade, look: Look, order: number): void {
  const { colour, laid, ranks, noise } = picture;
  const [red, green, blue] = look.colour;
  const [skinRed, skinGreen, skinBlue] = look.skin;
  const { skinFrom, grain, shadowReach: rim, shadowDarkness } = look;
  const whole = laidAs(order, 1);
  const edgeTone = 1 - edgeShade.darkness;
  const stretches = stretchesOf(blade, Math.max(rim, RANK_FALLS_OUTSIDE));
  const bladeLength = stretches.reduce((sum, { length }) => sum + length, 0);
  const perBladeLength = 1 / bladeLength;
  const shadeAt = shadingOf(look, bladeLength, order, noise);

  const columns = { from: 0, to: 0 };
  let alongBefore = 0;
  for (const stretch of stretches) {
    const { x: x0, y: y0, length, box, isFirst, isLast } = stretch;
    const { left, leftChange, right, rightChange } = stretch;
    const perLength = 1 / length;
    const { cos, sin } = box;
    const [top, bottom] = rowsOf(box);
    for (let row = Math.floor(y0 + top); row <= Math.ceil(y0 + bottom); row++) {
      const y = row + 0.5 - y0;
      findColumns(box, y, columns);
      const rowOfDots = (row & WRAP) * SIZE;
      const rowOfNoise = (row & NOISE_WRAP) * NOISE_SIZE;
      const firstColumn = Math.ceil(columns.from + x0 - 0.5);
      const lastColumn = Math.floor(columns.to + x0 - 0.5);
      const x = firstColumn + 0.5 - x0;
      let alongDots = x * cos + y * sin;
      let across = y * cos - x * sin;
      for (
        let column = firstColumn;
        column <= lastColumn;
        column++, alongDots += cos, across -= sin
      ) {
        const along = alongDots * perLength;
        const share = along < 0 ? 0 : along > 1 ? 1 : along;
        const leftWidth = left + leftChange * share;
        const rightWidth = right + rightChange * share;
        let outside = across < 0 ? -across - leftWidth : across - rightWidth;
        if (isFirst && along < 0) outside = Math.max(outside, -alongDots);
        if (isLast && along > 1) outside = Math.max(outside, alongDots - length);
        const dot = rowOfDots + (column & WRAP);
        const at = dot * 3;
        const under = laid[dot];
        const rankShare = shareOfRank(outside, (leftWidth + rightWidth) / 2);
        // (whatever lies here was laid down before, and ranks lower)
        if (rankShare === 1) laid[dot] = whole;
        else if (rankShare > 0) rankDot(laid, dot, ranks, order, rankShare);

        if (outside >= 0.5) {
          // The overlap with a neighbouring stretch casts no second shadow.
          const inOverlap = (along < 0 && !isFirst) || (along > 1 && !isLast);
          if (outside < rim && under > 0 && under < order && !inOverlap) {
            const darkening = 1 - shadowDarkness * (1 - outside / rim);
            colour[at] *= darkening;
            colour[at + 1] *= darkening;
            colour[at + 2] *= darkening;
          } else if (under === 0 && rankShare > 0) {
            colour[at] = red * edgeTone;
            colour[at + 1] = green * edgeTone;
            colour[at + 2] = blue * edgeTone;
          }
          continue;
        }

        const coverage = outside < -0.5 || under === 0 ? 1 : 0.5 - outside;
        const width = across < 0 ? leftWidth : rightWidth;
        const acrossShare = width > 0.01 ? across / width : 0;
        const alongShare = (alongBefore + share * length) * perBladeLength;
        let shade = shadeAt(alongShare, acrossShare, Math.abs(across));
        shade *= 1 + grain * noise[rowOfNoise + (column & NOISE_WRAP)];
        if (outside > -edgeShade.width) {
          shade *= 1 - edgeShade.darkness * Math.min(1, 1 + outside / edgeShade.width);
        }
        const onSkin = acrossShare > skinFrom;
        colour[at] += ((onSkin ? skinRed : red) * shade - colour[at]) * coverage;
        colour[at + 1] += ((onSkin ? skinGreen : green) * shade - colour[at + 1]) * coverage;
        colour[at + 2] += ((onSkin ? skinBlue : blue) * shade - colour[at + 2]) * coverage;
      }
    }
    alongBefore += length;
  }
}
