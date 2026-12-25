// What the plants' leaves, bark and wood look like: the colours their photographs are brought to, how
// much light a leaf throws back or lets through, and how a bark is laid. (Where each kind grows, how
// many there are and how far off they are drawn is in plants-config.ts.)

export const looksConfig = {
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
   * The share of the sun's light that reaches a leaf of a tall tree's roof in the shade of the
   * leaves above it: they let it through, and from under a real roof the leaves glow.
   */
  lightInARoofsShade: 0.5,

  /** And that of a tree heliotrope, whose downy leaves let less through: with none, the whorls in its shade were black cut-outs. */
  lightInAHeliotropesShade: 0.22,

  /** How far the sun's light, scattered among a crown's leaves, comes round a leaf turned from it (leaf-light.ts). */
  sunComesRoundALeafInACrown: 0.4,

  /** How much of the sky a leaf's skin throws back, for every leaf there is (leaf-shine.ts, `skyOnItsLeaves`). */
  skyOnALeaf: {
    inTheOpen: { squarely: 0.11, atAGlance: 0.35 },
    /** In a tree's crown, looked up into, most of the sky is hidden by the leaves above. */
    inARoof: { squarely: 0.06, atAGlance: 0.22 },
  },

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
   * How much of the lamp's light the ground throws back up on a tree's trunk, red, green and blue
   * (bark-laying.ts): about half of what a palm gets, for litter lies under these and bare sand
   * under a palm.
   */
  lightOffTheGroundOnBark: [0.1, 0.088, 0.065],

  /**
   * A scanned limb of driftwood wears bare wood's grain over its own picture (wood-grain.ts):
   * the photograph of a bleached branch (`tones.driftwood`), laid so many times round the limb
   * and so many times a metre along it; that picture's mean lightness, toned (0 to 1); and how
   * dark its cracks may make the wood, as a share of the wood's own colour. (Its cracks at
   * their own black were "thin black lines that kink at angles... the most artificial thing"
   * near the eye, where a limb's knots turn them; all of it weakened, "the grain barely shows".)
   */
  driftwoodsGrain: { round: 3, alongAMetre: 1.4, mean: 0.6, darkestCrack: 0.74 },

  /** A washed-up lump of coral's surface, as a rock's is drawn (rocks/rock-colour.glsl). */
  coralLumpSurface: { scale: 4, relief: 0.8, pit: 0.5, bare: 0.6, bleach: 0.45, barnacle: 0 },
} as const;
