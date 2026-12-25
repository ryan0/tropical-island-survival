import { FULL_TURN, mix, smoothstep, type Triple } from '../../core/maths';
import type { Random } from '../../core/random';
import type { Corner, Triangles } from './plant-triangles';
import { IN_THE_PICTURE } from './spider-lily-picture';

// Strap leaves: long, channelled along the midrib, leaning out of a neck and arching over; and a
// stem of the same stuff. The spider lily is made of them.

/** What a strap leaf is, for a plant that grows a fountain of them from one foot. */
export interface StrapLeaf {
  /** The leaves spring from this high above the ground (m). */
  springsFrom: number;
  /** And from this far out from the plant's middle (m): a finger's breadth if left out. */
  springsOut?: number;
  /** A leaf's length and its greatest width (m), the innermost and the outermost. */
  length: readonly [number, number];
  width: readonly [number, number];
  /** How far it rises from level where it springs (radians), the innermost and the outermost. */
  rises: readonly [number, number];
  /** How far it has bent over by its tip (radians), the innermost and the outermost. */
  bendsOver: readonly [number, number];
  /** How late along it the bend comes: the higher, the straighter its lower half (1.4 if left out). */
  bendsLate?: number;
  /** Its edges stand this share of its half width above its midrib: a channel. */
  channel: number;
  /** It wears its picture there and back so many times (once a length, if not given). */
  pictureStretches?: number;
  /** The share of the way along that each length ends at is raised to this (1, even lengths, if not given). */
  lengthsGather?: number;
  /** Its width at its foot, as a share of its greatest, which it reaches this far along. */
  footWidth: number;
  widestAt: number;
  /** What an old leaf's colour is multiplied by, at its foot and at its tip. */
  oldTint: readonly [Triple, Triple];
  /** A living leaf's shade at its foot, down among the others, and along the rest of it. */
  shade: readonly [number, number];
  /** The share of the way along by which it has all its light (a third if left out). */
  lightBy?: number;
  /** The outermost leaves have this share of the innermost's light (all of it if left out). */
  outermostLight?: number;
  /** Its midrib is lighter than its blade, and its edges darker, by this share (none if left out). */
  ribShows?: number;
  /** What a living leaf's colour is multiplied by. */
  green: Triple;
  /** How it narrows from its widest to its tip: the lower the number, the longer the point (2.4 if left out, a blunt strap). */
  tapers?: number;
  /**
   * How one leaf differs from the next, each by its own way out of the plant: it wanders to one
   * side by its tip and rolls about its midrib by up to so much (radians), is longer or shorter by up
   * to this share, and so many of them are folded over, between so far along and so far, by that
   * much more (radians). All alike if left out.
   */
  differs?: {
    sways: number;
    rolls: number;
    long: number;
    folded: { share: number; from: number; until: number; by: number };
  };
  /** What its colour is multiplied by where it springs, fading out a third of the way along: a seedling palm's orange stalk. None if left out. */
  footTint?: Triple;
}

/** A number from 0 to 1 that is a leaf's own, by the way it leaves its plant, and no stream's. */
function ofItsOwn(way: number, which: number): number {
  const mixed = Math.sin(way * 12.9898 + which * 37.719) * 43758.5453;
  return mixed - Math.floor(mixed);
}

/** One of a plant's strap leaves. */
interface StrapLeafsPlace {
  /** The level way it goes out (radians). */
  way: number;
  /** Its place among the leaves, 0 the innermost to 1 the outermost. */
  outwards: number;
  isOld: boolean;
  /** It is drawn in so many lengths, and so many times its width. */
  pieces: number;
  widthTimes: number;
}

/** One strap leaf, wearing the stretch of leaf in the lily's picture. */
export function addStrapLeaf(
  triangles: Triangles,
  random: Random,
  strap: StrapLeaf,
  { way, outwards, isOld, pieces, widthTimes }: StrapLeafsPlace,
): void {
  const { differs } = strap;
  const itsOwn = (which: number) => (differs === undefined ? 0 : ofItsOwn(way, which) * 2 - 1);
  const length =
    mix(strap.length[0], strap.length[1], Math.sqrt(outwards)) *
    (0.88 + 0.24 * random()) *
    (1 + itsOwn(1) * (differs?.long ?? 0));
  const sways = itsOwn(2) * (differs?.sways ?? 0);
  const rolls = itsOwn(3) * (differs?.rolls ?? 0);
  const isFolded = differs !== undefined && !isOld && ofItsOwn(way, 4) < differs.folded.share;
  const foldedBy = (along: number) =>
    isFolded ? differs.folded.by * smoothstep(differs.folded.from, differs.folded.until, along) : 0;
  const width = mix(strap.width[0], strap.width[1], outwards) * (0.9 + 0.2 * random()) * widthTimes;
  const rises = mix(strap.rises[0], strap.rises[1], outwards ** 0.8) + (random() - 0.5) * 0.24;
  const bendsOver =
    mix(strap.bendsOver[0], strap.bendsOver[1], outwards) * (0.8 + 0.4 * random()) +
    (isOld ? 0.5 : 0);
  // (an old leaf dries from its edges and draws in on itself towards its tip; at its full width it
  // hung before the eye as "a carrot")
  const driesIn = (along: number) => (isOld ? 1 - 0.55 * Math.min(1, along * 1.4) : 1);
  const light = (0.9 + 0.2 * random()) * (isOld ? 1 : mix(1, strap.outermostLight ?? 1, outwards));
  const ribShows = strap.ribShows ?? 0;
  const [alongFrom, alongTo] = IN_THE_PICTURE.leafAlong;
  const [edge, otherEdge] = IN_THE_PICTURE.leafAcross;

  const springsOut = strap.springsOut ?? 0.03;
  let x = Math.cos(way) * springsOut;
  let y = strap.springsFrom;
  let z = Math.sin(way) * springsOut;
  let previous: Corner[] | null = null;
  const gathers = strap.lengthsGather ?? 1;
  for (let piece = 0; piece <= pieces; piece++) {
    const along = (piece / pieces) ** gathers;
    const slope = rises - bendsOver * along ** (strap.bendsLate ?? 1.4) - foldedBy(along);
    const goes = way + sways * along * along;
    const [outX, outZ] = [Math.cos(goes), Math.sin(goes)];
    const widens =
      along < strap.widestAt
        ? strap.footWidth +
          (1 - strap.footWidth) * Math.sin(((along / strap.widestAt) * Math.PI) / 2)
        : 1 - ((along - strap.widestAt) / (1 - strap.widestAt)) ** (strap.tapers ?? 2.4);
    const half = (width / 2) * Math.max(0.02, widens) * driesIn(along);
    // The way its upper side faces: square to the way it runs, and up; and the way it is wide.
    // Both are rolled about the way it runs, more towards its tip.
    const [cos, sin] = [Math.cos(rolls * along), Math.sin(rolls * along)];
    const [upX, upY, upZ] = [-Math.sin(slope) * outX, Math.cos(slope), -Math.sin(slope) * outZ];
    const faces: Triple = [upX * cos + outZ * sin, upY * cos, upZ * cos - outX * sin];
    const across: Triple = [-outZ * cos + upX * sin, upY * sin, outX * cos + upZ * sin];
    const lifts = (isOld ? 3 : 1) * strap.channel * half;
    const shade =
      light * mix(strap.shade[0], strap.shade[1], Math.min(1, along / (strap.lightBy ?? 1 / 3)));
    const footShows = strap.footTint === undefined ? 0 : Math.max(0, 1 - along * 3);
    const [footRed, footGreen, footBlue] = strap.footTint ?? [1, 1, 1];
    const colour: Triple = isOld
      ? [
          shade * mix(strap.oldTint[0][0], strap.oldTint[1][0], along),
          shade * mix(strap.oldTint[0][1], strap.oldTint[1][1], along),
          shade * mix(strap.oldTint[0][2], strap.oldTint[1][2], along),
        ]
      : [
          shade * strap.green[0] * mix(1, footRed, footShows),
          shade * strap.green[1] * mix(1, footGreen, footShows),
          shade * strap.green[2] * mix(1, footBlue, footShows),
        ];
    // (it reads its stretch of the picture there and back, so that its veins run on unbroken)
    const stretches = (along * (strap.pictureStretches ?? pieces)) % 2;
    const u = mix(alongFrom, alongTo, stretches <= 1 ? stretches : 2 - stretches);
    const lit = (times: number): Triple => [
      colour[0] * times,
      colour[1] * times,
      colour[2] * times,
    ];
    const [ribs, blade] = [lit(1 + ribShows), lit(1 - ribShows)];
    const row: Corner[] = [-1, 0, 1].map((side) => {
      const up = Math.abs(side) * lifts;
      return [
        x + across[0] * half * side + faces[0] * up,
        Math.max(0.012, y + across[1] * half * side + faces[1] * up),
        z + across[2] * half * side + faces[2] * up,
        u,
        mix(edge, otherEdge, (side + 1) / 2),
        // (lit as if it leant further back than it does: a leaf lets the light through, and one
        // that stood with its back to the sun was black)
        faces[0] * 0.6 - across[0] * side * 0.35,
        faces[1] * 0.6 - across[1] * side * 0.35 + 0.4,
        faces[2] * 0.6 - across[2] * side * 0.35,
        side === 0 ? ribs : blade,
      ];
    });
    if (previous !== null) {
      for (let side = 0; side < 2; side++) {
        triangles.add(previous[side], previous[side + 1], row[side + 1]);
        triangles.add(previous[side], row[side + 1], row[side]);
      }
    }
    previous = row;
    // Each length runs at the slope of its own middle: at the slope of its near end, a leaf of
    // few lengths, or of a long first one, bent late and fell less far than the same leaf of
    // many ("shorter, stiffer" to a judge shown both).
    const alongNext = ((piece + 1) / pieces) ** gathers;
    const halfWay = (along + alongNext) / 2;
    const runs = rises - bendsOver * halfWay ** (strap.bendsLate ?? 1.4) - foldedBy(halfWay);
    const step = length * (alongNext - along);
    x += Math.cos(runs) * outX * step;
    z += Math.cos(runs) * outZ * step;
    // (a leaf that has come down to the ground lies along it)
    y = Math.max(0.012, y + Math.sin(runs) * step);
  }
}

/** A stem of the leaf's own stuff between two points: the neck, and the flowers' stalk. */
export function addStrapStem(
  triangles: Triangles,
  from: Triple,
  to: Triple,
  radii: readonly [number, number],
  sides: number,
  shade: Triple,
): void {
  const [alongFrom, alongTo] = IN_THE_PICTURE.leafAlong;
  const [edge, otherEdge] = IN_THE_PICTURE.leafAcross;
  const ring = (at: Triple, radius: number, u: number): Corner[] =>
    Array.from({ length: sides + 1 }, (_, side) => {
      const round = (side / sides) * FULL_TURN;
      const cos = Math.cos(round);
      const sin = Math.sin(round);
      return [
        at[0] + cos * radius,
        at[1],
        at[2] + sin * radius,
        u,
        mix(edge, otherEdge, side / sides),
        cos,
        0.25,
        sin,
        shade,
      ];
    });
  const foot = ring(from, radii[0], alongFrom);
  const top = ring(to, radii[1], mix(alongFrom, alongTo, 0.4));
  for (let side = 0; side < sides; side++) {
    triangles.add(foot[side], top[side + 1], foot[side + 1]);
    triangles.add(foot[side], top[side], top[side + 1]);
  }
}

/** A leaf's own run of numbers, begun from one draw of the plant's: however many a leaf uses, the next leaf's are the same. */
export function createLeafRandom(random: Random): Random {
  let state = Math.floor(random() * 0x7fffffff) || 1;
  return () => {
    state = (state * 48271) % 0x7fffffff;
    return state / 0x7fffffff;
  };
}
