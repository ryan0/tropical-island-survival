import type { Triple } from '../../core/maths';

const IN_FULL_SHADE: Triple = [0.34, 0.32, 0.29];

export const touchShadesConfig = {
  /** Each model's shade is a picture of so many dots, so many of them to a row of the sheet. */
  picture: { across: 64, down: 40, inARow: 4 },
  /**
   * How far beyond a thing its shade is worked out: so many of its own heights above the ground,
   * and no further than so far (m, for the usual size of thing).
   */
  reach: { ofItsHeight: 1.6, atMost: 0.7 },
  /** Of a tree, only what stands no higher than this (m) shades the ground at its foot. */
  upTo: 0.8,
  /** How many ways the sky is looked for from each dot. */
  waysToTheSky: 21,
  /**
   * The shade is the hidden share of the sky to this power: under 1, it is deeper near the thing
   * than the sky alone would have it. (The light off the lit sand all round is hidden there too. At
   * half, a pale stone and a bleached limb each stood in an even dark ring on white sand.)
   */
  deepened: 0.85,
  /** What the ground's colour is multiplied by where a thing hides the whole sky from it. */
  inFullShade: IN_FULL_SHADE,
  /** By night there is this share of it left: the moon is up, and little else lights the ground. */
  shareByNight: 0.4,
  /** And this share where the trees' crowns meet overhead, by the tree-cover map. */
  shareInDeepShade: 0.5,
  /** It goes by degrees between these distances from the eye (m). */
  seenWithin: [22, 34],
  /** So far above the ground it is cut from (m). */
  aboveGround: 0.004,
} as const;
