import { BufferAttribute, type BufferGeometry } from 'three';
import { lengthOfSides, type Triple } from '../../core/maths';

// What each corner of a tree or a shrub turns with when the wind blows (wind-in-plants.ts). Wood is
// stiff: a bough turns as one piece about its joint, with every twig and leaf it bears, and a sprig
// of leaves turns besides about the end of its twig. So a corner carries two things, four bytes
// each: its bough's way and how far it is from that bough's joint; and where it lies from the end
// of the twig it hangs on. (Every corner was moved by waves that ran through space, a couple of
// metres from crest to crest, wood and leaves alike: a metre of a bough was bent by up to eight
// centimetres and stretched by up to seventeen, "resemble rubber", Ryan, 25 December 2026.)

/** What turns as one piece about a joint: a limb with all it bears, or a shrub's stem with its head of leaves. */
export interface Bough {
  joint: Triple;
  /** The way it runs from there, one long. */
  way: Triple;
  /** How quickly it swings, up to 1: a short one more so than a long one. */
  quick: number;
}

/** The attribute: a bough's way, as long as it is quick, and how far a corner is from its joint. */
export const SWINGS_ATTRIBUTE = 'swings';
/** The attribute: where a corner lies from the end of its twig. */
export const HANGS_ATTRIBUTE = 'hangs';
/** The furthest a corner can be from its bough's joint, and from its twig's end (m, in the model). */
export const FURTHEST_FROM_ITS_JOINT = 9;
export const FURTHEST_FROM_ITS_TWIG = 2;

/** A bough gives a little near its joint and is stiff from there on: over so many metres. */
const GIVES_NEAR_ITS_JOINT = 0.6;
/** A bough of this length (m) swings as quickly as any; a longer one more slowly, by the root of its length. */
const AS_QUICK_AS_ANY = 1;

/** The bough that runs from a joint towards the middle of what it bears. */
export function boughFrom(joint: Triple, towards: Triple): Bough {
  const [x, y, z] = [towards[0] - joint[0], towards[1] - joint[1], towards[2] - joint[2]];
  const long = lengthOfSides(x, y, z) || 1;
  return {
    joint,
    way: [x / long, y / long, z / long],
    quick: Math.min(1, Math.sqrt(AS_QUICK_AS_ANY / long)),
  };
}

const inAByte = (share: number): number => Math.round(Math.max(-1, Math.min(1, share)) * 127) & 255;

const inFourBytes = (a: number, b: number, c: number, d: number): number =>
  (inAByte(a) | (inAByte(b) << 8) | (inAByte(c) << 16) | (inAByte(d) << 24)) >>> 0;

/** How far a corner is moved for each radian its bough turns by (m): from nothing at the joint. */
export function leverOf({ joint }: Bough, x: number, y: number, z: number): number {
  const away = lengthOfSides(x - joint[0], y - joint[1], z - joint[2]);
  return (away * away) / (away + GIVES_NEAR_ITS_JOINT);
}

/** What a corner has of its bough, as four bytes in one number. */
export const swingsWith = (bough: Bough, x: number, y: number, z: number): number =>
  inFourBytes(
    bough.way[0] * bough.quick,
    bough.way[1] * bough.quick,
    bough.way[2] * bough.quick,
    leverOf(bough, x, y, z) / FURTHEST_FROM_ITS_JOINT,
  );

/** And what it has of its twig's end. */
export const hangsFrom = (twigsEnd: Triple, x: number, y: number, z: number): number =>
  inFourBytes(
    (x - twigsEnd[0]) / FURTHEST_FROM_ITS_TWIG,
    (y - twigsEnd[1]) / FURTHEST_FROM_ITS_TWIG,
    (z - twigsEnd[2]) / FURTHEST_FROM_ITS_TWIG,
    0,
  );

/** Gives a shape both, a number for each of its corners. */
export function setWhatTurnsIt(
  shape: BufferGeometry,
  swings: readonly number[],
  hangs: readonly number[],
): void {
  const asBytes = (numbers: readonly number[]) =>
    new BufferAttribute(new Int8Array(Uint32Array.from(numbers).buffer), 4, true);
  shape.setAttribute(SWINGS_ATTRIBUTE, asBytes(swings));
  shape.setAttribute(HANGS_ATTRIBUTE, asBytes(hangs));
}
