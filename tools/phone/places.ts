import { ASKED_LESS_AND_LESS, type AskedOfTheCard } from '../../src/core/who-holds-the-frame.ts';

// Where the phone's frames are measured: the spots Ryan has read them at (docs/DEVICE_NOTES.md),
// and the one switch at a time that says what a part of a frame costs there.

export interface PlaceToMeasure {
  name: string;
  x: number;
  z: number;
  /** The way the eye looks: 0 is towards the atoll's far side (-z), a half turn is out to sea from home. */
  yaw: number;
  pitch: number;
  /** The eye's height, in metres, over the ground, or over the waves as they pass. */
  height: number;
  over: 'ground' | 'waves';
}

const standing = (name: string, x: number, z: number, yaw: number, pitch: number) =>
  ({ name, x, z, yaw, pitch, height: 1.7, over: 'ground' }) as const;
const swimming = (name: string, x: number, z: number, yaw: number, pitch: number) =>
  ({ name, x, z, yaw, pitch, height: 0.6, over: 'waves' }) as const;

export const PLACES: readonly PlaceToMeasure[] = [
  standing('shore, looking out', 2, 171, 3.1, -0.1),
  standing('shore, looking inland', 3, 168, 0, 0.02),
  standing('shore, along the beach', -20, 161, 1.571, -0.02),
  swimming('the break, looking out', 8, 262, 3.14, -0.03),
  swimming('the break, looking back', 8, 262, 0, -0.03),
  swimming('deeper water, looking back', -1, 243, 0, -0.02),
  standing('the grove', 45, 140, 0.6, 0.05),
  standing("the lagoon's shore", 0, 96, 0, -0.12),
];

/** Those two builds are compared at, where a run of all of them in turns would take too long. */
export const PLACES_COMPARED: readonly string[] = [
  'shore, looking out',
  'shore, looking inland',
  'the break, looking back',
  'the grove',
];

/** The conditions that say, side by side, who holds the frame (src/core/who-holds-the-frame.ts). */
export const WHO_HOLDS_THE_FRAME: readonly Condition[] = ASKED_LESS_AND_LESS.map((asksOnly) => ({
  name: asksOnly,
  asksOnly,
}));

/** A frame drawn otherwise, to be measured beside the frame as it is. */
export interface Condition {
  name: string;
  /** The debug panel's switches to press for it, by their labels, and to press again afterwards. */
  switches?: readonly string[];
  /** Style laid over the page's own while it lasts. */
  style?: string;
  /** No more than this asked of the graphics card. */
  asksOnly?: AskedOfTheCard;
}

export const AS_IT_IS: Condition = { name: 'as it is' };

export const CONDITIONS: readonly Condition[] = [
  { name: 'no wave mesh', switches: ['hide wave mesh'] },
  { name: 'wave mesh in one colour', switches: ['bare wave mesh'] },
  { name: "no breaker's mesh", switches: ['breaker mesh (B)'] },
  { name: 'no crest spray', switches: ['crest spray'] },
  { name: 'foam stands still', switches: ['foam stands still'] },
  { name: 'clouds stand still', switches: ['clouds stand still'] },
  { name: 'no shadows', switches: ['no shadows'] },
  { name: 'no plants', switches: ['hide plants'] },
  { name: 'ground in one colour', switches: ['plain ground'] },
  // What the browser does with the picture after the island has drawn it, which no count of ours sees. (The filter it
  // once laid over the picture is the shaders' work now: this puts one back, and what it adds is what that saved.)
  { name: "the browser's filter again", switches: ["the browser's filter over it all"] },
  {
    name: 'nothing laid over the page',
    style: '#glare, #wash, .pill, #joy, #hint { display: none !important; }',
  },
  ...WHO_HOLDS_THE_FRAME,
];
