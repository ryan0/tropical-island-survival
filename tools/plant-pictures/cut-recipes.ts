// What cut-pictures.ts cuts from which photograph, and whose each photograph is.
//
// A photograph that ships in the page is public domain, CC0 or CC BY, never share-alike: CREDITS.md
// is written from `sources` (docs/ROADMAP.md, "The plants against photographs"). The photographs
// themselves are in reference-photos/, which git does not keep: `page` says where each came from.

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
  /** All of the square: bark, which has nothing behind it. */
  | 'all';

export interface Cut {
  from: string;
  /** The square of the photograph taken: its middle and its side, in the photograph's own dots. */
  middle: readonly [number, number];
  side: number;
  /** Degrees it is turned by, clockwise, about its middle. */
  turn?: number;
  kept: Kept;
  /**
   * What is kept lies within this share of the square's half side from its middle, as an ellipse
   * (across, down): what belongs to a neighbour beyond it is left out. The whole square if left out.
   */
  within?: readonly [number, number];
  /** Where it goes in the sheet, and how large: left, top, width, height in the sheet's dots. */
  into: readonly [number, number, number, number];
}

export interface Sheet {
  /** The file it is written to, in src/world/plants/pictures/. */
  name: string;
  size: readonly [number, number];
  cuts: Cut[];
  /**
   * For a picture laid again and again: the rows at which one cut meets another, or the picture's
   * foot meets its head (row 0). Across each, the two sides are faded into one another, so that
   * no line shows there.
   */
  joinedAtRows?: number[];
}

export const sources: Record<string, Source> = {
  naupakaOnDune: {
    file: 'islet-plants/for-pictures/naupaka-rosettes-on-dune-sand-midway-starr.jpg',
    title:
      'Starr-150404-0617-Scaevola taccada-getting covered in sand building dunes-North Beach Sand Island-Midway Atoll',
    author: 'Forest and Kim Starr',
    licence: 'CC BY 3.0 US',
    page: 'https://commons.wikimedia.org/wiki/File:Starr-150404-0617-Scaevola_taccada-getting_covered_in_sand_building_dunes-North_Beach_Sand_Island-Midway_Atoll_(24910560959).jpg',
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
  coconutBark: {
    file: 'islet-plants/for-pictures/coconut-trunk-bark-leaf-scar-ring-maui-starr.jpg',
    title: 'Starr-091026-8587-Cocos nucifera-trunk-Waihee-Maui',
    author: 'Forest and Kim Starr',
    licence: 'CC BY 3.0 US',
    page: 'https://commons.wikimedia.org/wiki/File:Starr-091026-8587-Cocos_nucifera-trunk-Waihee-Maui_(24360061003).jpg',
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
    // Naupaka's rosettes, each the end of a branch standing out of white sand under cloud: seen
    // from a little above, so that the cup of leaves shows.
    name: 'naupaka-rosettes',
    size: [2 * CELL, 2 * CELL],
    cuts: [
      {
        from: 'naupakaOnDune',
        middle: [1437, 2875],
        side: 370,
        kept: 'leaf-on-pale',
        within: [0.97, 0.97],
        into: cell(0),
      },
      {
        from: 'naupakaOnDune',
        middle: [1825, 2725],
        side: 340,
        kept: 'leaf-on-pale',
        within: [0.97, 0.8],
        into: cell(1),
      },
      {
        from: 'naupakaOnDune',
        middle: [1817, 3085],
        side: 410,
        kept: 'leaf-on-pale',
        within: [0.97, 0.97],
        into: cell(2),
      },
      {
        from: 'naupakaOnDune',
        middle: [1170, 3255],
        side: 540,
        kept: 'leaf-on-pale',
        within: [0.97, 0.97],
        into: cell(3),
      },
    ],
  },
  {
    // Beach morning glory: three of its leaves from above, each folded along its midrib as they
    // lie in the sun, and one of its flowers face on.
    name: 'beach-creeper',
    size: [2 * CELL, 2 * CELL],
    cuts: [
      {
        from: 'morningGloryLeaves',
        middle: [824, 1005],
        side: 440,
        kept: 'green-leaf',
        into: cell(0),
      },
      {
        from: 'morningGloryLeaves',
        middle: [1672, 730],
        side: 185,
        kept: 'green-leaf',
        within: [0.95, 0.95],
        into: cell(1),
      },
      {
        from: 'morningGloryLeaves',
        middle: [1590, 915],
        side: 300,
        kept: 'green-leaf',
        within: [0.88, 0.88],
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
    // A coconut palm's bark, to be laid along the trunk again and again: the trunk's length runs
    // across the picture, as the palm's shape reads it, so the photograph is turned on its side.
    // Two lengths of trunk across, each from one leaf-scar ring to the next, and two squares of
    // the photograph round the girth, in the other order in the second length so that the one
    // crack is not seen twice in a row.
    name: 'coconut-bark',
    size: [2 * CELL, 2 * CELL],
    joinedAtRows: [0, CELL],
    cuts: [
      {
        from: 'coconutBark',
        middle: [900, 1425],
        side: 1650,
        turn: 90,
        kept: 'all',
        into: cell(0),
      },
      {
        from: 'coconutBark',
        middle: [2600, 1425],
        side: 1650,
        turn: 90,
        kept: 'all',
        into: cell(2),
      },
      {
        from: 'coconutBark',
        middle: [2600, 1425],
        side: 1650,
        turn: 90,
        kept: 'all',
        into: cell(1),
      },
      {
        from: 'coconutBark',
        middle: [900, 1425],
        side: 1650,
        turn: 90,
        kept: 'all',
        into: cell(3),
      },
    ],
  },
  {
    // Beach sunflower: three clumps of its toothed, three-veined leaves from one shoot lying on
    // coral rock, and a flower head face on.
    name: 'beach-sunflower',
    size: [2 * CELL, 2 * CELL],
    cuts: [
      {
        from: 'beachSunflowerLeaves',
        middle: [1250, 500],
        side: 900,
        kept: 'green-leaf',
        within: [0.95, 0.95],
        into: cell(0),
      },
      {
        from: 'beachSunflowerLeaves',
        middle: [760, 850],
        side: 900,
        kept: 'green-leaf',
        within: [0.95, 0.95],
        into: cell(1),
      },
      {
        from: 'beachSunflowerLeaves',
        middle: [1200, 1000],
        side: 700,
        kept: 'green-leaf',
        within: [0.95, 0.95],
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
];
