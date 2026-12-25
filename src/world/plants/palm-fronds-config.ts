// A coconut palm's crown: its fronds, how many and how they lie, and how the light and the wind take
// them. Sizes are metres, angles radians, and colours multiply the pictures'. (The palms' trunks, and
// where they stand, are palms-config.ts's.)

/**
 * One of the forms a palm's crown has. Its fronds lie from the youngest, which stands, to the
 * oldest that lives, each a little lower than the one that came after it (radians up from level).
 */
export interface CrownForm {
  /** So many palms of all have it, as a share. */
  share: number;
  /** How many living fronds it has, and how many dead ones hang under them, from the least to the most. */
  fronds: readonly [least: number, most: number];
  dead: readonly [least: number, most: number];
  /** How low its oldest living frond lies, from the highest to the lowest. */
  oldestLies: readonly [highest: number, lowest: number];
  /** Its fronds' length and how much they arch, beside the usual. */
  length: number;
  arch: number;
  /** How far the trade wind has swept it, from the least to the most (`frondsConfig.swept`). */
  swept: readonly [least: number, most: number];
  /** Its fronds have lost leaflets to storms, an old one the most: up to this share of its width (none if left out). */
  torn?: number;
}

export const frondsConfig = {
  /** No crown has more than this, its dead ones among them; every palm draws random numbers for so many. */
  perPalm: 24,
  /**
   * Those after the first so many draw their random numbers from a stream of their own: when
   * they were added every palm would else have stood another way, and the leaning ones of the
   * home beach are what it is known by.
   */
  fromThePalmsStream: 20,
  /**
   * From each frond to the next older, so far round the crown (radians): the golden angle, as a
   * coconut's leaves come. (Evenly wound, each tier's fronds lay to two sides only, and a crown
   * against the sky was a pair of wings with a notch between them.)
   */
  fromLeafToLeaf: 2.4,
  /** The youngest springs from this far below the top of the trunk, and the oldest so much lower yet. */
  belowTop: 0.05,
  oldestIsLower: 0.42,
  length: 5.2,
  halfWidth: 1.25,
  /** A frond's strip is made of this many pieces along its length, and fewer further away. */
  pieces: 9,
  piecesFromAfar: 6,
  /** And fewer yet across the lagoon, and in every palm's shadow. (Of three pieces, a frond against the sky was bent like a knee.) */
  piecesAcrossTheLagoon: 4,
  piecesOnTheFarShore: 2,
  /**
   * The forms of crown, as photographs have them: a young palm's sheaf that opens upwards; the
   * usual one; a full globe whose oldest fronds hang down the trunk; one that keeps its dead, a
   * brown skirt; one worn thin by age and storms; and one combed by the wind to one side. (All
   * were of one build, four tiers of six fronds, and differed by a few degrees and a cast of
   * green: a clump of five was "one crown several times over", 24 December 2026.) No two next
   * to each other in a clump have the same: palm-placed.ts, `formsOf`.
   */
  forms: [
    {
      share: 0.17,
      fronds: [15, 18],
      dead: [0, 1],
      oldestLies: [0.3, 0.05],
      length: 1.08,
      arch: 0.8,
      swept: [0, 0.2],
    },
    {
      share: 0.25,
      fronds: [17, 20],
      dead: [0, 1],
      oldestLies: [-0.25, -0.5],
      length: 1,
      arch: 1,
      swept: [0, 0.25],
    },
    {
      share: 0.18,
      fronds: [21, 24],
      dead: [0, 0],
      oldestLies: [-0.65, -0.95],
      length: 1.02,
      arch: 1.1,
      swept: [0, 0.2],
    },
    {
      share: 0.14,
      fronds: [16, 18],
      dead: [3, 5],
      oldestLies: [-0.35, -0.6],
      length: 1,
      arch: 1,
      swept: [0, 0.2],
    },
    {
      share: 0.13,
      // (nearly as many as the rest, and worn: of ten, a palm by itself was "nearly bare")
      fronds: [16, 19],
      dead: [0, 2],
      oldestLies: [-0.15, -0.5],
      length: 0.95,
      arch: 0.95,
      swept: [0.1, 0.4],
      torn: 0.6,
    },
    {
      share: 0.13,
      fronds: [15, 18],
      dead: [0, 1],
      oldestLies: [-0.1, -0.35],
      length: 1,
      arch: 0.95,
      swept: [0.55, 0.85],
    },
  ] satisfies readonly CrownForm[],
  /** How the youngest frond of any crown stands (radians up from level). */
  youngestStands: 1.36,
  /**
   * By a frond's age, from the youngest to the oldest that lives: its length and its width beside
   * a grown one's, reached by so much of the way (the newest is a spear, its leaflets still
   * folded; the next few half open: full wide, one stood on every crown like a fern leaf in a
   * bottle); how much of the strip's own bend it has; and what its picture is multiplied by.
   */
  byAge: {
    length: { youngest: 0.62, grownBy: 0.28 },
    width: { youngest: 0.13, grownBy: 0.3 },
    arch: { youngest: 0.25, oldest: 0.98, grownBy: 0.45, spread: 0.4 },
    tints: { young: [1.12, 1.1, 0.9], grown: [1.02, 1, 0.85], old: [1.02, 0.98, 0.8] },
  },
  /**
   * On a few palms the two or three oldest fronds go gold before they fall, at most to this.
   * (A third of the crown gone gold on every other palm, the far shore was olive: 1.10 of green
   * to red where it had been 1.15, and with the gold left out it was 1.15 again.)
   */
  goldenOld: [1.26, 1.06, 0.7],
  /**
   * A dead frond: grey-brown, hanging down against the trunk (pitched so far below level, in
   * radians), its leaflets fallen together to this share of a living frond's width. (Tinted
   * orange and held out with the old fronds, a dead frond was "a plastic ribbon", and no palm
   * showed its age.)
   */
  deadTint: [1.04, 0.83, 0.84],
  deadHangs: -1.2,
  deadWidth: 0.55,
  /**
   * And it has this share of the arch it had alive. (Hung straight down with a living frond's
   * whole arch, its tip came round under it and back through the trunk.)
   */
  deadArches: 0.35,
  /**
   * No frond hangs nearer to its trunk than this (radians, between it and the trunk's line on
   * that side), and by `arched` more for its arch: what of it droops beyond the way it is
   * pitched. (Each hung by the upright, and a leaning trunk goes down through one side of its
   * crown: of the dead ones, two in five lay through theirs.)
   */
  clearOfItsTrunk: { by: 0.29, arched: 0.44 },
  /**
   * Where a frond would lie through another palm's trunk, by its rib's coming nearer than
   * `within` (m) in a calm or in a wind of `inAWind`, it has grown to one side of it: turned round
   * its crown by the first of so many steps that clears it, to one side or the other (radians).
   */
  clearOfTrunks: { within: 0.5, inAWind: 0.5, step: 0.11, steps: 7 },
  /** Each frond is pitched and rolled at random by up to half these either way... */
  pitchSpread: 0.3,
  rollSpread: 0.5,
  /** ...and turned round the crown by up to this more. */
  turnSpread: 0.7,
  size: { least: 0.86, spread: 0.28 },
  brightness: { least: 0.73, spread: 0.31 },
  /**
   * A frond is drawn as a strip, and its leaflets hang from it every way: how far the sun comes
   * round a strip turned from it, and the share of the sun's light that reaches one in the shade
   * of the others (leaf-light.ts, `inShadeOfLeaves`). By where the strip faces alone, the fronds
   * that stand up in the crown's middle had no sun at noon on either side, and were a black
   * wedge against the sky.
   */
  sunComesRound: 0.2,
  lightInItsShade: 0.1,
  /**
   * A frond is glossy, and mirrors the sky (leaf-shine.ts, `skyOnItsLeaves`). In photographs a
   * crown has 0.5 to 0.9 as much blue as red; ours had 0.45, and was the olive for it.
   */
  skyOnIt: { squarely: 0.05, atAGlance: 0.2 },
  /**
   * How light a frond is at its foot, in the crown's heart, and how far along it (0 to 1) the shade
   * of the heart reaches. In nine photographs a crown's darkest third is 0.36 as light as its
   * lightest; ours, lit alike from heart to tip, was 0.46 (22 December 2026).
   */
  heart: { light: [0.42, 0.5, 0.44], within: 0.62 },
  /**
   * From palm to palm ("need more variation", 7 December 2026), besides its form: its
   * cast, between a deep green and a yellower one.
   */
  fromPalmToPalm: {
    /** How far a crown is tipped off level, whichever way, at most (radians): held level, two palms side by side were one palm twice. */
    tipped: 0.26,
    /**
     * How a crown is swept: each frond is turned towards the lee by its form's `swept` (radians,
     * for one square to the wind), and pitched up or down by `lifts` of that as it stands to
     * windward or to leeward.
     */
    lifts: 0.4,
    deepGreen: [0.98, 0.945, 1.015],
    yellowGreen: [1.11, 1.01, 0.9],
  },
  /**
   * How a frond hangs and blows (palms-in-the-wind.ts). Its leaflets hang from its rib, on a
   * stiff palm a little and on a limp one down in a curtain (the pull down beside their own
   * way out); a young frond's hardly, an old one's more. Before a full wind the rib is bent
   * to the lee by `bends` at its tip and its leaflets by `streams`, and it bobs by `bobs`; and
   * each bunch of its leaflets shivers by itself, by `shivers`.
   */
  inTheWind: { hangs: [0.1, 0.95], bends: 0.75, streams: 1.15, bobs: 0.085, shivers: 0.07 },
} as const;
