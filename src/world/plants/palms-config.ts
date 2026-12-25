import type { Rgb } from '../../core/maths';

// The coconut palms. Sizes and distances are metres; a height is the ground's, above still sea
// level. A palm's size is a multiple of its shape as given here. Colours are red, green, blue,
// multiplying the pictures'; angles are radians.

/** The four shapes of trunk, in the order they are built and drawn. */
export const TRUNK_KINDS = ['ordinary', 'tall', 'leaning', 'young'] as const;

export type TrunkKind = (typeof TRUNK_KINDS)[number];

/** A point in a trunk's own upright plane: x outwards, y up from where it meets the ground. */
type PlanePoint = readonly [x: number, y: number];

/** A number drawn at random, from `from` up to `range` more. */
export interface Spread {
  from: number;
  range: number;
}

export interface TrunkConfig {
  /** The line of the trunk: a curve from its foot, drawn towards `bend`, to its top. */
  foot: PlanePoint;
  bend: PlanePoint;
  top: PlanePoint;
  /** How thick it is, as a multiple of the usual. */
  girth: number;
  size: Spread;
  /** It leans at random by up to half this either way, on top of the lean of its shape. */
  lean: number;
  /** The size of its crown, at random or always the same. */
  crown: Spread | { always: number };
  /** Its fronds' size, as a multiple of the crown's. */
  frondSize: number;
}

/** How a palm of one kind is chosen: it is the first whose bound its random number is below. */
export interface KindChance {
  kind: TrunkKind;
  below: number;
}

/**
 * How palms come in groups: so many stand on a spot of their own, and every one after them from so
 * near to so far from one of those, and no nearer than `apart` to any (m).
 */
export interface PalmGroups {
  groups: number;
  within: readonly [nearest: number, furthest: number];
  apart: number;
}

export interface TrunkDetail {
  segmentsAlong: number;
  segmentsRound: number;
  /**
   * The heights above the ground (m) of rings of corners added at its foot, lowest first: a
   * trunk's own are evenly spaced, half a metre apart, and a foot that spreads in a hand's
   * height had one of them in it. None for a trunk seen only from afar.
   */
  ringsAtItsFoot: readonly number[];
  coconutSegmentsRound: number;
  coconutSegmentsDown: number;
  isBunchOneLump: boolean;
  /** How many feet of fallen fronds stand round its top. */
  oldFrondStubs: number;
}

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
  /** How far the trade wind has swept it, from the least to the most (`fronds.swept`). */
  swept: readonly [least: number, most: number];
  /** Its fronds have lost leaflets to storms, an old one the most: up to this share of its width (none if left out). */
  torn?: number;
}

export const palmsConfig = {
  /** At most this many palms are planted, in at most this many tries; three more stand on the sandbank. */
  count: 184,
  tries: 60000,
  /** They grow on ground between these heights. */
  ground: [1.5, 8],
  /** No two palms stand closer than this, but for those of a group. */
  apart: 2.7,
  /**
   * They rise in twos to fives from nearly one foot, as nuts come up where they fell, each bending
   * away from the rest by up to half `leansOutWithin` to either side; with open ground between the
   * groups. (Each on a spot of its own they were spaced as in an orchard.)
   */
  gathers: { groups: 78, within: [1.3, 3.6], apart: 1.25, leansOutWithin: 1.4 },
  /** No palm stands this near the hut, the footpaths or a rock. */
  clearOfHut: 6,
  clearOfPaths: 2.2,
  clearOfRocks: 0.4,
  /** A spot is planted with this chance, and up to `plantedNearHome` more the nearer home it is. */
  plantedAnywhere: 0.35,
  plantedNearHome: 0.65,
  /** Where the sandbank's palms stand, from its middle: x, z. */
  onTheSandbank: [
    [2, 1],
    [-4, -2],
    [1, 6],
  ],

  /**
   * None stands where more than this much of the grove of tall trees is over it (islet-zones.ts);
   * and of the spots less than so many metres behind the back of the ocean beach, where the
   * hedge takes the salt, this share are planted.
   */
  noneUnderGrove: 0.25,
  saltFront: 5,
  shareInSaltFront: 0.8,

  /**
   * Of the palms of home's own shore, this share are left standing in a gap between two stands
   * (islet-zones.ts, `palmStand`), where the broadleaved trees take their place.
   */
  shareInAGap: 0.35,

  /** Ground lower than this is the edge of the beach. */
  beachBelow: 2.7,
  // Palms at the edge of the beach mostly lean out over it; inland they grow tall to reach the light.
  kindsOnTheBeach: [
    { kind: 'leaning', below: 0.62 },
    { kind: 'young', below: 0.67 },
    { kind: 'ordinary', below: 0.9 },
    { kind: 'tall', below: 1 },
  ] satisfies readonly KindChance[],
  kindsInland: [
    { kind: 'tall', below: 0.4 },
    { kind: 'ordinary', below: 0.78 },
    { kind: 'young', below: 0.9 },
    { kind: 'leaning', below: 1 },
  ] satisfies readonly KindChance[],
  /** A leaning palm on the beach leans out to sea, turned at random by up to half this either way. */
  seawardSpread: 1.2,

  // (Each kind stands from three fifths to one and a third times its shape's height: within a
  // third of one another, a shore of them from the sea was "a picket row of palms all the same
  // size".)
  trunks: {
    /** A gentle curve. */
    ordinary: {
      foot: [0, -0.4],
      bend: [0.2, 3.6],
      top: [1.7, 7.0],
      girth: 1.0,
      size: { from: 0.62, range: 0.74 },
      lean: 0.22,
      crown: { from: 0.92, range: 0.2 },
      frondSize: 1,
    },
    /** Tall and slender, nearly straight. */
    tall: {
      foot: [0, -0.4],
      bend: [0.9, 5.2],
      top: [0.7, 10.0],
      girth: 0.85,
      size: { from: 0.62, range: 0.74 },
      lean: 0.22,
      crown: { from: 0.92, range: 0.2 },
      frondSize: 1,
    },
    /** Leaning far out, then turning up. Its shape leans enough; it leans less at random. */
    leaning: {
      foot: [0, -0.4],
      bend: [2.9, 1.7],
      top: [4.6, 6.4],
      girth: 1.0,
      size: { from: 0.62, range: 0.74 },
      lean: 0.12,
      crown: { from: 0.92, range: 0.2 },
      frondSize: 1,
    },
    /** Young: short and stout, with big fronds for its size. */
    young: {
      foot: [0, -0.3],
      bend: [0.1, 1.3],
      top: [0.5, 2.7],
      girth: 1.25,
      size: { from: 0.8, range: 0.55 },
      lean: 0.22,
      crown: { always: 1.05 },
      frondSize: 1.15,
    },
  } satisfies Record<TrunkKind, TrunkConfig>,
  /**
   * A palm's age, by its own spot. A coconut's crown is full grown in its first few years and its
   * trunk goes on for eighty: so an old palm is a taller trunk under the same crown, and the crown
   * follows the palm's size only so far (`crownFollowsSize`: 1 is as much as its trunk does, 0 not
   * at all). `share` of them are old, their trunks drawn out by `taller` and their crowns a little
   * worn; the rest are drawn out by less. (Every palm of the home shore had the one height for its
   * crown, crowns growing with their trunks: from the sea "a picket row", each a large mop on a
   * short post, where a photographed shore has a few old palms standing out over the rest.)
   */
  ages: {
    crownFollowsSize: 0.45,
    share: 0.2,
    old: { taller: { from: 1.55, range: 0.5 }, crown: 0.88 },
    others: { taller: { from: 1.02, range: 0.34 }, crown: 1 },
  },
  /**
   * What each trunk has of its own beside its shape (palms-in-the-wind.ts): it is slimmer by a
   * share of its thickness, from the least to the most; bowed to one side by up to `bows` halfway
   * up and winding by up to `winds` (m, for a palm of size 1); and bears each of its shape's
   * bunches of nuts with the chance `bunchesBorne`.
   * Its bark is multiplied by `heart` at its very top, for the brown fibre that its fronds'
   * stalks stand in. (Pale to its end, it was a bare post between the stalks of an upright crown.)
   */
  trunkOfItsOwn: {
    slimmer: [-0.04, 0.4],
    bows: 0.34,
    winds: 0.16,
    bunchesBorne: 0.6,
    heart: [0.5, 0.36, 0.24],
  },
  /**
   * How a palm leans and sways before the wind (palms-in-the-wind.ts), its trunk as one curve from
   * its foot. A crown ten metres over the sea is moved by `leans` at a full wind (m), and a taller
   * one by more, as its height times the root of its height; `rings` of it to and fro at the
   * trunk's own beat, half as far across the wind as along it, and the rest with the gusts, down
   * the wind. (`beats` is in radians a second for a height of a metre, and a taller one is slower,
   * by the root of its height.) Heights are taken from `from` over the sea, about as high as the
   * ground they stand on goes: a palm with no trunk yet stands still.
   */
  sways: { from: 4, leans: 0.15, rings: 0.3, beats: 6.5 },

  /** A trunk's thickness where it enters the ground, from its middle, for a palm of size 1 (m): the ground is marked by it (tree-cover-map.ts). */
  footRadius: 0.48,
  /**
   * A palm's foot: over and above its trunk's long swelling, it spreads by this share of its
   * thickness where it enters the sand, the spread wearing off over so many metres up it (a
   * hand's height); and it stands out in so many knobs round it, by this share, where its roots
   * break out. (A trunk met the ground as a smooth cone: "the ground at base of tree... should
   * more visually match the fact there is a tree sprouting from it", Ryan, 7 December 2026. A
   * skirt of roots drawn round it as a shape of its own, fifteen roots and then twenty-three
   * uneven ones, was a pleated curtain both times, and is out.)
   */
  // (over two hands' height: over one it was "concave, like the base of a chess pawn", where a
  // palm thickens gradually)
  // (And then with rings of corners enough at its foot to have a shape there at all, 8 December
  // 2026: it had been a straight cone from the ground to half a metre up, whatever these said.
  // Its swelling is `spreads` over `spreadsWithin`, less `tucksIn` of that over `tucksInWithin`
  // at the sand; its knobs are its root band's, dying out by `knobbedWithin`; all of it is
  // greater on one side than the other by `lopsidedBy`; and a trunk leaves the ground leaning
  // out by `leansAtMost` for each metre up, at most. With `tucksIn` at 0.3 it won five blind
  // pairs of five from the cone and was still "a lathe-turned bowl bottom", where a real foot
  // "is widest at or within a few centimetres of the ground"; spread again in its last hand's
  // breadth, as a skirt of roots, it stood on a plinth; and half as wide again on one side as
  // the other it was "a cone cut on the slant".)
  foot: {
    spreads: 0.4,
    spreadsWithin: 0.3,
    tucksIn: 0,
    tucksInWithin: 0.06,
    lopsidedBy: 0.2,
    knobs: 6,
    knobbedBy: 0.075,
    knobbedWithin: 0.14,
    leansAtMost: 0.36,
  },
  /** The trunks close up, and the simpler ones drawn further away. */
  trunkDetail: {
    // (round enough that a trunk at arm's length has no corners: drawn for the palms at hand)
    closeUp: {
      segmentsAlong: 14,
      // (enough that a knob of its root band is not a corner: of sixteen, a foot met the sand in
      // straight cuts)
      segmentsRound: 26,
      // (the upper ones for a leaning palm, which turns upward in its first metre)
      ringsAtItsFoot: [0, 0.04, 0.09, 0.16, 0.26, 0.4, 0.62, 0.9, 1.3],
      coconutSegmentsRound: 8,
      coconutSegmentsDown: 6,
      isBunchOneLump: false,
      oldFrondStubs: 5,
    },
    full: {
      segmentsAlong: 12,
      segmentsRound: 7,
      ringsAtItsFoot: [0, 0.1, 0.28, 0.6],
      coconutSegmentsRound: 6,
      coconutSegmentsDown: 4,
      isBunchOneLump: false,
      oldFrondStubs: 5,
    },
    simpler: {
      segmentsAlong: 5,
      segmentsRound: 5,
      ringsAtItsFoot: [],
      coconutSegmentsRound: 4,
      coconutSegmentsDown: 2,
      isBunchOneLump: true,
      oldFrondStubs: 0,
    },
  } satisfies Record<string, TrunkDetail>,
  /**
   * The bark is a photograph of one long run of a coconut trunk (photographs.ts): twelve leaf-scar
   * rings in two thirds of a metre, a hand's breadth of its girth, made to run on into itself
   * both ways (tools/plant-pictures/cut-recipes.ts). It is laid so many times along a trunk and
   * so many round it. Its colours are multiplied by `tone`, which takes the camera's exposure
   * out, and a phone's blue.
   */
  bark: {
    size: [1536, 384],
    metresAlong: 0.67,
    timesAlong: 11,
    timesRound: 8,
    tone: [0.76, 0.75, 0.74],
    /**
     * How much of the lamp's light the sand throws back up on a trunk (bark-laying.ts). Without
     * it a trunk's shaded side was 33 39 45, where photographs of palms on sand have 55 to 105.
     */
    offTheGround: [0.19, 0.175, 0.135],
    /**
     * The picture read again broadly (so many times its usual laying, along and round) and
     * blurred, for the trunk's lighter and darker stretches, mixed in by its share.
     */
    broad: { along: 0.23, round: 0.4, blurred: 5, share: 0.85 },
    /** The rings are moved along the trunk by up to this share of the picture's length, over so much of it. */
    ringsVary: { by: 0.25, over: 0.8 },
    /**
     * A trunk from its foot to its top: its shade at the ground, fading out by so far up it (as
     * a share of its length), and under the crown, coming in from so far up.
     */
    /**
     * The band of root stubs at a trunk's foot (root-stubs.ts): their picture (two hands'
     * breadths of a real foot's) is laid `round` times round a trunk for each time the bark's
     * is, fourteen times in all, and once up every `tall` metres; they are all there at the
     * sand and gone by `goneBy` over it, higher in the bark's cracks and along an edge that
     * wanders. (A palm's foot is at its model's own level. Darker and browner they were "too
     * dark and too brown-black", where real stubs "are the same weathered grey as the trunk".)
     */
    rootStubs: {
      round: 1.75,
      tall: 0.24,
      groundAt: 0,
      goneBy: 0.14,
      higherInCracks: 0.07,
      wanders: 0.16,
      tone: [1.12, 1.08, 1.02],
      share: 0.95,
    },
    upTheTrunk: {
      foot: { shade: [0.64, 0.6, 0.52], to: 0.2 },
      // (and darker again in its last hand's height, where its roots break out: its shade at
      // the sand, wearing off over so many metres)
      // (lightly, now that its root stubs are a picture's: root-stubs.ts)
      rootBand: { shade: [0.9, 0.9, 0.88], within: 0.13 },
      underCrown: { shade: [0.82, 0.76, 0.66], from: 0.66 },
    },
    /**
     * From palm to palm: each trunk's own lightness, between these, and its own cast, between
     * a cool grey and a warm one. (Every trunk was the one cream: "not enough variation from
     * tree to tree", Ryan, 7 December 2026.)
     */
    fromPalmToPalm: {
      lightness: [0.74, 1.04],
      cool: [0.95, 0.98, 1.03],
      warm: [1.05, 0.98, 0.87],
    },
  },
  /**
   * Coconuts hang under the crown in bunches, set round the trunk this far apart (in radians) and
   * out from it. (They were three to a palm, each twice the size of a real one: "bare balls on a
   * smooth pole", a judge beside photographs, 22 December 2026.)
   */
  coconuts: {
    bunches: 3,
    nutsInABunch: 4,
    radius: 0.13,
    /** How much taller a coconut is than it is wide. */
    tallness: 1.25,
    apart: 2.1,
    out: 0.33,
    belowTop: 0.3,
    /** How far a nut stands from the middle of its bunch, and how far the lowest hangs below the first. */
    crowded: 0.11,
    hangs: 0.34,
    /** From afar a bunch is one lump, so big. */
    asOneLump: 0.21,
    /** Bunch by bunch: green, turning, and ripe. */
    colours: [
      [0.62, 0.84, 0.44],
      [0.74, 0.84, 0.44],
      [0.72, 0.64, 0.42],
    ] satisfies readonly Rgb[],
  },
  /** The feet of fronds that fell, round the top of the trunk, the first so far below it and each a little lower. */
  oldFrondStubs: {
    length: 0.5,
    radiusAtTrunk: 0.13,
    radiusAtEnd: 0.055,
    leansOut: 0.62,
    belowTop: 0.42,
    eachLower: 0.045,
    colour: [0.6, 0.54, 0.42],
  },

  fronds: {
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
     * to each other in a clump have the same: palms.ts, `formOf`.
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
      arch: { youngest: 0.25, oldest: 0.98, grownBy: 0.45, range: 0.4 },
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
    size: { from: 0.86, range: 0.28 },
    brightness: { from: 0.73, range: 0.31 },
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
     * A frond is glossy, and mirrors the sky (leaf-light.ts, `skyOnItsLeaves`). In photographs a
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
     * From palm to palm ("need more variation", Ryan, 7 December 2026), besides its form: its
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
  },

  /**
   * The palms of the shore across the lagoon, planted after the rest and thicker the further from
   * home: so many more, in at most so many tries, by the same rules but for these. A real motu's
   * are a wall of crowns from end to end, where ours stood one by one with the sky between them
   * (22 December 2026). They are of the taller kinds, their trunks drawn out taller yet by so
   * much and their crowns no larger for it, as palms that race each other to the light are.
   */
  away: {
    count: 150,
    tries: 60000,
    ground: [1.2, 8],
    apart: 2.3,
    gathers: { groups: 66, within: [1.3, 3.6], apart: 1.25 },
    /** A spot is planted with this chance beside home, and with every chance on the narrow arms furthest from it. */
    plantedNearHome: 0.05,
    shareInSaltFront: 1,
    kinds: [
      { kind: 'tall', below: 0.42 },
      { kind: 'ordinary', below: 0.76 },
      { kind: 'leaning', below: 0.92 },
      { kind: 'young', below: 1 },
    ] satisfies readonly KindChance[],
    taller: { from: 1.05, range: 0.55 },
    /**
     * And their young, thick under them: up to so many, larger than those at home by so much.
     * They are what closes a real grove to the eye from the ground to the crowns.
     */
    young: { count: 130, tries: 12000, larger: 1.65 },
  },

  /**
   * Young palms with no trunk yet: a fountain of fronds from the ground, knee high to twice a
   * man's height, come up from nuts that fell near the grown palms (docs/ISLET.md; a grove that
   * nobody clears is full of them). At most so many, each so far from a grown palm and from the
   * next young one; its fronds so many, a share of a grown frond's size, pitched so far up from
   * level (in radians) and arched so much, and the bright green of new leaf.
   */
  young: {
    count: 56,
    tries: 6000,
    fromAGrownPalm: [1.6, 7.5],
    apart: 1.7,
    ground: [1.5, 8],
    /** None comes up nearer the open beach than this many metres behind its back: alone on the sand in front of the hedge, as tall as a man, one had "no reason to be there". */
    behindOceanBeach: 5,
    clearOfHut: 5.5,
    clearOfPaths: 1.6,
    clearOfRocks: 0.4,
    fronds: 7,
    size: { from: 0.2, range: 0.46 },
    /** At 1 as many are of any size as of the next; higher, the fewer are large. */
    fewAreWellGrown: 1.7,
    pitch: { from: 0.8, range: 0.55 },
    arch: { from: 0.75, range: 0.35 },
    brightness: { from: 0.88, range: 0.24 },
    tint: [1.1, 1.06, 0.93],
    /** Its fronds spring from this far above the ground. */
    footHeight: 0.08,
    /** The room one takes among the other plants: its wood, its fronds' reach and its height. */
    standsAs: { wood: 0.12, crown: 1.2, height: 2.4 },
  },

  /** How far a palm's crown can reach from its own middle, and its trunk from its foot. */
  reach: 13,
  trunksReach: 23,
  /** Palms are drawn with their simpler shapes from this distance on, and their fronds simpler yet from the second. */
  simplerBeyond: 28,
  acrossTheLagoonBeyond: 75,
  /** And simplest from here on, where a frond is some 25 dots of a phone's screen long. */
  onTheFarShoreBeyond: 150,
  /** A trunk is drawn with its shape for close up within this far: far enough that the change of outline is small. */
  closeUpWithin: 9,
} as const;
