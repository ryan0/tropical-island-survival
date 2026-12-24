// What cut-scans.ts cuts down from which scan, and whose each scan is.
//
// A scan that ships in the page is public domain, CC0 or CC BY, never share-alike, as a
// photograph is (Ryan, 7 December 2026: "models may do the same"): CREDITS.md is written from
// `scanSources`. The scans themselves are in reference-models/, which git does not keep:
// `fetchedFrom` says where each file came from, and `cut-scans.ts --fetch` fetches what is missing.

export interface ScanSource {
  /** Its folder in reference-models/. */
  folder: string;
  /** The model in that folder (glTF, with its corners in a file beside it). */
  model: string;
  /** Its colour's picture, and the picture whose red says how much of the sky's light reaches each spot. */
  colour: string;
  skyReaches: string;
  title: string;
  author: string;
  licence: string;
  page: string;
  /** Each file in the folder, and where it is fetched from. */
  fetchedFrom: Record<string, string>;
}

const POLY_HAVEN = 'https://dl.polyhaven.org/file/ph-assets/Models';

/** A model of Poly Haven's, with its 2,048-dot pictures: every one of theirs is CC0. */
function polyHaven(name: string, title: string, author: string): ScanSource {
  const picture = (which: string) => `textures/${name}_${which}_2k.jpg`;
  return {
    folder: name.replaceAll('_', '-'),
    model: `${name}_2k.gltf`,
    colour: picture('diff'),
    skyReaches: picture('arm'),
    title,
    author,
    licence: 'CC0 1.0',
    page: `https://polyhaven.com/a/${name}`,
    fetchedFrom: {
      [`${name}_2k.gltf`]: `${POLY_HAVEN}/gltf/2k/${name}/${name}_2k.gltf`,
      [`${name}.bin`]: `${POLY_HAVEN}/gltf/8k/${name}/${name}.bin`,
      [picture('diff')]: `${POLY_HAVEN}/jpg/2k/${name}/${name}_diff_2k.jpg`,
      [picture('arm')]: `${POLY_HAVEN}/jpg/2k/${name}/${name}_arm_2k.jpg`,
      // (not used, but the model names it, and the tool that cuts it down will not read a model
      // with a picture missing)
      [picture('nor_gl')]: `${POLY_HAVEN}/jpg/2k/${name}/${name}_nor_gl_2k.jpg`,
    },
  };
}

export const scanSources = {
  // A dead branch of a quiver tree, the length of a forearm, forked, its ends broken off. Not an
  // atoll's wood: but the sea brings an atoll its driftwood from anywhere, and bleaches it all.
  deadBranch: polyHaven(
    'dead_quiver_branch_01',
    'Dead Quiver Branch 01 (Poly Haven)',
    'Greg Zaal and Jenelle van Heerden',
  ),
  // A stouter length of the same tree's dead wood, a knob at one end where two branches left it.
  deadStump: polyHaven(
    'dead_quiver_branch_02',
    'Dead Quiver Branch 02 (Poly Haven)',
    'Greg Zaal and Jenelle van Heerden',
  ),
  // Three dry branches off a forest floor, each a piece of its own in the one model: a short
  // broken length, a crooked stick as long as an arm, and a longer one that forks into twigs.
  dryBranches: polyHaven(
    'dry_branches_medium_01',
    'Dry Branches Medium 01 (Poly Haven)',
    'Rico Cilliers',
  ),
} satisfies Record<string, ScanSource>;

export interface ScanRecipe {
  /** What its files are named: `<name>.scan`, `<name>-afar.scan` and `<name>.webp`. */
  name: string;
  from: keyof typeof scanSources;
  /** For a model of several pieces: which of them, counted from nought as the model lists them. Its first if left out. */
  piece?: number;
  /**
   * For pieces that share their model's one picture: the name it is written under, once, in
   * place of each piece's own (`<picture>.webp`).
   */
  picture?: string;
  /**
   * The share of the scan's corners kept for the shape near the eye and for the one from afar,
   * and how far a corner may be moved to get there, as a share of the thing's size. With no
   * `afar` it has the one shape, and no `<name>-afar.scan`.
   */
  keeps: { near: number; afar?: number; movedAtMost: number };
  /**
   * For a scan whose picture's seams will not let it be cut far enough down: so many triangles for
   * the shape from afar, its corners merged across the seams.
   */
  afarAcrossSeams?: number;
  /** Its picture's side (dots). */
  pictureSide: number;
  /**
   * How much of the shade in its cracks and hollows is put into its picture, 0 to 1: the page
   * lights nothing that finely.
   */
  shadeInItsHollows: number;
  /**
   * For wood the sea and the sun have had: its picture is brought to this mean lightness (0 to
   * 255) with its lights and darks so many times as far apart, keeps this share of its own
   * colour, and what it loses turns this silver; and nothing in it is left darker than
   * `darkest`. Left as it is if left out.
   */
  bleached?: {
    lightness: number;
    contrast: number;
    darkest: number;
    colourKept: number;
    silver: readonly [number, number, number];
  };
}

// Wood the sea and the sun have had. The scans are of branches that never saw the sea, tan and
// orange (135 108 81), and four bleachings were put to fresh judges on 8 December 2026, the
// last three blind against the one before. As light as the photograph of a bleached branch the
// built driftwood wore, their bark's wide patches were white in the sun and showed nothing.
// Keeping a fifth of their own colour they were "warm tan, cream and yellow-beige... like a
// freshly fallen branch". Keeping a twentieth, a cool silver, their lights and darks half as far
// apart again: "silver-grey... about as bright as the sand: very like the two logs" of a
// photograph. A critic then asked for warm bone and for nothing black, and both were tried:
// warmer and darker was taken in three pairs of five ("too brown and too dark against the white
// sand... a fresh brown log"), and paler and warm in one ("cream-yellow, soft and flat... a bone").
// So the cool silver stands, with only a floor under its darks: its broken ends were "jagged
// black teeth" to every judge. (And at 58 they were still black beside white sand: in every
// photograph a broken end is as grey as the limb.)
const SEA_BLEACHED = {
  lightness: 126,
  contrast: 1.5,
  darkest: 84,
  colourKept: 0.05,
  silver: [0.985, 0.992, 1.0],
} as const;

// A twelfth of a scan's triangles near the eye: beside the scan itself, drawn alone from six
// sides, its outline and its broken ends are the same; a sixtieth from afar. And a picture 512
// dots a side: the page lays bare wood's grain over it (src/world/plants/wood-grain.ts), and
// under that grain one of 1,024, three times the weight, could not be told from it in a view
// from a step away drawn at twice its size.
const DRIFTWOOD = {
  keeps: { near: 0.08, afar: 0.015, movedAtMost: 0.02 },
  pictureSide: 512,
  shadeInItsHollows: 0.6,
  bleached: SEA_BLEACHED,
} as const;

// Sticks: a seventh of each one's triangles, which is as far as it will cut (its picture's
// seams run its whole length, and a corner on a seam stays), and a sixth of that from some steps
// off, its seams given up; and one picture between the three, as their model has.
const STICKS = {
  from: 'dryBranches',
  picture: 'driftwood-sticks',
  keeps: { near: 0.14, movedAtMost: 0.01 },
  afarAcrossSeams: 130,
  pictureSide: 512,
  shadeInItsHollows: 0.6,
  bleached: SEA_BLEACHED,
} as const;

export const scans: ScanRecipe[] = [
  { name: 'driftwood-limb', from: 'deadBranch', ...DRIFTWOOD },
  { name: 'driftwood-log', from: 'deadStump', ...DRIFTWOOD },
  { name: 'driftwood-stick-broken', piece: 0, ...STICKS },
  { name: 'driftwood-stick-crooked', piece: 1, ...STICKS },
  // (one of its limbs went at the others' count)
  { name: 'driftwood-stick-forked', piece: 2, ...STICKS, afarAcrossSeams: 230 },
];
