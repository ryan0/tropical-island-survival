// The island's other plants (the palms and the grass have their own files), and the things lying
// on the ground under them. Sizes and distances are metres; a height is the ground's, above
// still sea level. A plant's size is a multiple of its model's.

import type { CrownsThatMeet } from '../standing-room';

export interface PlantKindConfig {
  /** At most this many are planted, in at most this many tries. */
  count: number;
  tries: number;
  /** It grows on ground between these heights. */
  ground: readonly [lowest: number, highest: number];
  /** How far it reaches from its foot. */
  reach: number;
  /** It is not drawn beyond this distance. */
  shownWithin: number;
  /** It is drawn with its simpler model from this distance on; 0 for a kind with only one model. */
  simplerBeyond: number;
  /** And, for a tall kind that has one, with the shape for the furthest of it from this distance on. */
  fartherBeyond?: number;
  castsShadow: boolean;
  /** No two of the kind stand nearer than this, for each of their sizes; left out for no rule. */
  apart?: number;
  /**
   * For a kind that comes in groups: so many of it find a spot of their own, and every one after
   * them comes up within so many metres of one of those, as a plant spreads by its roots and its
   * seed and as the sea lays what it carries against what it left before. So the groups are of
   * every size, a few large and many small, with open ground between them. (Each spot chosen
   * alone, a kind was "dotted evenly", like a planted border; and each beside any there was, the
   * first few groups took all of it.) `beside` names kinds planted before it that it gathers by
   * as it does by its own.
   */
  gathers?: { groups: number; within: number; beside?: readonly string[] };
  /** For a long thing the sea laid down: how far it lies at most off the line of the shore (radians). */
  liesAlongTheShore?: number;
  /**
   * The side of the squares its meshes are cut into, where the usual would make more draws of a
   * kind that is few and large than the simpler shape drawn sooner saves.
   */
  cellSize?: number;
  /**
   * For a kind with a shape for close up: its squares within this many metres of the eye are
   * drawn with it. Left out for a kind that has none.
   */
  closeUpWithin?: number;
  /**
   * Whether it lies along the ground: it is then tilted to the slope under its own length and
   * breadth, and is not set down where the ground curves away from under it
   * (`plantsConfig.lyingThings`). Left out for what stands, which stands upright on any slope.
   */
  liesOnTheGround?: boolean;
  /**
   * For a long thing that lies on the ground: whether its whole length keeps clear of bushes,
   * trunks and logs, and not its middle only.
   */
  keepsItsLengthClear?: boolean;
  /**
   * Whether the ground is dark where it touches (touch-shades/): for the hard things that stand or
   * lie on it.
   */
  touchesTheGround?: boolean;
  /**
   * How much one of the kind differs from the next in its form, over and above its size: how
   * far it may lean from upright (radians), and between what shares of its size it is across,
   * each way by itself, and tall. Left out, a kind leans by a few degrees and is within a
   * sixth of its size each way: which, for a kind that is one model, is the same thing
   * everywhere.
   */
  variesInForm?: {
    leans: number;
    across: readonly [least: number, most: number];
    tall: readonly [least: number, most: number];
  };
  /**
   * How one of the kind stands, for the room it asks for among the others (standing-room.ts):
   * its storey, how far its wood reaches at the ground, and the heights its leaves begin at and
   * reach to, all for one of size 1. Left out for what merely lies on the ground.
   */
  stands?: {
    storey: 'tree' | 'shrub' | 'ground';
    wood: number;
    leaves: readonly [from: number, to: number];
    creeps?: boolean;
    crownsMeet?: CrownsThatMeet;
  };
}

/** A stick of driftwood, of whichever of the three shapes: thin, and not seen from far. */
const STICK_OF_DRIFTWOOD: PlantKindConfig = {
  liesOnTheGround: true,
  keepsItsLengthClear: true,
  touchesTheGround: true,
  count: 22,
  // (thin as it is, the grass keeps off it)
  stands: { storey: 'ground', wood: 0.06, leaves: [0, 0.1] },
  tries: 20000,
  gathers: { groups: 8, within: 1.9, beside: ['driftwood', 'driftwoodLog'] },
  // (each stick is one shape, and two of it a stride apart are seen to be copies: a heap is of different pieces)
  apart: 3.2,
  liesAlongTheShore: 0.9,
  ground: [0.72, 2.6],
  reach: 1,
  shownWithin: 60,
  simplerBeyond: 6,
  castsShadow: true,
};

export const plantsConfig = {
  /**
   * What a tree heliotrope's leaves' colour is multiplied by: a grey, silvered sage, where its
   * photograph's leaf, lit by the island's sun, was lime. (Its average measured as the
   * photographs' does; its lit leaves were yellower and brighter than any of theirs.)
   */
  heliotropeLeavesTint: [0.9, 0.94, 1.18],
  /**
   * And a Cordia's: its crown in the sun measured as light as its photographs' and a third
   * short of their blue (95 129 43 against 107 135 63 and 88 108 58), a lime among the others.
   */
  cordiaLeavesTint: [0.97, 0.96, 1.3],
  /** A washed-up lump of coral's surface, as a rock's is drawn (rocks/rock-colour.glsl). */
  coralLumpSurface: { scale: 4, relief: 0.8, pit: 0.5, bare: 0.6, bleach: 0.45, barnacle: 0 },

  /**
   * What falls from a palm lies under it: the chance that a spot tried for a fallen frond, or for
   * a nut, takes one, out in the open and under a palm's crown. And the share of the nuts that
   * have lain long enough to weather grey.
   */
  fallenFromPalms: {
    fronds: [0.04, 0.9],
    /**
     * The share of the leaves under a tree that fell lately: still green, and gone yellow. (At
     * seven green in a hundred they were "sprinkled evenly... like confetti" to a critic, who
     * found the yellow "nearer the photographs' new fall".)
     */
    leavesStillGreen: 0.03,
    leavesGoneYellow: 0.1,
    // (and rather more under the middle of a crown, where a bunch hangs: `nutsUnderTheBunch`.
    // At nine in ten there, three times the rest of the crown's, each palm had a knot of nuts at
    // its foot: with the heaps somebody had gathered, "the piles of coconuts are not natural",
    // Ryan, 7 December 2026. There are no heaps now: a player may come to make their own.)
    nuts: [0.01, 0.3],
    nutsUnderTheBunch: 0.5,
    nutsOnTheTidesLine: 0.12,
    /** The middle of a crown, for that: within this share of its reach. */
    theBunchIsWithin: 0.4,
    shareOfNutsWeathered: 0.6,
    /** How far the husk's picture is brought towards its mean colour, 0 to 1. */
    husksFibresSoftened: 0.45,
    trunks: [0.02, 0.3],
    sprouts: [0.015, 0.45],
  },

  /**
   * A scanned limb of driftwood wears bare wood's grain over its own picture (wood-grain.ts):
   * the photograph of a bleached branch (`tones.driftwood`), laid so many times round the limb
   * and so many times a metre along it; that picture's mean lightness, toned (0 to 1); and how
   * dark its cracks may make the wood, as a share of the wood's own colour. (Its cracks at
   * their own black were "thin black lines that kink at angles... the most artificial thing"
   * near the eye, where a limb's knots turn them; all of it weakened, "the grain barely shows".)
   */
  driftwoodsGrain: { round: 3, alongAMetre: 1.4, mean: 0.6, darkestCrack: 0.74 },

  /** A fallen nut of this size and over is an old husk, open and empty (things-on-the-ground.ts): about one in four. */
  emptyHusks: { fromSize: 0.155, grown: 1 },
  /** A stump of this size and over is one snapped higher up (broken-palms.ts), of its own model's size. */
  tallStumps: { fromSize: 1.12, grown: 1.2 },

  /** Nothing is planted this near the hut or the footpaths. */
  clearOfHut: 6.5,
  clearOfPaths: { waistHighAndOver: 2.1, underfoot: 0.7 },
  /**
   * The kinds that stand as mounds beyond where they are shown as themselves (far-shapes.ts),
   * and each one's colour from afar: what its mound's is multiplied from. Measured against the
   * kind itself drawn that far off, in the sun at noon.
   */
  fromAfar: {
    // (set beside the plants drawn as themselves from as far, across the lagoon, 24 December 2026)
    colours: {
      beachShrub: [0.2, 0.27, 0.145],
      scrubBush: [0.19, 0.26, 0.14],
      beachSunflower: [0.23, 0.29, 0.145],
      screwPine: [0.24, 0.31, 0.21],
      treeHeliotrope: [0.255, 0.28, 0.23],
    },
    /**
     * A mound's reach and height as shares of its plant's own: a plant is not full to its
     * furthest leaf, and a mound as wide as a loose bush of scrub was a green hill.
     */
    mound: { reach: 0.84, height: 0.9 },
    /**
     * A plant whose leaves begin higher than this (m) stands on a trunk there: a narrow mound of
     * its own, so wide at the foot for a plant of size one, and up into the leaves by so much.
     * (Without one a pandanus across the lagoon was a dark ball in the air.)
     */
    trunk: { underLeavesFrom: 0.7, reach: 0.42, intoItsLeaves: 0.6, colour: [0.3, 0.24, 0.17] },
  },
  /**
   * A thing that lies along the ground is not set down where the ground under its middle or its
   * sides is further than this (m) from the plane through its two ends: over a hollow it would
   * bridge, and over a crest be half buried. (Set level at the height under its middle, with a
   * chance tilt, a frond or a creeper on the slope of a beach had one end in the air.)
   */
  lyingThings: { groundCurvesAtMost: 0.12 },

  /**
   * The belts the plants grow in, in metres behind the back of a beach (islet-zones.ts,
   * docs/ISLET.md). Each pair is for a shore in the lee and for one the sea beats on hardest:
   * where the hedge of scrub begins and how deep it is; how far the creepers run out onto the
   * beach in front of it; and where the belt of small trees ends. On the lagoon's side the whole
   * of it is a fringe a few metres deep.
   */
  /**
   * What each photograph's colours are multiplied by to make the leaf's own colour of them (red,
   * green, blue): the camera's exposure taken out, so that the island's sun lights the leaf as it
   * lights everything else. Set by measuring our leaves in sun against photographs of the plant in
   * sun (tools/look/).
   */
  tones: {
    // (against eight photographs of the bush, 1.17 to 1.57 of green to red and 0.21 to 0.63 of blue
    // to green, middle 1.37 and 0.36: with less blue ours measured 1.44 and 0.28. Lighter in red
    // and green by a twentieth since the sky was taken out of its photograph, `asANaupakasLeaf`)
    naupakaLeaf: [0.6, 0.625, 0.35],
    // (its photograph is of a leaf with the sun behind it, a bright yellow-green. Its lit leaves were
    // 224 254 83 in the sun, neon, where five photographs' are about 180 200 115)
    crinum: [0.67, 0.645, 1],
    // (its photograph is in hard sun, its fibres near white)
    coconutHusk: [0.72, 0.7, 0.68],
    // (its photograph is under cloud; a little under the sand's own lightness with the sun on it)
    driftwood: [0.9, 0.9, 0.9],
    // (Pisonia's leaf, dead: what each fallen leaf's own colour then multiplies)
    fallenLeaf: [0.86, 0.74, 0.5],
    // (and what a leaf lately fallen multiplies that by again to be green: greener than the
    // dead leaf's olive, and no lighter. At 0.7 1.0 0.82, and lighter, it was a parrot's green
    // among the browns; at 0.8 0.98 0.74 still "one saturated green", bright in deep shade)
    fallenLeafStillGreen: [0.86, 0.96, 0.72],
    // (pale and a little grey: measured against two photographs of the tree in sun)
    heliotropeLeaf: [0.92, 0.96, 1],
    // (a soft light green: its photograph is in open shade and bright)
    // (measured from above in the sun against a photograph of a Pisonia forest's sunlit edge,
    // 124 129 70: toned greener it was a pale mint beside the palms, 124 182 95. Toned as light as
    // that edge, the grove was one lime patch in the islet from the air and the sea, 100 114 56;
    // the photographs of whole islets have 1.2 to 1.3 of green to red, and it now 84 103 50)
    pisoniaLeaf: [0.76, 0.59, 0.47],
    // (measured against two photographs of the tree in sun: toned darker, its crown was half
    // as light as theirs and too green)
    // (and with less blue than that: from above in the sun its crowns were a pale, greyish mint
    // beside the palms)
    cordiaLeaf: [0.92, 0.65, 0.52],
    // (its photograph is of a leaf in full sun, half its light the camera's)
    arrowrootLeaf: [0.5, 0.5, 0.62],
    // (its photograph is of the shine on it: the leaf itself is a dark green)
    noni: [0.5, 0.6, 0.38],
    // (its photograph is in hard sun)
    seaPurslane: [0.74, 0.7, 0.74],
    // (a grey-green, its leaves downy: under cloud in its photograph)
    bayCedar: [0.69, 0.68, 0.76],
    // (its photograph is of a leaf's pale underside in the sun: the upper side is a deep grey-green)
    // (a grey, olive green, a fifth more green than red: at a third more it was emerald)
    pandanusLeaf: [0.47, 0.52, 0.63],
    // (a tone goes no higher than 1: its blue is `blueOfGreen`'s, below. Its photograph is of
    // leaves that were yellowing: twelve others have a fifth more green than red.)
    beachCreeper: [0.7, 0.735, 1],
    // (its photograph is under cloud, a deep even green)
    // (and in the sun half as much green again as red, and near white, where two photographs have a
    // quarter to a third: "neon". `tools/look/leaf-colour.ts --fifths`)
    beachPea: [1.0, 0.8, 0.88],
    // (likewise: 111 171 41 in the sun, where five photographs' lit leaves are 134 172 78)
    beachSunflower: [0.92, 1, 1],
  },
  /**
   * And for a photograph with none of a colour to multiply, the least share of a dot's green that
   * it has as blue: the lily's leaf was photographed with the sun behind it and has no blue at
   * all, where the photographs of the whole plant have a quarter to two fifths as much blue as
   * green (ours measured a tenth: "acid yellow-green").
   */
  blueOfGreen: {
    crinum: 0.53,
    // (a seventh as much blue as green where the photographs of its mats have about two fifths,
    // it lay on the beach "acid yellow")
    beachCreeper: 0.42,
    beachSunflower: 0.42,
  },
  /**
   * And for a photograph whose lights and darks are the camera's day and not the leaf's own: how
   * far a band of it (shares of its height, from the top) is brought towards its mean colour.
   * The lily's leaf was photographed with the sun through it, streaked with its neighbours'
   * shadows: on the plant those were "streaky dark-green mottling, like camouflage", where the
   * leaf is an even green with fine veins. (The band is the leaf's; its flowers are below.)
   */
  softened: {
    // (and then its veins, which that softened too, brought out again and further: a leaf at
    // arm's length was a smooth plastic strap, where the real one is ribbed along its length)
    crinum: { by: 0.55, rows: [0, 0.5], veinsDeepened: 1.2 },
  },
  /**
   * The share of the sun's light that reaches a leaf of a tall tree's roof in the shade of the
   * leaves above it: they let it through, and from under a real roof the leaves glow.
   */
  /** The pandanus: the share of its trees that bear a fruit, how much of the light on a leaf's far side shows through it, and the size from which a tree is an old one, of its other shape (about half are). */
  pandanus: { bearFruit: 0.4, through: [0.1, 0.14, 0.07], isOldFromSize: 1.05 },
  /** A grove tree of this size and over is an old one, of the grove's other shape: about half are. */
  groveTreeIsOldFromSize: 0.98,
  /** And a broadleaf tree likewise: about half are. */
  broadleafTreeIsOldFromSize: 1.3,
  lightInARoofsShade: 0.5,
  /** And that of a tree heliotrope, whose downy leaves let less through: with none, the whorls in its shade were black cut-outs. */
  lightInAHeliotropesShade: 0.22,
  /**
   * A bush's leaf seen from underneath gives back this share of the light its upper side does
   * (leaf-light.ts). Lit alike from both sides, a hedge from the beach was half undersides as
   * bright as its top: measured against a hedge at midday beside its sand, a fifth too light
   * through its middle tones, and "an even lime".
   */
  undersideOfABushsLeafGives: 0.7,
  /**
   * The leaves of a small plant in the open over pale sand have at least this share of the
   * lamp's full light on them, the sand throwing it back up (leaf-light.ts,
   * `lightLeavesInTheOpen`). A leaf turned from the sun, with the sky's light alone, was a
   * quarter as light as the one beside it, "black cut-outs"; with this it is "dark green and
   * still reads as a leaf", taken in five blind pairs of five (8 December 2026; at twice this
   * the plant's shaded side was as light as its lit one).
   */
  sandsLightOnALeafInTheOpen: 0.28,
  /**
   * And no leaf of a bush, a fern, a lily or a pandanus is darker than one with this share of the lamp's
   * full light (leaf-light.ts, `neverBlackInShade`): the light through the leaves above it and off
   * the pale ground. The lilies and the pandanus are `pale`: at a bush's share they glowed.
   */
  leastLightOnALeaf: { ofABush: 0.34, pale: 0.1, fern: 0.18 },
  /**
   * How far the plants of each kind differ in their greens (plant-health.ts), over what the kind's
   * own colours do: a hedge is bushes, each of its own age, soil and luck.
   */
  healthDiffers: {
    beachShrub: { warmth: 0.07, lightness: 0.1, ailing: { share: 0.12, tint: [1.1, 1, 0.87] } },
    youngBeachShrub: {
      warmth: 0.07,
      lightness: 0.08,
      ailing: { share: 0.12, tint: [1.1, 1, 0.87] },
    },
    scrubBush: { warmth: 0.07, lightness: 0.12, ailing: { share: 0.12, tint: [1.1, 1, 0.87] } },
    rosette: { warmth: 0.05, lightness: 0.08, ailing: { share: 0.14, tint: [1.14, 1.02, 0.87] } },
    beachSunflower: { warmth: 0.07, lightness: 0.1, ailing: { share: 0, tint: [1, 1, 1] } },
    vineMat: { warmth: 0.08, lightness: 0.1, ailing: { share: 0.18, tint: [1.12, 1, 0.9] } },
    peaMat: { warmth: 0.07, lightness: 0.1, ailing: { share: 0.15, tint: [1.1, 1, 0.9] } },
    // (a tree ails by a light warm shift and no more: of the shrubs' cast twice over, one in
    // seven was "the yellow tree", an autumn in an evergreen wood)
    broadleafTree: { warmth: 0.05, lightness: 0.1, ailing: { share: 0.14, tint: [1.04, 1, 0.95] } },
    treeHeliotrope: {
      warmth: 0.05,
      lightness: 0.09,
      ailing: { share: 0.12, tint: [1.04, 1, 0.95] },
    },
    groveTree: { warmth: 0.05, lightness: 0.09, ailing: { share: 0.1, tint: [1.04, 1, 0.95] } },
    screwPine: { warmth: 0.05, lightness: 0.1, ailing: { share: 0.2, tint: [1.06, 1, 0.93] } },
  },
  /** How much of the sky a leaf's skin throws back, for every leaf there is (leaf-light.ts, `skyOnItsLeaves`). */
  skyOnALeaf: {
    inTheOpen: { squarely: 0.11, atAGlance: 0.35 },
    /** In a tree's crown, looked up into, most of the sky is hidden by the leaves above. */
    inARoof: { squarely: 0.06, atAGlance: 0.22 },
  },
  /** How far the sun's light, scattered among a crown's leaves, comes round a leaf turned from it (leaf-light.ts). */
  sunComesRoundALeafInACrown: 0.4,
  /**
   * How much of the lamp's light the ground throws back up on a tree's trunk, red, green and blue
   * (bark-laying.ts): about half of what a palm gets, for litter lies under these and bare sand
   * under a palm.
   */
  lightOffTheGroundOnBark: [0.1, 0.088, 0.065],
  /**
   * The trees' barks, cut from photographs: each one's tone, how much lighter or darker than
   * its picture the wood is drawn, and the picture read again broadly for the wood's lighter and
   * darker stretches (bark-laying.ts).
   */
  // (`evened` is how far a bark's darks and lights are brought towards its mean, 0 to 1)
  barks: {
    // (the heliotrope's photograph's own tone, a shade warmer. It was drawn lighter while a
    // stem's sides faced inwards and its far wall was what was seen, lit from behind.)
    heliotrope: {
      tone: [0.96, 0.92, 0.86],
      lightened: 1,
      broad: { across: 0.31, down: 0.23, blurred: 5, share: 0.6 },
      evened: 0,
    },
    // (a warm buff-grey. The light in a crown's shade is green and blue: toned grey, its trunks
    // were bone in the sun and a cold blue-grey out of it. Its broad reading is all but sharp:
    // the lichen of its picture is then also the mottling, a hand to an arm across, that an old
    // trunk is known by from ten paces.)
    pisonia: {
      tone: [0.97, 0.925, 0.84],
      lightened: 1.01,
      broad: {
        // (once round a trunk, which its fine bark goes round five times: at a part of a turn over,
        // the stains broke off along a line up the trunk)
        across: 0.2,
        down: 0.23,
        blurred: 3.5,
        share: 0.55,
        deepened: 1.7,
        stain: [0.8, 0.81, 0.72],
      },
      evened: 0,
      winds: { climbs: 0.4, wanders: { by: 0.3, over: 1.1 } },
      softened: 0.8,
      shownFrom: [0.5, 0.77],
      foot: { upTo: 0.7, stain: [0.64, 0.61, 0.52] },
      scars: { round: 5, apart: 4.5, borne: 0.6, size: [0.25, 0.3] },
    },
    // (Cordia's photograph is in deep shade, and dark: the trunk is drawn lighter than it)
    // (toned against the green of the light under its own crown, in which it was mint; and a warm
    // grey-brown, as two trees' trunks measure, 99 86 76 and 86 91 63. In the sun it was 136 140 85,
    // "a yellow-green, clay-like skin".)
    cordia: {
      tone: [0.94, 0.8, 0.92],
      lightened: 1.95,
      // (its grain is a centimetre or two across: the broad reading is what is seen from ten paces)
      broad: { across: 0.41, down: 0.33, blurred: 0, share: 0.8, deepened: 1.7 },
      evened: 0.62,
    },
    // (a pandanus's stem is a pale grey, and its roots wear the same bark)
    pandanus: {
      tone: [1, 0.9, 0.8],
      lightened: 1.55,
      broad: { across: 0.33, down: 0.21, blurred: 5, share: 0.5 },
      evened: 0,
    },
  },
  /**
   * A kind with a shape for close up opens it by degrees: a cup of leaves is a flat card, and the
   * second layer of leaves and the stalks are nothing, at `from` metres from the eye and beyond,
   * and all are fully there by `by` metres. Every such kind's `closeUpWithin` is a little over
   * `from`, so that its squares change shapes while the two are the same.
   */
  // (from just beyond where a shrub's nearest rosettes begin to be drawn as their own leaves,
  // `rosettes.within`, to just within where those are full grown: a rosette's cup sinks under
  // its leaves over the same steps as they grow)
  closeUpOpens: { from: 4.1, by: 3.0 },
  /**
   * A shrub's twigs open from further off, and by their own distance alone: its cups open no
   * further than the leaves that take their place reach, which in a dense hedge is a stride, and
   * its twigs with them left its branches standing there as posts with flat tops.
   */
  shrubsWoodOpens: { from: 5.6, by: 4.0 },
  /** The same for a tree, whose crown is looked up into from further off than a shrub is looked down on. */
  closeUpOpensOnATree: { from: 10.5, by: 6.5 },
  /**
   * The naupaka rosettes nearest the eye are drawn as their own leaves (naupaka-leaves.ts): at
   * most so many, those within `within` metres, each grown to its full size by `grownWithin`;
   * and light on a leaf's far side shows through it tinted so.
   */
  rosettes: {
    atMost: 255,
    /** And of the hedge's young, which are few rosettes each and stand at the eye's feet a few at a time. */
    atMostOfTheYoung: 40,
    /** Of a tree's, whose crown is all round the eye when it is under it, and each rosette a great many triangles. */
    atMostOfATree: 112,
    within: 4.6,
    grownWithin: 2.0,
    /**
     * The same on a tree. Its cups stay where they are under the leaves, so its leaves may take
     * longer to grow; and they must, for in a thicket of heliotropes the few that are drawn are
     * all within a stride or two, and grown over the last quarter of that they sprang open at once.
     */
    grownWithinOnATree: 1.2,
    /**
     * And where so many stand round the eye that the pool reaches no further than an arm (by its
     * share of `within`: none at the first, all from the second), they are left as their cups: they
     * would grow from nothing to a hand's length in a few frames, right before the eye.
     */
    growOnATreeWhereReaching: [0.05, 0.55],
    through: [0.26, 0.34, 0.1],
    /** A leaf's veins and midrib are drawn so much further again from the leaf round them than its photograph has them (photographs.ts). */
    veinsDeepened: 0.9,
    /** The same for a leaf thick with down, which lets little through: lit from behind as a thin leaf is, a heliotrope's leaves near the eye were lime beside the dark ones further up its crown. */
    throughAFeltedLeaf: [0.1, 0.13, 0.05],
    /**
     * A naupaka leaf is fleshy and waxed: how much of the sun its upper side shines back where
     * it faces half way between sun and eye, how tight that shine is and how far it is
     * whitened from the sun's own colour (a glare is the sun and the sky together), how much
     * of the sky's light it gives back where it is seen at a glance, and the share of all
     * that its matt underside gives. `lampFor`: the lamp's strengths between which the glare
     * comes in, none at the first and all of it at the second: under cloud the lamp stands
     * for a broad patch of bright sky, which no leaf throws back as a glare. (A bush under
     * cloud glinted as hard as one in sun: its brightest hundredth 0.86, a photograph's
     * under cloud 0.48.)
     */
    gloss: {
      // (Half as broad again and a third weaker than it was: tight and strong, each leaf carried
      // a round white spot, "plastic", where a waxed leaf's shine is a soft band along it.)
      // (and again, on the third round's "round, plastic-looking highlight blobs": a leaf
      // "glares in sheets")
      sun: 0.28,
      tightness: 11,
      whitened: 0.65,
      lampFor: [0.35, 1.0],
      sky: 0.07,
      underside: 0.2,
      relief: 0.006,
    },
  },
  /** A spider lily this many times its model's size or more is in flower. */
  lilyFlowersFromSize: 1.02,
  /** A hedge shrub this many times its model's size or more is the tall model, which has more leaves and not larger ones. */
  tallHedgeFromSize: 1.35,
  /**
   * The hedge's young stand at the edges of its shrubs, on the side of the open beach: from
   * so far in under a shrub's outermost leaves to so far out from them at their thickest, and
   * none beyond `goneBy` (m); none further behind the hedge's front, or the lagoon's beach,
   * than `behind`; and in patches (where the ground's broad pattern of banks runs above
   * `patchAbove`, and a few between).
   */
  youngHedge: {
    thickest: [-0.3, 0.6],
    goneBy: 1.9,
    behind: 2.5,
    patchAbove: -0.15,
    shareOutsideAPatch: 0.2,
    /** The chance that a spot at a shrub's edge, in a patch, has one. */
    atMostAChanceOf: 0.7,
  },
  belts: {
    hedgeBegins: [0.5, 3],
    hedgeDeep: [5, 12],
    creepersOntoBeach: [1.5, 4],
    smallTreesEnd: [22, 26],
    lagoonFringe: 5,
  },

  kinds: {
    /** Rounded mounds of glossy paddle-leaved scrub (naupaka), packed into a hedge along the back of the beach. */
    beachShrub: {
      count: 560,
      stands: { storey: 'shrub', wood: 0, leaves: [0, 1.3] },
      tries: 90000,
      gathers: { groups: 330, within: 2.6 },
      ground: [1.25, 9],
      reach: 3.5,
      shownWithin: 170,
      simplerBeyond: 22,
      // (half of its cards again from here, each bearing two rosettes)
      fartherBeyond: 55,
      castsShadow: true,
      // (small squares, so that the shape for close up is drawn for the shrubs at hand)
      cellSize: 14,
      closeUpWithin: 7,
      // (wider than its model and lower, each by its own share: a mound of it is "much wider
      // than tall, roughly three to six times", and merges with the next. Varied at random
      // about its model's own form, squat or tall, a fresh judge took whichever bush of a pair
      // was the wider and lower, in all five pairs: two the new forms', three the old. Then
      // all of them wider and lower: five pairs of five, "one low continuous mass" against
      // "compact balls... like potted garden shrubs". Not lower than two thirds: at three
      // fifths and half as wide again a lone bush was "close to a flat pancake".)
      variesInForm: { leans: 0.1, across: [1.0, 1.42], tall: [0.66, 0.98] },
    },
    /**
     * Young naupaka at the edges of the hedge's shrubs, where it is spreading over the open
     * sand: a dozen rosettes on thin stems, a hand or two high.
     */
    youngBeachShrub: {
      // (as many as find room at the shrubs' edges)
      count: 1800,
      // (its foot is wood to the grass, which keeps off it: a tussock grew through one)
      stands: { storey: 'shrub', wood: 0.1, leaves: [0, 0.27] },
      tries: 90000,
      // (lower on the beach than the hedge: its young stand at the seaward feet of its front bushes)
      ground: [1.05, 9],
      reach: 1.2,
      // (a hand or two high: a few dots of the screen from this far, before the hedge's own
      // green. Shown to 70 m they were a dozen draws of a few thousand triangles in views that
      // have no hedge near.)
      shownWithin: 45,
      // (its simpler shape has every one of its rosettes, more roughly cut, on simpler wood: the same
      // plant to a dot from ten metres, which leaves the finer one to the few at the eye's feet)
      simplerBeyond: 10,
      castsShadow: true,
      cellSize: 14,
      closeUpWithin: 6,
      variesInForm: { leans: 0.16, across: [0.8, 1.3], tall: [0.7, 1.1] },
    },
    /** Small spreading trees, a canopy of leaf masses on bending limbs. */
    broadleafTree: {
      touchesTheGround: true,
      count: 74,
      stands: { storey: 'tree', wood: 0.3, leaves: [2.3, 5.6], crownsMeet: 'cordia' },
      tries: 40000,
      gathers: { groups: 32, within: 6.5 },
      apart: 3.6,
      ground: [2.1, 9],
      reach: 7,
      shownWithin: 420,
      // (its crown of leaves along shoots is half as many triangles again as the one it replaced)
      simplerBeyond: 33,
      fartherBeyond: 62,
      castsShadow: true,
      // (small squares, so that the shape for close up is drawn for the trees at hand)
      closeUpWithin: 11.5,
      cellSize: 24,
    },
    /** Taller and looser than the beach shrub: masses of the same leaves on leaning stems, inland. */
    scrubBush: {
      count: 185,
      stands: { storey: 'shrub', wood: 0, leaves: [0, 1.7] },
      tries: 60000,
      gathers: { groups: 58, within: 3.6 },
      ground: [1.5, 11],
      reach: 3.5,
      shownWithin: 170,
      simplerBeyond: 22,
      fartherBeyond: 55,
      castsShadow: true,
      cellSize: 16,
      closeUpWithin: 7,
    },
    /** Pandanus: a forking stem on stilt roots, every branch ending in a mop of long drooping blades. */
    screwPine: {
      touchesTheGround: true,
      count: 64,
      stands: { storey: 'tree', wood: 0.75, leaves: [1.9, 4.6] },
      tries: 40000,
      gathers: { groups: 26, within: 5 },
      ground: [1.4, 6],
      reach: 4,
      shownWithin: 200,
      simplerBeyond: 25,
      fartherBeyond: 62,
      castsShadow: true,
      // (it is three draws to a square, its leaves, its wood and its roots)
      cellSize: 20,
    },
    /** Knee-high stars of strap leaves on the ground. */
    rosette: {
      count: 120,
      stands: { storey: 'ground', wood: 0.1, leaves: [0, 1] },
      tries: 60000,
      gathers: { groups: 30, within: 2.3 },
      ground: [1.8, 10],
      reach: 2,
      shownWithin: 70,
      simplerBeyond: 12,
      castsShadow: true,
    },
    /** A dried palm frond lying under the trees. */
    fallenFrond: {
      liesOnTheGround: true,
      keepsItsLengthClear: true,
      count: 700,
      tries: 40000,
      gathers: { groups: 320, within: 1.7 },
      ground: [1.8, 9],
      reach: 3.5,
      shownWithin: 110,
      simplerBeyond: 16,
      castsShadow: false,
    },
    /**
     * A frond lately fallen, green or yellowing: one to a dozen dry ones. (Every frond on the
     * ground was long dead: "would expect to see some fallen fresher/green leaves and foliage".)
     */
    freshFrond: {
      liesOnTheGround: true,
      keepsItsLengthClear: true,
      count: 64,
      tries: 12000,
      ground: [1.8, 9],
      reach: 3.5,
      shownWithin: 110,
      simplerBeyond: 16,
      castsShadow: false,
    },
    /** A mat of creeping beach vine. */
    vineMat: {
      liesOnTheGround: true,
      count: 250,
      stands: { storey: 'ground', wood: 0, leaves: [0, 0.15], creeps: true },
      tries: 60000,
      gathers: { groups: 160, within: 3 },
      ground: [1.0, 8],
      reach: 2.5,
      shownWithin: 70,
      simplerBeyond: 14,
      // (tried casting shadows, 6 December 2026: the shadows' picture is too coarse to put a leaf's
      // shade on the sand a finger under it)
      castsShadow: false,
    },
    /** A mat of beach pea, with its yellow flowers: behind the hedge and at the scrub's edge. */
    peaMat: {
      liesOnTheGround: true,
      count: 120,
      stands: { storey: 'ground', wood: 0, leaves: [0, 0.2], creeps: true },
      tries: 60000,
      gathers: { groups: 36, within: 3 },
      ground: [1.5, 8],
      reach: 2.5,
      shownWithin: 70,
      simplerBeyond: 14,
      castsShadow: false,
    },
    /** Lumps of coral rock washed up on the beach. */
    /**
     * Leaves fallen from the trees, each a shape of its own on the painted litter, for the few
     * steps round the eye: curled, lifted off the ground, of every dead colour. (The litter is a
     * picture, and flat: "paper cut-outs", every critic of the ground said.) They are there
     * within `shownWithin` and grow in over the last three metres of it.
     */
    fallenLeaf: {
      liesOnTheGround: true,
      count: 4400,
      tries: 160000,
      ground: [1.4, 9],
      reach: 0.3,
      shownWithin: 9,
      simplerBeyond: 0,
      castsShadow: false,
      cellSize: 8,
    },
    /** A dead bush: a shrub's bare bleached frame, at the hedge's front and in the scrub. */
    deadBush: {
      count: 44,
      stands: { storey: 'shrub', wood: 0, leaves: [0, 0.9] },
      tries: 30000,
      gathers: { groups: 28, within: 2.4 },
      ground: [1.2, 9],
      reach: 1.6,
      shownWithin: 110,
      simplerBeyond: 12,
      castsShadow: true,
    },
    /**
     * Driftwood at the top of the beaches: limbs the sea threw up, bleached silver. Two large
     * pieces, a forked limb and a log (of one shape alone, "every piece is plainly the same"),
     * and three sticks. (Ninety large pieces and no sticks: "the driftwood looks great but I
     * think less would be better or else swap out some of the larger pieces with more smaller
     * sticks", Ryan, 8 December 2026.)
     */
    driftwood: {
      liesOnTheGround: true,
      keepsItsLengthClear: true,
      touchesTheGround: true,
      count: 22,
      // (the room a forked limb takes: with a thin stick's, a tuft of grass grew through its fork)
      stands: { storey: 'ground', wood: 0.45, leaves: [0, 0.3] },
      tries: 30000,
      gathers: { groups: 12, within: 4.8 },
      apart: 3.4,
      liesAlongTheShore: 0.6,
      ground: [0.9, 2.6],
      reach: 2,
      shownWithin: 140,
      simplerBeyond: 14,
      castsShadow: true,
    },
    driftwoodLog: {
      liesOnTheGround: true,
      keepsItsLengthClear: true,
      touchesTheGround: true,
      count: 14,
      stands: { storey: 'ground', wood: 0.3, leaves: [0, 0.3] },
      tries: 30000,
      gathers: { groups: 7, within: 2.6, beside: ['driftwood'] },
      apart: 3.4,
      liesAlongTheShore: 0.9,
      ground: [0.9, 2.6],
      reach: 2,
      shownWithin: 140,
      simplerBeyond: 14,
      castsShadow: true,
    },
    driftwoodStickBroken: STICK_OF_DRIFTWOOD,
    driftwoodStickCrooked: STICK_OF_DRIFTWOOD,
    driftwoodStickForked: STICK_OF_DRIFTWOOD,
    coralLump: {
      touchesTheGround: true,
      count: 520,
      tries: 80000,
      gathers: { groups: 130, within: 1.5, beside: ['driftwood', 'driftwoodLog'] },
      ground: [0.35, 1.9],
      reach: 1,
      shownWithin: 60,
      simplerBeyond: 9,
      castsShadow: true,
    },
    coconut: {
      // (460 of them were "probably too many fallen coconuts in general": a nut or two under a
      // palm in three now)
      touchesTheGround: true,
      count: 140,
      tries: 40000,
      ground: [0.72, 9],
      reach: 1,
      shownWithin: 45,
      simplerBeyond: 7,
      castsShadow: true,
    },
    /** The snapped-off foot of a palm. */
    stump: {
      touchesTheGround: true,
      count: 16,
      // (its foot is 0.45 m across at most; the rest is so that none stands against a living trunk)
      stands: { storey: 'ground', wood: 0.95, leaves: [0, 0.6] },
      tries: 20000,
      ground: [2, 8],
      reach: 2,
      shownWithin: 200,
      simplerBeyond: 9,
      castsShadow: true,
    },
    /**
     * The atoll's fern (Microsorum grossum): clumps of knee-high lobed fronds in the shade under
     * the palms and the trees, a few together where one has crept.
     */
    fern: {
      count: 200,
      stands: { storey: 'ground', wood: 0.04, leaves: [0, 0.6] },
      tries: 60000,
      gathers: { groups: 44, within: 1.9 },
      ground: [1.9, 9],
      reach: 1,
      shownWithin: 60,
      simplerBeyond: 12,
      castsShadow: false,
    },
    /** A nut that has sprouted where it fell: its first undivided leaves, knee to waist high. */
    sproutedNut: {
      touchesTheGround: true,
      count: 120,
      stands: { storey: 'ground', wood: 0.08, leaves: [0, 1] },
      tries: 40000,
      gathers: { groups: 60, within: 1.8 },
      ground: [1.3, 9],
      reach: 0.7,
      shownWithin: 70,
      simplerBeyond: 14,
      castsShadow: true,
    },
    /** A palm's trunk lying where it fell. */
    fallenTrunk: {
      liesOnTheGround: true,
      keepsItsLengthClear: true,
      touchesTheGround: true,
      count: 46,
      stands: { storey: 'ground', wood: 0.2, leaves: [0, 0.4] },
      tries: 20000,
      ground: [1.9, 8],
      reach: 3,
      shownWithin: 160,
      simplerBeyond: 11,
      castsShadow: true,
    },
    /**
     * Tree heliotrope: the silver-leaved umbrella of a tree that stands along the top of every
     * atoll's beach, behind the hedge and through it; and a low round bush of it out among the
     * creepers.
     */
    treeHeliotrope: {
      touchesTheGround: true,
      count: 100,
      stands: { storey: 'tree', wood: 0.3, leaves: [0.9, 4.2], crownsMeet: 'heliotrope' },
      tries: 60000,
      gathers: { groups: 46, within: 5.5 },
      ground: [1.1, 9],
      reach: 5,
      shownWithin: 320,
      simplerBeyond: 21.5,
      fartherBeyond: 62,
      castsShadow: true,
      apart: 3.4,
      // (small squares, so that the shape for close up is drawn for the trees at hand)
      cellSize: 16,
      closeUpWithin: 11.5,
    },
    /** The tall pale-trunked tree of the grove in the islet's middle, crown to crown. */
    groveTree: {
      // (enough that their roofs close over the grove's floor)
      touchesTheGround: true,
      count: 31,
      stands: { storey: 'tree', wood: 0.7, leaves: [4.5, 12], crownsMeet: 'high roof' },
      tries: 60000,
      ground: [1.6, 9],
      reach: 8,
      shownWithin: 520,
      // (its roof's sprays are cups only near: from further its far shape of cards serves)
      simplerBeyond: 32,
      fartherBeyond: 62,
      castsShadow: true,
      apart: 6.2,
      // (small squares, so that the stems' shape for close up is drawn for the trees at hand)
      cellSize: 20,
      closeUpWithin: 11.5,
    },
    /** Beach sunflower: scrambling thickets at the wood's edge behind the hedge and at the lagoon's. */
    beachSunflower: {
      count: 44,
      stands: { storey: 'shrub', wood: 0, leaves: [0, 1.15] },
      tries: 40000,
      gathers: { groups: 16, within: 3.6 },
      ground: [1.5, 9],
      reach: 2.4,
      shownWithin: 150,
      simplerBeyond: 18,
      castsShadow: true,
      apart: 2.2,
      cellSize: 16,
      closeUpWithin: 7,
    },
    /**
     * Polynesian arrowroot: hip-high stalks, each holding out one wide leaf cut into long lobes, in
     * half shade behind the hedge and under the palms.
     */
    arrowroot: {
      count: 90,
      stands: { storey: 'ground', wood: 0.06, leaves: [0.2, 1.1] },
      tries: 14000,
      gathers: { groups: 26, within: 1.7 },
      ground: [1.7, 9],
      reach: 1.6,
      shownWithin: 60,
      simplerBeyond: 8,
      castsShadow: true,
      variesInForm: { leans: 0.12, across: [0.75, 1.2], tall: [0.7, 1.15] },
    },
    /**
     * Bay cedar: a dense grey-green bush of upright twigs and small narrow leaves, on the open sand
     * at the hedge's front and at the lagoon's edge.
     */
    bayCedar: {
      count: 95,
      stands: { storey: 'shrub', wood: 0, leaves: [0, 1.2] },
      tries: 60000,
      gathers: { groups: 34, within: 2.5 },
      ground: [1.05, 7],
      reach: 1.8,
      shownWithin: 150,
      simplerBeyond: 15,
      castsShadow: true,
      apart: 1,
      variesInForm: { leans: 0.1, across: [0.85, 1.3], tall: [0.7, 1.15] },
    },
    /**
     * Sea purslane: a low mat of red runners and small fleshy leaves on the sand at the lagoon's edge
     * and, less, at the top of the ocean's beach.
     */
    seaPurslane: {
      count: 150,
      stands: { storey: 'ground', wood: 0, leaves: [0, 0.14], creeps: true },
      tries: 60000,
      gathers: { groups: 36, within: 1.8 },
      ground: [0.75, 3],
      reach: 1.1,
      shownWithin: 50,
      simplerBeyond: 8,
      castsShadow: false,
      // (near enough to one another to close up into one mat)
      apart: 0.42,
      liesOnTheGround: true,
      variesInForm: { leans: 0, across: [0.8, 1.25], tall: [1, 1] },
    },
    /**
     * Noni: a shrub of the shade, chest to head high, with leaves as long as a forearm and pale
     * lumpy fruit.
     */
    noni: {
      count: 46,
      stands: { storey: 'shrub', wood: 0.12, leaves: [0.15, 1.75] },
      tries: 14000,
      gathers: { groups: 18, within: 3 },
      ground: [1.7, 10],
      reach: 2,
      shownWithin: 85,
      simplerBeyond: 8,
      castsShadow: true,
      apart: 1.5,
      variesInForm: { leans: 0.08, across: [0.8, 1.2], tall: [0.75, 1.2] },
    },
  } satisfies Record<string, PlantKindConfig>,
} as const;
