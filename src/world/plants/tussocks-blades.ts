import { FULL_TURN, type Triple } from '../../core/maths';
import type { Random } from '../../core/random';
import { BLADE_STRIPS, BLADES_PICTURE_DARKER_BY } from './grass-blades';
import type { CrossedCards, Tussock } from './grass-config';

// The blades a tussock of grass is made of (grass-tussock.ts), each chosen at random: how it leans and
// how long it is, whether it is dead, and what it wears.

const BLADE_WIDEST_AT = { least: 0.3, spread: 0.2 };

// A dead blade is so much narrower than a living one, and curls over so much more: it has
// dried and rolled. (Of a living blade's shape it was "a cream-white paper strip".)
const A_DEAD_BLADE = { narrower: 0.62, curlsMore: 1.7 } as const;
// A blade's length is its tussock's height times this: the least, and so much more for the
// longest, most of them nearer the least. ("Stiff straight spokes of nearly one length, like a
// yucca or a sea urchin", where the real ones are "very unequal... long blades arching over and
// trailing on the sand".)
// (With most of them short, a tussock of as many blades was "meagre... far too few blades".)
const BLADE_LENGTHS = { least: 0.5, more: 0.95, mostlyShort: 1.25 } as const;
// The heart of a tussock: old thatch, brown and dark, packed over a low mound of it so many
// corners round, this share of the foot across and of the tussock's height high.
// (Browner and lighter, and the mound two thirds as wide, the heart was "rust-orange where the
// photographs show dark grey-brown" and "ground shows through".)
export const HEART = {
  tint: [0.84, 0.76, 0.68],
  light: 0.44,
  mound: { corners: 8, across: 1, high: 0.1 },
} as const;
// From its foot to its tip a living blade turns about its own length by up to this either way
// (radians), and a dead one by up to this: a dead blade is twisted, and a living one is seldom
// quite flat to the eye.
const BLADE_TWISTS = { living: 1.2, dead: 5 };

const WHITE = [1, 1, 1] as const;

/** What a tussock is made of; its heart is short dead blades packed in its middle at every angle, old and dark. */
export type BladeKind = 'blade' | 'stalk' | 'thatch' | 'dead stem' | 'heart';

/** One blade: a ribbon that rises from the tussock's foot and arches over. */
export interface Blade {
  /** Where it rises from, and the level way it leans (radians). */
  foot: { x: number; z: number };
  way: number;
  /** How far it leans from upright at its foot, and how much further it has bent by its tip (radians). */
  leans: number;
  bendsOver: number;
  length: number;
  width: number;
  /** How far along it is widest; null for a stem, which is of one width to its end. */
  widestAt: number | null;
  /** How far it has turned about its own length by its tip (radians). */
  twists: number;
  /** Where it has broken, a ring of it, and how far it turns aside there (radians); null if whole. */
  kink: { at: number; turnsAside: number } | null;
  light: number;
  tint: Triple;
  /** Which strip of the blades' picture it wears. */
  strip: number;
}

/**
 * How far one leans from upright: a stalk stands, and a dead stem nearly; a blade leans out, as many
 * of them far as a little; the thatch lies out nearly flat.
 */
function leansBy(kind: BladeKind, random: Random, { liesOut }: Tussock): number {
  switch (kind) {
    case 'stalk':
      return random() * 0.25;
    case 'dead stem':
      return 0.1 + 0.5 * random();
    case 'thatch':
      return 1.15 + 0.4 * random();
    case 'heart':
      return 0.15 + 1.1 * random();
    case 'blade':
      return 0.12 + liesOut * random() ** 0.85;
  }
}

/** How long one is, as a multiple of the tussock's height; a blade by its own chance to be a long one. */
function longAs(kind: BladeKind, random: Random, longer: number, lyingOut: number): number {
  switch (kind) {
    case 'stalk':
      return 1.05;
    case 'dead stem':
      return 0.45 + 0.3 * random();
    case 'thatch':
      return 0.3 + 0.35 * random();
    case 'heart':
      return 0.16 + 0.24 * random();
    // (an upright blade is the shorter: so the tussock is a dome and not a vase. Its blades
    // most of them short and a few thrown far out, from several shoots and longer to one side,
    // were tried for raggedness and passed over blind in five pairs of five: with fewer long
    // blades to fill it a tussock was "a few broad, stiff blades... small agaves".)
    case 'blade':
      return longer * (0.62 + 0.38 * lyingOut);
  }
}

/** The share of its light one keeps: the thatch and the dead stems are old and greyed. */
const KEEPS_LIGHT: Record<BladeKind, number> = {
  blade: 1,
  stalk: 1,
  thatch: 0.8,
  'dead stem': 0.72,
  heart: HEART.light,
};

/** A blade of a tussock whose foot is so far across, chosen at random. */
export function chooseBlade(
  kind: BladeKind,
  random: Random,
  cards: CrossedCards,
  tussock: Tussock,
  footAcross: number,
): Blade {
  const isStalk = kind === 'stalk';
  const isStem = isStalk || kind === 'dead stem';
  const isHeart = kind === 'heart';
  const way = random() * FULL_TURN;
  const leans = leansBy(kind, random, tussock);
  const lyingOut = Math.min(1, leans / 1.4);
  const longer = BLADE_LENGTHS.least + BLADE_LENGTHS.more * random() ** BLADE_LENGTHS.mostlyShort;
  const length = cards.height * longAs(kind, random, longer, lyingOut);
  // (the lower a blade lies the likelier it is dead)
  const isDead =
    kind === 'blade' ? random() < tussock.deadShare * (0.45 + 1.1 * lyingOut) : !isStalk;
  // (a long blade arches the further, down to the sand, and a dead one curls)
  const bendsOver = isStem
    ? 0.15
    : tussock.bendsOver *
      (0.5 + random()) *
      (kind === 'blade' ? 0.6 + 0.5 * longer : 1) *
      (isDead ? A_DEAD_BLADE.curlsMore : 1);
  const light = BLADES_PICTURE_DARKER_BY * (0.82 + random() * 0.34) * KEEPS_LIGHT[kind];
  const width =
    (isStem ? 0.4 : 0.6 + random() * 0.6) *
    (isDead && !isHeart ? A_DEAD_BLADE.narrower : 1) *
    tussock.bladeWidth;
  const strips = isDead ? BLADE_STRIPS.dead : BLADE_STRIPS.living;
  const strip = isStem ? BLADE_STRIPS.sheath : strips[Math.floor(random() * strips.length)];
  const widestAt = BLADE_WIDEST_AT.least + BLADE_WIDEST_AT.spread * random();
  const twists = (random() * 2 - 1) * (isDead ? BLADE_TWISTS.dead : BLADE_TWISTS.living);
  // (a tussock is many shoots side by side: its blades rise from a foot a hand or two across)
  const fromMiddle = Math.sqrt(random()) * (isStalk ? 0.2 : 0.5) * footAcross;
  const footWay = random() * FULL_TURN;
  const isKinked = !isStalk && random() < tussock.kinked;
  return {
    foot: { x: Math.cos(footWay) * fromMiddle, z: Math.sin(footWay) * fromMiddle },
    way,
    leans,
    bendsOver,
    length,
    width,
    widestAt: isStem ? null : widestAt,
    twists,
    kink: isKinked
      ? { at: 1 + Math.floor(random() * 2), turnsAside: (random() - 0.5) * 1.6 }
      : null,
    light,
    tint: isHeart ? HEART.tint : WHITE,
    strip,
  };
}
