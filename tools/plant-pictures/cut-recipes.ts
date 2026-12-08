// What cut-pictures.ts cuts from which photograph, and whose each photograph is.
//
// A photograph that ships in the page is public domain, CC0 or CC BY, never share-alike: CREDITS.md
// is written from `sources` (docs/ROADMAP.md, "The plants against photographs"). The photographs
// themselves are in reference-photos/, which git does not keep: `page` says where each came from.

import { TUFT_BOXES, TUFT_SHEET } from '../../src/world/plants/grass-tuft-boxes.ts';

export interface Source {
  /** In the folder of reference photographs. */
  file: string;
  title: string;
  author: string;
  licence: string;
  page: string;
}

/** How a thing is told from what is behind it. */
export type Kept =
  /** Leaves, green or yellowed, on pale sand or against a pale sky. */
  | 'leaf-on-pale'
  /** Green leaves among dry stems and litter as well as sand: what is browner than it is green is left out. */
  | 'green-leaf'
  /** A pink or purple flower, on anything that is not. */
  | 'pink'
  /** A yellow flower, on what is dark or green. */
  | 'yellow'
  /** A white flower, with its cream buds, on what is dark or green. */
  | 'white'
  /** All of the square: bark, which has nothing behind it. */
  | 'all'
  /**
   * One blade of grass, scanned flat on black: it is straightened, each row of it drawn out to
   * the strip's whole width, tip at the top, and what is kept is not its colour but what it is
   * made of. A dot's green says how far it is living blade (255) or dead (0), and its red and
   * blue how light it is beside the mean of its kind (128 where it is as light). The page gives
   * a living dot one grass's green and a dead one its straw (grass-blades.ts): the scan is of a
   * meadow grass, and the blades' veins, spots and dried tips are what is wanted of it.
   */
  | 'blade-on-black'
  /**
   * A whole tuft of grass from a scan's sheet, with the sheet's own mask of where it is
   * (`mask`): kept as what it is made of, as a blade is, and clear where the mask is. The
   * sheet's colour is already multiplied by its mask, which is undone, so that a blade's edge
   * is not half black.
   */
  | 'tuft-with-its-mask';

export interface Cut {
  from: string;
  /** The square of the photograph taken: its middle and its side, in the photograph's own dots. */
  middle: readonly [number, number];
  side: number;
  /**
   * For `blade-on-black`: the box taken is `side` across and this tall, and `middle` is a dot of
   * the blade itself, from which it is followed up and down row by row (so a neighbour's blade in
   * the box is left out). For `tuft-with-its-mask`: the box taken is `side` across and this
   * tall, about `middle`.
   */
  tall?: number;
  /** For `tuft-with-its-mask`: the source that is the mask of this one, white where the tuft is. */
  mask?: string;
  /** Degrees it is turned by, clockwise, about its middle. */
  turn?: number;
  kept: Kept;
  /**
   * What is kept lies within this share of the square's half side from its middle, as an ellipse
   * (across, down): what belongs to a neighbour beyond it is left out. The whole square if left out.
   */
  within?: readonly [number, number];
  /**
   * `within` as a leaf's outline and not an ellipse: broadest a third of the way along from its
   * left end, which is round, to a point at its right. For a leaf with others against it all
   * round, whose own outline cannot be found: cut within an ellipse it was a disc.
   */
  withinALeafsOutline?: boolean;
  /**
   * With `withinALeafsOutline`, for a leaf with a saw's edge: so many teeth along each side, each
   * pointing to the tip. Smooth if left out.
   */
  toothed?: number;
  /**
   * For `all`: each part of the cut is brought to the whole's own brightness and colour, in so
   * many parts across and down. Four each way evens a photograph's lighter side; many along a
   * trunk makes every ring of its bark as light as the rest, so that none marks where the
   * picture comes round again.
   */
  levelledOver?: readonly [number, number];
  /** For `all`: how far its colours are taken towards grey, 0 to 1: a trunk's bark is grey, and a photograph's one orange knot, met again at every laying, is not. */
  greyed?: number;
  /**
   * Its edge is rounded off: a tooth or a notch narrower than about this many of the sheet's
   * dots goes. (A leaf's edge found dot by dot in a photograph is ragged, and near the eye the
   * leaf looked torn.) Not for a thing with narrow parts of its own, which would go too.
   */
  smoothed?: number;
  /**
   * The sun's white glints on it are painted out with the colour beside them: in a picture laid
   * on every leaf of a plant, each leaf had the same spark in the same place.
   */
  withoutGlints?: boolean;
  /** Where it goes in the sheet, and how large: left, top, width, height in the sheet's dots. */
  into: readonly [number, number, number, number];
}

export interface Sheet {
  /** The file it is written to, in src/world/plants/pictures/. */
  name: string;
  size: readonly [number, number];
  cuts: Cut[];
  /**
   * For a picture laid again and again down its height (round a trunk's girth): its cuts are
   * made this many rows taller than the sheet, and the rows over are faded into its first rows,
   * so that its foot runs on into its head with no line and nothing mirrored.
   */
  lapsDown?: number;
  /** The same across its width (along a trunk): its cuts are made this many columns wider. */
  lapsAcross?: number;
  /**
   * For a picture laid again and again: the rows at which one cut meets another, or the picture's
   * foot meets its head (row 0). Across each, the two sides are faded into one another, so that
   * no line shows there.
   */
  joinedAtRows?: number[];
}

export const sources: Record<string, Source> = {
  beachPea: {
    file: 'islet-plants/beach-pea-runner-on-sand-from-above-taiwan.jpg',
    title: 'iNaturalist observation 49113201, Vigna marina (photo 77955362)',
    author: 'Jacy Chen',
    licence: 'CC BY 4.0',
    page: 'https://www.inaturalist.org/observations/49113201',
  },
  coconutHusk: {
    file: 'islet-plants/for-pictures/coconut-husk-weathered-fibres-on-beach-stones-te-paki-new-zealand-inat.jpg',
    title: 'iNaturalist observation 415979301, Cocos nucifera (photo 766023362)',
    author: 'Peter de Lange',
    licence: 'CC0 1.0',
    page: 'https://www.inaturalist.org/observations/415979301',
  },
  driftwood: {
    file: 'islet-plants/for-pictures/driftwood-bleached-branch-on-beach-sand-from-above-puerto-jimenez-costa-rica-inat.jpg',
    title: 'iNaturalist observation 281138831, a bleached driftwood branch (photo 505001075)',
    author: 'Bennett Grappone',
    licence: 'CC BY 4.0',
    page: 'https://www.inaturalist.org/observations/281138831',
  },
  atollFern: {
    file: 'islet-plants/for-pictures/atoll-fern-whole-frond-flat-on-over-litter-even-light-aitutaki-inat.jpg',
    title: 'iNaturalist observation 254798684, Microsorum grossum (photo 456474587)',
    author: 'Samuel Brown',
    licence: 'CC BY 4.0',
    page: 'https://www.inaturalist.org/observations/254798684',
  },
  crinumLeaf: {
    file: 'islet-plants/for-pictures/spider-lily-leaves-flat-on-rarotonga.jpg',
    title: 'iNaturalist observation 293942497, Crinum asiaticum (photo 529039936)',
    author: 'Mike Bowie',
    licence: 'CC BY 4.0',
    page: 'https://www.inaturalist.org/observations/293942497',
  },
  crinumFlower: {
    file: 'islet-plants/for-pictures/spider-lily-flower-head-flat-on-raiatea.jpg',
    title: 'iNaturalist observation 357444708, Crinum asiaticum (photo 651953994)',
    author: 'Antoine Marnat',
    licence: 'CC BY 4.0',
    page: 'https://www.inaturalist.org/observations/357444708',
  },
  morningGloryLeaves: {
    file: 'islet-plants/beach-morning-glory-leaves-on-coral-sand-from-above-midway.jpg',
    title:
      'Starr-150328-0902-Ipomoea pes caprae subsp brasiliensis-leaves-Northeast Coast Eastern Island-Midway Atoll',
    author: 'Forest and Kim Starr',
    licence: 'CC BY 3.0 US',
    page: 'https://commons.wikimedia.org/wiki/File:Starr-150328-0902-Ipomoea_pes_caprae_subsp_brasiliensis-leaves-Northeast_Coast_Eastern_Island-Midway_Atoll_(24901748759).jpg',
  },
  morningGloryFlowers: {
    file: 'islet-plants/beach-morning-glory-flowers-and-runner-on-sand-low-midway.jpg',
    title:
      'Starr-080614-9667-Ipomoea pes caprae subsp brasiliensis-flowers and leaves-Old Fuel Farm Sand Island-Midway Atoll',
    author: 'Forest and Kim Starr',
    licence: 'CC BY 3.0 US',
    page: 'https://commons.wikimedia.org/wiki/File:Starr-080614-9667-Ipomoea_pes_caprae_subsp_brasiliensis-flowers_and_leaves-Old_Fuel_Farm_Sand_Island-Midway_Atoll_(24921901345).jpg',
  },
  grassBlades: {
    file: 'islet-plants/for-pictures/grass-blades-scanned-on-black-poly-haven-grass-medium-02.jpg',
    title: 'Grass Medium 02 (Poly Haven), the picture of its scanned blades',
    author: 'Rico Cilliers',
    licence: 'CC0 1.0',
    page: 'https://polyhaven.com/a/grass_medium_02',
  },
  grassTufts: {
    file: 'islet-plants/for-pictures/grass-tufts-scanned-on-black-poly-haven-grass-medium-01.jpg',
    title: 'Grass Medium 01 (Poly Haven), the picture of its tufts',
    author: 'Rob Tuytel and Rico Cilliers',
    licence: 'CC0 1.0',
    page: 'https://polyhaven.com/a/grass_medium_01',
  },
  grassTuftsMask: {
    file: 'islet-plants/for-pictures/grass-tufts-mask-poly-haven-grass-medium-01.png',
    title: 'Grass Medium 01 (Poly Haven), the mask of its tufts',
    author: 'Rob Tuytel and Rico Cilliers',
    licence: 'CC0 1.0',
    page: 'https://polyhaven.com/a/grass_medium_01',
  },
  coconutRoots: {
    file: 'islet-plants/for-pictures/coconut-foot-root-stubs-kahului-maui-starr.jpg',
    title: 'starr-060922-9144-Psilotum_nudum-habit_on_coconut_trunk-Kahului_Airport-Maui',
    author: 'Forest and Kim Starr',
    licence: 'CC BY 2.0',
    page: 'https://www.flickr.com/photos/97499887@N06/24570255130',
  },
  coconutBark: {
    file: 'islet-plants/for-pictures/coconut-trunk-long-run-grey-colima-inat.jpg',
    title: 'iNaturalist observation 411353708, Cocos nucifera (photo 756724205)',
    author: 'nasua',
    licence: 'CC BY 4.0',
    page: 'https://www.inaturalist.org/observations/411353708',
  },
  naupakaLeaf: {
    file: 'islet-plants/for-pictures/naupaka-leaf-rosette-flat-on-maui-starr.jpg',
    title: 'Starr-110209-0697-Scaevola taccada-leaves-Resort Management Group Nursery Kihei-Maui',
    author: 'Forest and Kim Starr',
    licence: 'CC BY 3.0 US',
    page: 'https://commons.wikimedia.org/wiki/File:Starr-110209-0697-Scaevola_taccada-leaves-Resort_Management_Group_Nursery_Kihei-Maui_(24706729029).jpg',
  },
  heliotropeLeaf: {
    file: 'islet-plants/tree-heliotrope-leaf-rosette-and-buds-close-midway.jpg',
    title: 'Starr 080604-6021 Tournefortia argentea',
    author: 'Forest and Kim Starr',
    licence: 'CC BY 3.0',
    page: 'https://commons.wikimedia.org/wiki/File:Starr_080604-6021_Tournefortia_argentea.jpg',
  },
  heliotropeBark: {
    file: 'islet-plants/for-pictures/tree-heliotrope-bark-trunk-foot-overcast-turtle-beach-midway-starr.jpg',
    title:
      'Starr-150329-0248-Tournefortia argentea-bark and trunk-Turtle Beach Sand Island-Midway Atoll',
    author: 'Forest and Kim Starr',
    licence: 'CC BY 3.0 US',
    page: 'https://commons.wikimedia.org/wiki/File:Starr-150329-0248-Tournefortia_argentea-bark_and_trunk-Turtle_Beach_Sand_Island-Midway_Atoll_(25177162471).jpg',
  },
  pisoniaLeaf: {
    file: 'islet-plants/for-pictures/pisonia-leaf-flat-on-open-shade-heron-island-inat.jpg',
    title: 'iNaturalist observation 37969169, Pisonia grandis (photo 60273489)',
    author: 'Thomas Mesaglio',
    licence: 'CC BY 4.0',
    page: 'https://www.inaturalist.org/observations/37969169',
  },
  pisoniaBark: {
    file: 'islet-plants/pisonia-trunks-and-bark-close-lady-musgrave.jpg',
    title: 'Lady Musgrave Island. Intertwined Trees - panoramio',
    author: 'Николай Максимович',
    licence: 'CC BY 3.0',
    page: 'https://commons.wikimedia.org/wiki/File:Lady_Musgrave_Island._Intertwined_Trees_-_panoramio.jpg',
  },
  cordiaLeaf: {
    file: 'islet-plants/for-pictures/cordia-leaves-flat-on-branch-end-shade-kavaratti-inat.jpg',
    title: 'iNaturalist observation 340732348, Cordia subcordata (photo 620121459)',
    author: 'Subhadra Devi',
    licence: 'CC BY 4.0',
    page: 'https://www.inaturalist.org/observations/340732348',
  },
  cordiaBark: {
    file: 'islet-plants/for-pictures/cordia-bark-trunk-square-on-shade-lily-beach-christmas-island-inat.jpg',
    title: 'iNaturalist observation 303085805, Cordia subcordata (photo 546265985)',
    author: 'John Tann',
    licence: 'CC BY 4.0',
    page: 'https://www.inaturalist.org/observations/303085805',
  },
  pandanusLeaf: {
    file: 'islet-plants/for-pictures/pandanus-leaf-flat-on-with-hand-funafuti.jpg',
    title: 'iNaturalist observation 190045610, Pandanus tectorius (photo 333052288)',
    author: 'Debra Baker',
    licence: 'CC BY 4.0',
    page: 'https://www.inaturalist.org/observations/190045610',
  },
  pandanusStemBark: {
    file: 'islet-plants/for-pictures/pandanus-stem-bark-ringed-leaf-scars-shade-hana-maui-starr.jpg',
    title: 'Starr-040209-0098-Pandanus tectorius-bark-Hana Hwy-Maui',
    author: 'Forest and Kim Starr',
    licence: 'CC BY 3.0 US',
    page: 'https://commons.wikimedia.org/wiki/File:Starr-040209-0098-Pandanus_tectorius-bark-Hana_Hwy-Maui_(24071347893).jpg',
  },
  beachSunflowerLeaves: {
    file: 'islet-plants/for-pictures/beach-sunflower-leaves-flat-on-coral-rock-yonaguni.jpg',
    title: 'iNaturalist observation 352358378, Wollastonia biflora (photo 642775549)',
    author: 'Saryu Mae 前 朝琉',
    licence: 'CC BY 4.0',
    page: 'https://www.inaturalist.org/observations/352358378',
  },
  beachSunflowerFlower: {
    file: 'islet-plants/for-pictures/beach-sunflower-flower-head-against-dark-yonaguni.jpg',
    title: 'iNaturalist observation 352358378, Wollastonia biflora (photo 642775232)',
    author: 'Saryu Mae 前 朝琉',
    licence: 'CC BY 4.0',
    page: 'https://www.inaturalist.org/observations/352358378',
  },
};

/** The four cells of a leafy plant's picture that hold its sprigs, each this many dots a side. */
const CELL = 256;
const cell = (index: number): readonly [number, number, number, number] => [
  (index % 2) * CELL,
  Math.floor(index / 2) * CELL,
  CELL,
  CELL,
];

export const sheets: Sheet[] = [
  {
    // The beach pea: three of its leaflets from above (a leaf is three of them on one stalk) and
    // one of its yellow flowers, all from one photograph of a runner on dark sand.
    name: 'beach-pea',
    size: [2 * CELL, 2 * CELL],
    cuts: [
      {
        from: 'beachPea',
        middle: [1282, 262],
        side: 400,
        // (each leaflet turned so that its tip is at its cell's right: the model sets a leaf's
        // three with their tips outwards, beach-creeper.ts)
        turn: -90,
        kept: 'green-leaf',
        within: [0.98, 0.72],
        smoothed: 2,
        withoutGlints: true,
        into: cell(0),
      },
      {
        from: 'beachPea',
        middle: [236, 466],
        side: 580,
        turn: 90,
        kept: 'green-leaf',
        within: [0.98, 0.7],
        smoothed: 2,
        withoutGlints: true,
        into: cell(1),
      },
      {
        from: 'beachPea',
        middle: [1262, 1040],
        side: 400,
        turn: 180,
        kept: 'green-leaf',
        within: [0.82, 0.8],
        smoothed: 2,
        withoutGlints: true,
        into: cell(2),
      },
      {
        from: 'beachPea',
        middle: [1046, 820],
        side: 210,
        kept: 'yellow',
        within: [0.9, 0.9],
        into: cell(3),
      },
    ],
  },
  {
    // Driftwood: the clean stretch of a branch bleached silver on a beach, its grain and its long
    // cracks turned upright, as they run along a limb (things-on-the-ground.ts lays it round a
    // limb and along it). Its right edge is lapped into its left and its head into its foot, so
    // that it comes round and runs on with no line; and it is greyed, for the orange a stain has
    // given one side of it.
    name: 'driftwood',
    size: [256, 512],
    lapsAcross: 32,
    lapsDown: 64,
    cuts: [
      {
        from: 'driftwood',
        middle: [403, 1222],
        side: 330,
        turn: 90,
        kept: 'all',
        levelledOver: [4, 8],
        greyed: 0.6,
        into: [0, 0, 256 + 32, 512 + 64],
      },
    ],
  },
  {
    // A fallen coconut's husk: a stretch of a weathered nut's side, its skin worn off and its
    // fibres bare, turned so that they stand upright, as a nut's run from end to end
    // (things-on-the-ground.ts lays it so many times round a nut and once along it). Its right
    // edge is lapped into its left, so that it comes round a nut with no line.
    name: 'coconut-husk',
    size: [256, 384],
    lapsAcross: 48,
    cuts: [
      {
        from: 'coconutHusk',
        middle: [965, 750],
        side: 560 * (304 / 256),
        turn: 95,
        kept: 'all',
        // (the photograph's sun is on one side of the husk)
        levelledOver: [6, 6],
        into: [0, 0, 256 + 48, 384],
      },
    ],
  },
  {
    // The atoll's fern: one whole frond flat on, its stalk at the left and its tip at the right,
    // cut out of the dead leaves it lay over.
    name: 'atoll-fern',
    size: [512, 512],
    cuts: [
      {
        from: 'atollFern',
        middle: [790, 1065],
        side: 1700,
        turn: -90,
        kept: 'green-leaf',
        within: [0.97, 0.64],
        into: [0, 0, 512, 512],
      },
    ],
  },
  {
    // The spider lily: a stretch of the middle of one strap leaf, its base at the left, with its
    // fine veins running along it (a leaf of ours reads it over and over along its length, there
    // and back); and under it a whole head of flowers from above, cut out of the leaves behind it.
    name: 'crinum',
    size: [512, 512],
    cuts: [
      {
        from: 'crinumLeaf',
        middle: [1030, 585],
        side: 430,
        turn: 83.7,
        kept: 'all',
        levelledOver: [6, 2],
        into: [0, 0, 512, 256],
      },
      {
        from: 'crinumFlower',
        middle: [760, 1090],
        side: 1420,
        kept: 'white',
        into: [0, 256, 256, 256],
      },
    ],
  },
  {
    // Beach morning glory: three of its leaves from above, each folded along its midrib as they
    // lie in the sun, and one of its flowers face on. Each leaf is turned so that its midrib
    // runs across its cell's middle: the model folds a leaf there (beach-creeper.ts).
    name: 'beach-creeper',
    size: [2 * CELL, 2 * CELL],
    cuts: [
      {
        from: 'morningGloryLeaves',
        middle: [824, 1005],
        side: 440,
        turn: -14,
        kept: 'green-leaf',
        smoothed: 3,
        withoutGlints: true,
        into: cell(0),
      },
      {
        // (a broad leaf lying flat under the others: the one it replaced was seen edge on, and
        // cut ragged; and the broadest in the photograph is white with the sun's glare)
        from: 'morningGloryLeaves',
        middle: [945, 880],
        side: 262,
        kept: 'green-leaf',
        within: [0.92, 0.7],
        smoothed: 3,
        withoutGlints: true,
        into: cell(1),
      },
      {
        from: 'morningGloryLeaves',
        middle: [1590, 915],
        side: 300,
        turn: 42,
        kept: 'green-leaf',
        within: [0.88, 0.88],
        smoothed: 3,
        withoutGlints: true,
        into: cell(2),
      },
      {
        from: 'morningGloryFlowers',
        middle: [496, 1172],
        side: 420,
        kept: 'pink',
        within: [0.86, 0.97],
        into: cell(3),
      },
    ],
  },
  {
    // Five whole tufts of grass, side on, as real ones are: hundreds of fine blades that cross
    // and arch, straw at their feet. The cards of every tuft on the island are drawn from them
    // (grass-pictures.ts). Each box of the scan's sheet is taken clear of what the sheet has
    // beside and under it.
    name: 'grass-tufts',
    size: TUFT_SHEET,
    cuts: (
      [
        [1410, 3325, 1180, 530],
        [2895, 3312, 970, 404],
        [480, 3791, 720, 442],
        [1530, 3840, 1080, 408],
        [2815, 3813, 890, 554],
      ] as const
    ).map(([x, y, side, tall], tuft) => ({
      from: 'grassTufts',
      mask: 'grassTuftsMask',
      middle: [x, y] as const,
      side,
      tall,
      kept: 'tuft-with-its-mask' as const,
      into: TUFT_BOXES[tuft],
    })),
  },
  {
    // Eight blades of grass, each a strip an eighth of the sheet's width, tip at the top: five
    // living (a short clean one, one with a dried and curled tip, a broad one, a long narrow
    // one, another with a dried tip) and three dead (a twisted one, a thin shred, a split
    // sheath). grass-blades.ts says which strip is which.
    name: 'grass-blades',
    size: [256, 256],
    cuts: [
      {
        from: 'grassBlades',
        middle: [787, 980],
        side: 150,
        tall: 1020,
        kept: 'blade-on-black',
        into: [0, 0, 32, 256],
      },
      {
        from: 'grassBlades',
        middle: [1389, 1086],
        side: 650,
        tall: 1480,
        kept: 'blade-on-black',
        into: [32, 0, 32, 256],
      },
      {
        from: 'grassBlades',
        middle: [1906, 1034],
        side: 300,
        tall: 1980,
        kept: 'blade-on-black',
        into: [64, 0, 32, 256],
      },
      {
        from: 'grassBlades',
        middle: [1081, 1935],
        side: 130,
        tall: 1040,
        turn: 90,
        kept: 'blade-on-black',
        into: [96, 0, 32, 256],
      },
      {
        from: 'grassBlades',
        middle: [341, 1000],
        side: 560,
        tall: 1310,
        kept: 'blade-on-black',
        into: [128, 0, 32, 256],
      },
      {
        from: 'grassBlades',
        middle: [985, 838],
        side: 540,
        tall: 1450,
        kept: 'blade-on-black',
        into: [160, 0, 32, 256],
      },
      {
        from: 'grassBlades',
        middle: [1230, 1283],
        side: 220,
        tall: 730,
        kept: 'blade-on-black',
        into: [192, 0, 32, 256],
      },
      {
        from: 'grassBlades',
        middle: [1685, 901],
        side: 130,
        tall: 740,
        kept: 'blade-on-black',
        into: [224, 0, 32, 256],
      },
    ],
  },
  {
    // The band of root stubs at a coconut palm's foot, where its roots break out of the bole by
    // the hundred: a patch of them clear of the whisk fern the photograph is of, greyed (they
    // are the bark's own grey) and evened, its right edge lapped into its left for laying
    // round a trunk.
    name: 'coconut-roots',
    size: [384, 384],
    lapsAcross: 64,
    cuts: [
      {
        // (a hand's breadth of them was the same five stubs thirty times round a foot: two
        // hands' breadths, with the fern's sprigs in it greyed to pale rootlets)
        from: 'coconutRoots',
        middle: [900, 880],
        side: 640,
        kept: 'all',
        levelledOver: [4, 3],
        greyed: 0.85,
        into: [0, 0, 384 + 64, 384],
      },
    ],
  },
  {
    // A coconut palm's bark: one long run of trunk, twelve leaf-scar rings of it; the
    // photograph's middle, where the trunk faces the camera. Along the trunk too its end is
    // lapped into its beginning (cut from ring line to ring line and butted, the join was a
    // razor's line that the cracks stopped dead at). The trunk's
    // length runs across the picture, as the palm's shape reads it, so the photograph is turned
    // on its side. Every ring is brought to the same lightness and colour (one stained brown
    // showed up a trunk as a band at every laying), and round the girth the picture's foot is
    // lapped into its head (laid mirrored instead, its cracks made moths). (A square holding
    // two rings, laid 28 times along a trunk, was a ladder: Ryan, 6 December 2026.)
    name: 'coconut-bark',
    size: [1536, 384],
    lapsDown: 112,
    lapsAcross: 64,
    cuts: [
      {
        from: 'coconutBark',
        middle: [450, 1087],
        side: 1818,
        turn: 90,
        kept: 'all',
        levelledOver: [28, 4],
        greyed: 0.75,
        into: [0, 0, 1536 + 64, 384 + 112],
      },
    ],
  },
  {
    // Beach sunflower: three clumps of its toothed, three-veined leaves from one shoot lying on
    // coral rock, and a flower head face on.
    name: 'beach-sunflower',
    size: [2 * CELL, 2 * CELL],
    cuts: [
      // (each cut no wider than its leaf: wider, a cell was a disc of one leaf and pieces of its
      // neighbours, and the plant "round leaves". And each to a leaf's outline with its tip at
      // the right: the photograph's shoot is a broad-leaved one, and cut whole its leaves were
      // "round and toothed... pennywort", where the plant's on a beach are pointed ovals. And
      // the outline toothed, as the leaf is: smooth, they were "toothless hearts".)
      {
        from: 'beachSunflowerLeaves',
        middle: [1335, 515],
        side: 760,
        turn: 38,
        kept: 'green-leaf',
        within: [0.98, 0.7],
        withinALeafsOutline: true,
        toothed: 11,
        into: cell(0),
      },
      {
        // (a leaf under its neighbours all round, turned so that its tip is at the right)
        from: 'beachSunflowerLeaves',
        middle: [765, 815],
        side: 760,
        turn: 180,
        kept: 'green-leaf',
        within: [0.98, 0.72],
        withinALeafsOutline: true,
        toothed: 11,
        into: cell(1),
      },
      {
        from: 'beachSunflowerLeaves',
        middle: [352, 492],
        side: 430,
        turn: 90,
        kept: 'green-leaf',
        within: [0.95, 0.66],
        withinALeafsOutline: true,
        toothed: 11,
        into: cell(2),
      },
      {
        from: 'beachSunflowerFlower',
        middle: [680, 1030],
        side: 860,
        kept: 'yellow',
        into: cell(3),
      },
    ],
  },
  {
    // One leaf of naupaka, its upper side, from stalk (left) to tip: the whole of its face,
    // with what lies beside it in the photograph left in. Its outline is not cut here: a leaf
    // drawn with this is a shape of its own (naupaka-leaves.ts), which reads only the leaf's face.
    name: 'naupaka-leaf',
    size: [512, 256],
    cuts: [
      {
        from: 'naupakaLeaf',
        middle: [2817, 2055],
        side: 2500,
        turn: -28.5,
        kept: 'all',
        levelledOver: [6, 1],
        into: [0, 0, 512, 256],
      },
    ],
  },
  {
    // Tree heliotrope's bark: a third of a metre of the foot of an old trunk on Midway under
    // cloud, the trunk upright in the picture, its corky plates and furrows running up it.
    // Evened across (the trunk's sides are in its own shade) and lapped into itself both ways,
    // since it is laid round a trunk and up it several times.
    name: 'heliotrope-bark',
    size: [512, 512],
    lapsDown: 72,
    lapsAcross: 72,
    cuts: [
      {
        from: 'heliotropeBark',
        middle: [1800, 3350],
        side: 1700,
        kept: 'all',
        // (finely: one smooth pale scar, left as light as it is, marked every laying)
        levelledOver: [10, 10],
        greyed: 0.35,
        into: [0, 0, 512 + 72, 512 + 72],
      },
    ],
  },
  {
    // One leaf of Pisonia, its upper side, hanging flat to the camera in open shade on Heron
    // Island: stalk at the left, tip at the right. The half below its midrib is the one read (a
    // small curled leaf lies against the other at its foot); its outline is drawn, not cut,
    // since the leaves behind it are as green as it is (pisonia-leaves.ts).
    name: 'pisonia-leaf',
    size: [512, 256],
    cuts: [
      {
        from: 'pisoniaLeaf',
        middle: [1180, 1025],
        side: 1138,
        turn: -90,
        kept: 'all',
        levelledOver: [6, 2],
        into: [0, 0, 512, 256],
      },
    ],
  },
  {
    // Pisonia's bark: two fifths of a metre of a great trunk on Lady Musgrave Island (the one
    // at the photograph's left, clear of the young stems twined beside it), pale and smooth,
    // pitted with rows of small dark dots. Evened finely (the light on it is dappled) and
    // lapped into itself both ways.
    name: 'pisonia-bark',
    size: [512, 512],
    lapsDown: 72,
    lapsAcross: 72,
    cuts: [
      {
        from: 'pisoniaBark',
        middle: [300, 1000],
        side: 580,
        kept: 'all',
        levelledOver: [10, 10],
        // (in the island's sun, less greyed, its trunks were a cream yellow)
        greyed: 0.55,
        into: [0, 0, 512 + 72, 512 + 72],
      },
    ],
  },
  {
    // One leaf of Cordia, its upper side, facing the camera in shade on Kavaratti (an atoll of
    // Lakshadweep): the notch at its base at the left, its tip at the right, its midrib low in
    // the picture so that the whole of the half above it is here. That half is the one read; its
    // outline is drawn, not cut, since its neighbours are as green and touch it (cordia-leaves.ts).
    name: 'cordia-leaf',
    size: [512, 256],
    cuts: [
      {
        from: 'cordiaLeaf',
        middle: [936, 1120],
        side: 860,
        turn: -90,
        kept: 'all',
        levelledOver: [6, 3],
        into: [0, 0, 512, 256],
      },
    ],
  },
  {
    // Cordia's bark: about a fifth of a metre of a trunk in shade on Christmas Island, grey-brown
    // and shallowly fissured, upright. Evened (a darker band runs down its middle) and lapped
    // into itself both ways.
    name: 'cordia-bark',
    size: [512, 512],
    lapsDown: 72,
    lapsAcross: 72,
    cuts: [
      {
        from: 'cordiaBark',
        middle: [1000, 768],
        side: 1350,
        kept: 'all',
        levelledOver: [8, 8],
        // (well greyed: the photograph's bark is green with algae in its wet shade, and lit by the
        // island's sun the trunk was olive)
        greyed: 0.75,
        into: [0, 0, 512 + 72, 512 + 72],
      },
    ],
  },
  {
    // Half of a pandanus's leaf, from beside its midrib (the picture's top) to its edge, a hand's
    // length of it along the picture, lapped into itself so that it can be laid again and again
    // along a leaf: seen from underneath on Funafuti, in open shade. Below it the same greyed,
    // for the dead leaves that hang under a head, which are tinted to straw; the rows under
    // that are left clear, and painted white when the picture is read, for what is coloured by
    // its corners alone (pandanus.ts).
    name: 'pandanus-leaf',
    size: [512, 256],
    lapsAcross: 32,
    cuts: [
      {
        from: 'pandanusLeaf',
        middle: [1218, 993],
        side: 1100,
        turn: -5.7,
        kept: 'all',
        levelledOver: [8, 1],
        into: [0, 0, 512 + 32, 112],
      },
      {
        from: 'pandanusLeaf',
        middle: [1218, 993],
        side: 1100,
        turn: -5.7,
        kept: 'all',
        levelledOver: [8, 1],
        greyed: 1,
        into: [0, 112, 512 + 32, 112],
      },
    ],
  },
  {
    // A pandanus's stem, ringed close by the scars of its fallen leaves: a wet forest's, green
    // with algae, and so greyed nearly all the way; lapped into itself both ways.
    name: 'pandanus-bark',
    size: [512, 512],
    lapsDown: 72,
    lapsAcross: 72,
    cuts: [
      {
        from: 'pandanusStemBark',
        middle: [590, 800],
        side: 1100,
        kept: 'all',
        levelledOver: [10, 10],
        greyed: 0.85,
        into: [0, 0, 512 + 72, 512 + 72],
      },
    ],
  },
  {
    // One leaf of tree heliotrope, its upper side, lying along the picture from left to tip at
    // right, its midrib 60 dots down: the half below the midrib is the one read (the other has a
    // brown blemish that every leaf would wear). Only the leaf's outer two fifths are clear of
    // its neighbours in the photograph, and they are what is here; a leaf drawn with this is a
    // shape of its own (heliotrope-leaves.ts), which lays that face along its whole length.
    name: 'heliotrope-leaf',
    size: [512, 256],
    cuts: [
      {
        from: 'heliotropeLeaf',
        middle: [474, 976],
        side: 688,
        turn: 119.8,
        kept: 'all',
        // (finely, across and down: the photograph's leaf is blotched with yellow, and every leaf
        // of ours would wear the same blotches)
        levelledOver: [12, 6],
        into: [0, 0, 512, 256],
      },
    ],
  },
];
