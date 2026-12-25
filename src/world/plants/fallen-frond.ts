import type { BufferGeometry } from 'three';
import { lengthOfSides, mix, type Triple } from '../../core/maths';
import { within, type Random } from '../../core/random';
import type { PlantModel } from './plant-shape';
import {
  addLeafStrip,
  createTriangles,
  type Corner,
  type LeafRow,
  type Triangles,
} from './plant-triangles';

// A fallen palm frond, in a picture of its own (dead-frond-picture.ts). Its midrib is a stiff bow,
// so it lies on its foot and its tip with its middle held off the ground, and its leaflets hang
// from the rib to the sand either side; at its foot is the stalk, bare of leaflets. (Flat on the
// ground with its rib a hand high, it was a comb pressed into the sand.)
//
// One lately fallen has its leaflets, near the eye, in bundles of some dozen: each side is cut
// along the leaflets, and each bundle sags, is raised or is turned a little by itself, so that
// light falls on each otherwise and their ends part. (As one sheet to a side, a green frond's
// leaflets all ended along one straight cut.)
//
// A dry one is a sheet to a side. In bundles it was no better than level with the sheet, on
// 24 December 2026, at twice the triangles. And on 7 December it was given leaflets of its own
// three ways: over the sheet, "a fish skeleton of matchsticks"; in the sheet's place, forty-four a
// side, "a ladder of planks"; and eighty-four fine ones, which a fresh judge shown both blind
// passed over for the sheet in five pairs of five: "too sparse and too straight". What blind
// choices did take was a picture of its own for the sheet (four pairs of five) and the sheet
// rolled over on one side with its rib lower (five of five). Slumped lower still, on a broad grey
// rib and greyer, it was passed over in all five: "faint grey ladder shapes that almost vanish into
// the ground". docs/ROADMAP_HISTORY.md, "The fourth sitting".
const FROND = {
  long: 3.6,
  /** How far its tip lies to one side of the line of its foot (m). */
  swings: 0.5,
  halfWidth: 0.75,
  /** How high its rib stands at its highest, two fifths of the way along (m). */
  arch: 0.2,
  /** A leaflet's middle, as a share of the way out to its tip. */
  leafletsMiddle: 0.55,
  // It lies rolled over on one side. That side's leaflets lie along the sand, spread so much
  // wider, their middles at so much of the rib's height; the other side's stand off the rib,
  // stiff, their middles so far above it (m, where they are longest) and their tips in the air,
  // at so much of the rib's height. (Even on both sides, it "arches clear of the sand like a
  // bridge and is a complete, symmetrical feather".)
  liesOver: { spreads: 1.1, lyingMiddle: 0.3, standsUp: 0.09, tipInTheAir: 0.6 },
};

/** A dry frond's sheet: so many lengths near the eye; its stalk's length, and half its width at its foot and where the leaflets begin (m). */
const SHEET = { lengths: 7, stalk: { long: 0.6, halfWide: [0.038, 0.018] } } as const;

const BUNDLES = {
  /** So many to a side; a bundle's share of the rib is so much of an even share. */
  each: 11,
  widths: [0.5, 1.5],
  /**
   * How far along the frond a leaflet's tip lies beyond its root, as a share of the frond's length:
   * at its foot and at its tip. It is the slant the picture's leaflets are painted at.
   */
  slant: [0.076, 0.3],
  /** How far a bundle's middle and tips lie from where the sheet has them, up or down (m), and one edge of it from the other. */
  sags: 0.035,
  tipsStray: 0.06,
  rolls: 0.05,
  /** Of the side that stands, this share has sunk to the ground. */
  sunk: 0.25,
  /** Its tips are drawn out or in by up to this share, and along the frond by this share of it. */
  spreads: 0.08,
  strays: 0.014,
  light: [0.84, 1.3],
} as const;

const RIB = {
  /** Its rows of corners along the frond, from the stalk's foot (m): how far, half its width, and how high its ridge is over its sides. */
  rows: [
    { at: -0.6, half: 0.07, ridge: 0.018 },
    { at: -0.44, half: 0.042, ridge: 0.024 },
    { at: -0.2, half: 0.031, ridge: 0.026 },
    { at: 0.15, half: 0.027, ridge: 0.024 },
    { at: 0.9, half: 0.021, ridge: 0.019 },
    { at: 1.8, half: 0.014, ridge: 0.013 },
    { at: 2.7, half: 0.008, ridge: 0.008 },
    { at: 3.25, half: 0.003, ridge: 0.003 },
  ],
  /** Half its width in the picture, as a share of the picture. */
  inThePicture: 0.006,
  /** It is round: its back catches the light and its flanks do not. */
  back: 1.16,
  flanks: 0.62,
} as const;

/** Where a frond's rib is at a share of the way along it, and how far its leaflets reach there. */
function alongAFallenFrond(t: number): { rib: Triple; reach: number } {
  const { long, arch, swings, halfWidth } = FROND;
  return {
    rib: [long * t, 0.03 + arch * Math.sin(Math.PI * Math.max(0, t) ** 0.75), swings * t * t],
    reach: halfWidth * (0.45 + 0.55 * Math.sin(Math.PI * Math.min(1, 0.15 + 0.8 * t))),
  };
}

/**
 * Where a fallen frond's leaflets are at `side` of its rib (-1 and 1 are the two sides' tips, 0
 * the rib): how high, and how far out.
 */
function acrossAFallenFrond(
  side: number,
  ribHeight: number,
  reach: number,
): { height: number; out: number } {
  const { spreads, lyingMiddle, standsUp, tipInTheAir } = FROND.liesOver;
  const isTip = Math.abs(side) === 1;
  if (side === 0) return { height: ribHeight, out: 0 };
  if (side < 0) {
    return {
      height: isTip ? 0.02 : Math.max(0.03, ribHeight * lyingMiddle),
      out: side * reach * spreads,
    };
  }
  return {
    height: isTip
      ? 0.04 + ribHeight * tipInTheAir
      : ribHeight + (standsUp * reach) / FROND.halfWidth,
    out: side * reach,
  };
}

/** The way a flat piece faces by three of its corners, turned upwards. */
function facing(a: Triple, b: Triple, c: Triple): Triple {
  const [ux, uy, uz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const [vx, vy, vz] = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  const across: Triple = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
  const length = lengthOfSides(...across) || 1;
  const upwards = across[1] < 0 ? -1 : 1;
  // (it is a dozen leaflets, each folded: no bundle is as flat to the light as a board)
  return [
    ((across[0] * upwards) / length) * 0.8,
    ((across[1] * upwards) / length) * 0.8 + 0.3,
    ((across[2] * upwards) / length) * 0.8,
  ];
}

/** One side's leaflets, in bundles from the frond's foot to its tip. */
function addBundles(triangles: Triangles, random: Random, side: -1 | 1): void {
  const { each, widths, slant, sags, tipsStray, rolls, sunk, spreads, strays, light } = BUNDLES;
  const parts = Array.from({ length: each }, () => within(random, widths));
  const whole = parts.reduce((sum, part) => sum + part, 0);
  // (the leaflets end a little short of the picture's end, where only the rib's thread is)
  const LAST_AT = 0.9;
  let from = 0;
  for (const part of parts) {
    const to = from + (part / whole) * LAST_AT;
    const hasSunk = side === 1 && random() < sunk;
    const middleSags = (random() - 0.4) * 2 * sags;
    const tipStrays = (random() - 0.35) * 2 * tipsStray;
    const roll = (random() - 0.5) * 2 * rolls;
    const drawnOut = 1 + (random() - 0.6) * 2 * spreads;
    const straysAlong = (random() - 0.5) * 2 * strays;
    const bright = within(random, light);
    /** A corner of the bundle: at its nearer or its further edge, and so far out along its leaflets. */
    const placeAt = (edge: 0 | 1, out: 0 | 1 | 2): { at: Triple; t: number; v: number } => {
      const root = edge === 0 ? from : to;
      const share = out === 0 ? 0 : out === 1 ? FROND.leafletsMiddle : 1;
      const t = Math.min(0.995, root + mix(slant[0], slant[1], root) * share);
      const { rib, reach } = alongAFallenFrond(t);
      if (out === 0) return { at: rib, t, v: 0.5 };
      const sheet = acrossAFallenFrond(side * share, rib[1], reach);
      const tilt = (edge === 0 ? -1 : 1) * roll * share;
      const lies = hasSunk
        ? mix(rib[1], 0.03, share)
        : sheet.height + (out === 1 ? middleSags : tipStrays);
      return {
        at: [
          rib[0] + straysAlong * share * FROND.long,
          Math.max(0.012, lies + tilt),
          rib[2] + sheet.out * (out === 2 ? drawnOut : 1),
        ],
        t,
        v: 0.5 + (side * share) / 2,
      };
    };
    const rows = ([0, 1, 2] as const).map((out) => [placeAt(0, out), placeAt(1, out)] as const);
    for (let out = 0; out < 2; out++) {
      const [a, b] = rows[out];
      const [c, d] = rows[out + 1];
      const faces = facing(a.at, b.at, d.at);
      const corner = ({ at, t, v }: typeof a, outAt: number): Corner => [
        ...at,
        t,
        v,
        ...faces,
        // (darker at the rib, under which the light does not come)
        bright * (outAt === 0 ? 0.8 : 1),
      ];
      const [nearA, nearB] = [corner(a, out), corner(b, out)];
      const [farC, farD] = [corner(c, out + 1), corner(d, out + 1)];
      triangles.add(nearA, nearB, farD);
      triangles.add(nearA, farD, farC);
    }
    from = to;
  }
}

/** Its rib and stalk: a ridge, its foot spread where it clasped the trunk. */
function addRib(triangles: Triangles): void {
  let previous: LeafRow | null = null;
  for (const { at, half, ridge } of RIB.rows) {
    const t = at / FROND.long;
    const { rib } = alongAFallenFrond(Math.max(0, t));
    const corner = (side: -1 | 0 | 1): Corner => [
      at,
      rib[1] + (side === 0 ? ridge : -0.012),
      rib[2] + side * half,
      Math.max(0.004, t),
      0.5 + side * RIB.inThePicture,
      0,
      side === 0 ? 1 : 0.55,
      side * 0.8,
      side === 0 ? RIB.back : RIB.flanks,
    ];
    const row: LeafRow = [corner(-1), corner(0), corner(1)];
    if (previous !== null) addLeafStrip(triangles, previous, row);
    previous = row;
  }
}

/** A dry frond near the eye: five corners across, from one side's tips over the rib to the other's. */
function asASheet(): BufferGeometry {
  const { lengths, stalk } = SHEET;
  const frond = createTriangles();
  const out = FROND.leafletsMiddle;
  let previous: Corner[] | null = null;
  for (let j = 0; j <= lengths; j++) {
    const t = j / lengths;
    const { rib, reach } = alongAFallenFrond(t);
    const [x, y, z] = rib;
    const row = [-1, -out, 0, out, 1].map((side): Corner => {
      const leaflets = acrossAFallenFrond(side, y, reach);
      const leans = 0.45 * side * (Math.abs(side) === 1 ? 0.5 : 1);
      return [x, leaflets.height, z + leaflets.out, t, 0.5 + side / 2, 0, 1, leans];
    });
    if (previous !== null) {
      for (let across = 0; across < row.length - 1; across++) {
        frond.add(previous[across], previous[across + 1], row[across + 1]);
        frond.add(previous[across], row[across + 1], row[across]);
      }
    }
    previous = row;
  }
  // The stalk, read from the rib's own line in the picture.
  const { long, halfWide } = stalk;
  const [wide, narrow] = halfWide;
  const middling = (wide + narrow) / 2;
  const stalkAt = (x: number, half: number, side: number, height: number): Corner => [
    x,
    height,
    side * half,
    0.01,
    0.5 + side * RIB.inThePicture,
    0,
    1,
    0,
  ];
  for (const [from, to, halfFrom, halfTo, highFrom, highTo] of [
    [-long, -long / 2, wide, middling, 0.03, 0.035],
    [-long / 2, 0, middling, narrow, 0.035, 0.03],
  ]) {
    const a = stalkAt(from, halfFrom, -1, highFrom);
    const b = stalkAt(from, halfFrom, 1, highFrom);
    const c = stalkAt(to, halfTo, -1, highTo);
    const d = stalkAt(to, halfTo, 1, highTo);
    frond.add(a, b, d);
    frond.add(a, d, c);
  }
  return frond.geometry();
}

/** One lately fallen, near the eye. */
function inBundles(random: Random): BufferGeometry {
  const frond = createTriangles();
  addBundles(frond, random, -1);
  addBundles(frond, random, 1);
  addRib(frond);
  return frond.geometry();
}

/** The same frond from further off: its leaflets as one sheet either side of the rib. */
function fromAfar(): BufferGeometry {
  const SEGMENTS = 4;
  const frond = createTriangles();
  let previous: LeafRow | null = null;
  for (let j = 0; j <= SEGMENTS; j++) {
    const t = j / SEGMENTS;
    const { rib, reach } = alongAFallenFrond(t);
    const [x, y, z] = rib;
    const lying = acrossAFallenFrond(-1, y, reach);
    const standing = acrossAFallenFrond(1, y, reach);
    const row: LeafRow = [
      [x, lying.height, z + lying.out, t, 0, 0, 1, 0.3, 0.96],
      [x, y, z, t, 0.5, 0, 1, 0, 0.8],
      [x, standing.height, z + standing.out, t, 1, 0, 1, -0.3, 0.96],
    ];
    if (previous !== null) addLeafStrip(frond, previous, row);
    previous = row;
  }
  return frond.geometry();
}

/** A palm frond long fallen and dry, near the eye and from further off. */
export function dryFrond(): PlantModel {
  return { full: asASheet(), simpler: fromAfar() };
}

/** One lately fallen, near the eye and from further off. */
export function freshFrond(random: Random): PlantModel {
  return { full: inBundles(random), simpler: fromAfar() };
}
