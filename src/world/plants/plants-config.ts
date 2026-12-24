// The island's other plants (the palms and the grass have their own files), and the things lying
// on the ground under them. Sizes and distances are metres; a height is the ground's, above
// still sea level. A plant's size is a multiple of its model's.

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
    crownsMeet?: boolean;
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
  ground: [0.9, 2.6],
  reach: 1,
  shownWithin: 60,
  simplerBeyond: 0,
  castsShadow: true,
};

export const plantsConfig = {
  /**
   * What falls from a palm lies under it: the chance that a spot tried for a fallen frond, or for
   * a nut, takes one, out in the open and under a palm's crown. And the share of the nuts that
   * have lain long enough to weather grey.
   */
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

  /** Nothing is planted this near the hut or the footpaths. */
  clearOfHut: 6.5,
  clearOfPaths: 2.3,
  /**
   * The kinds that stand as mounds beyond where they are shown as themselves (far-shapes.ts),
   * and each one's colour from afar: what its mound's is multiplied from. Measured against the
   * kind itself drawn that far off, in the sun at noon.
   */
  fromAfar: {
    // (a lone naupaka at 240 m measures 63 95 27 as itself and 67 95 37 as its mound at these
    // colours times 1.18; in a hedge the bushes shade each other, and the mounds are darker by
    // that much)
    colours: {
      beachShrub: [0.195, 0.265, 0.145],
      scrubBush: [0.195, 0.265, 0.145],
      beachSunflower: [0.23, 0.29, 0.145],
      screwPine: [0.16, 0.205, 0.145],
      treeHeliotrope: [0.255, 0.28, 0.23],
    },
    /**
     * A mound's reach and height as shares of its plant's own: a plant is not full to its
     * furthest leaf, and a mound as wide as a loose bush of scrub was a green hill.
     */
    mound: { reach: 0.72, height: 0.9 },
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
    // to green, middle 1.37 and 0.36: with less blue ours measured 1.44 and 0.28)
    naupakaLeaf: [0.57, 0.59, 0.36],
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
    // (its photograph is of a leaf's pale underside in the sun: the upper side is a deep grey-green)
    // (a grey, bluish green)
    pandanusLeaf: [0.46, 0.6, 0.63],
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
    crinum: { by: 0.55, rows: [0, 0.5] },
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
    // (Pisonia's is pale buff-grey: its photograph is in bright light, nearly white)
    // (a warm buff-grey. The light in a crown's shade is green and blue: toned grey, its trunks
    // were bone in the sun and a cold blue-grey out of it.)
    pisonia: {
      tone: [0.78, 0.76, 0.72],
      lightened: 1.08,
      broad: {
        across: 0.27,
        down: 0.19,
        blurred: 5,
        share: 0.7,
        deepened: 7,
        stain: [0.7, 0.7, 0.63],
      },
      evened: 0,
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
  /** The same for a tree, whose crown is looked up into from further off than a shrub is looked down on. */
  closeUpOpensOnATree: { from: 13, by: 8 },
  /**
   * The naupaka rosettes nearest the eye are drawn as their own leaves (naupaka-leaves.ts): at
   * most so many, those within `within` metres, each grown to its full size by `grownWithin`;
   * and light on a leaf's far side shows through it tinted so.
   */
  rosettes: {
    atMost: 150,
    /** And of the hedge's young, which are few rosettes each and stand at the eye's feet a few at a time. */
    atMostOfTheYoung: 40,
    /** Of a tree's, whose crown is all round the eye when it is under it, and each rosette a great many triangles. */
    atMostOfATree: 56,
    within: 4.6,
    grownWithin: 3.4,
    through: [0.26, 0.34, 0.1],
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
      ground: [1.25, 9],
      reach: 3.5,
      shownWithin: 170,
      simplerBeyond: 22,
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
      // (its simpler shape is a fifteenth of its triangles, and at ten paces it is as good)
      simplerBeyond: 13,
      castsShadow: true,
      cellSize: 14,
      closeUpWithin: 6,
      variesInForm: { leans: 0.16, across: [0.8, 1.3], tall: [0.7, 1.1] },
    },
    /** Small spreading trees, a canopy of leaf masses on bending limbs. */
    broadleafTree: {
      touchesTheGround: true,
      count: 96,
      stands: { storey: 'tree', wood: 0.3, leaves: [2.3, 5.6] },
      tries: 40000,
      ground: [2.1, 9],
      reach: 7,
      shownWithin: 420,
      // (its crown of leaves along shoots is half as many triangles again as the one it replaced)
      simplerBeyond: 38,
      fartherBeyond: 62,
      castsShadow: true,
      // (small squares, so that the shape for close up is drawn for the trees at hand)
      closeUpWithin: 14,
      cellSize: 24,
    },
    /** Taller and looser than the beach shrub: masses of the same leaves on leaning stems, inland. */
    scrubBush: {
      count: 185,
      stands: { storey: 'shrub', wood: 0, leaves: [0, 1.7] },
      tries: 60000,
      ground: [1.5, 11],
      reach: 3.5,
      shownWithin: 170,
      simplerBeyond: 22,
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
      count: 360,
      stands: { storey: 'ground', wood: 0.1, leaves: [0, 1] },
      tries: 60000,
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
      count: 800,
      tries: 40000,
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
      count: 230,
      stands: { storey: 'ground', wood: 0, leaves: [0, 0.15], creeps: true },
      tries: 60000,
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
      count: 54,
      stands: { storey: 'shrub', wood: 0, leaves: [0, 0.9] },
      tries: 30000,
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
      ground: [1.2, 9],
      reach: 1,
      shownWithin: 45,
      simplerBeyond: 7,
      castsShadow: true,
    },
    /** The snapped-off foot of a palm. */
    stump: {
      touchesTheGround: true,
      count: 26,
      // (its foot is 0.45 m across at most; the rest is so that none stands against a living trunk)
      stands: { storey: 'ground', wood: 0.95, leaves: [0, 0.6] },
      tries: 20000,
      ground: [2, 8],
      reach: 2,
      shownWithin: 200,
      simplerBeyond: 0,
      castsShadow: true,
    },
    /**
     * The atoll's fern (Microsorum grossum): clumps of knee-high lobed fronds in the shade under
     * the palms and the trees, a few together where one has crept.
     */
    fern: {
      count: 260,
      stands: { storey: 'ground', wood: 0.04, leaves: [0, 0.6] },
      tries: 60000,
      ground: [1.9, 9],
      reach: 1,
      shownWithin: 60,
      simplerBeyond: 12,
      castsShadow: false,
    },
    /** A nut that has sprouted where it fell: its first undivided leaves, knee to waist high. */
    sproutedNut: {
      touchesTheGround: true,
      count: 170,
      stands: { storey: 'ground', wood: 0.08, leaves: [0, 1] },
      tries: 40000,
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
      simplerBeyond: 0,
      castsShadow: true,
    },
    /**
     * Tree heliotrope: the silver-leaved umbrella of a tree that stands along the top of every
     * atoll's beach, behind the hedge and through it; and a low round bush of it out among the
     * creepers.
     */
    treeHeliotrope: {
      touchesTheGround: true,
      count: 108,
      stands: { storey: 'tree', wood: 0.3, leaves: [0.9, 4.2] },
      tries: 60000,
      ground: [1.1, 9],
      reach: 5,
      shownWithin: 320,
      simplerBeyond: 21.5,
      fartherBeyond: 62,
      castsShadow: true,
      apart: 5.5,
      // (small squares, so that the shape for close up is drawn for the trees at hand)
      cellSize: 16,
      closeUpWithin: 14,
    },
    /** The tall pale-trunked tree of the grove in the islet's middle, crown to crown. */
    groveTree: {
      // (enough that their roofs close over the grove's floor)
      touchesTheGround: true,
      count: 31,
      stands: { storey: 'tree', wood: 0.7, leaves: [4.5, 12], crownsMeet: true },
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
      closeUpWithin: 14,
    },
    /** Beach sunflower: scrambling thickets at the wood's edge behind the hedge and at the lagoon's. */
    beachSunflower: {
      count: 44,
      stands: { storey: 'shrub', wood: 0, leaves: [0, 1.15] },
      tries: 40000,
      ground: [1.5, 9],
      reach: 2.4,
      shownWithin: 150,
      simplerBeyond: 18,
      castsShadow: true,
      apart: 2.2,
      cellSize: 16,
      closeUpWithin: 7,
    },
  } satisfies Record<string, PlantKindConfig>,
} as const;
