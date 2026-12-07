import { BufferGeometry, Float32BufferAttribute } from 'three';
import { FULL_TURN, type Triple } from '../../core/maths';
import { createRandomStreams } from '../../core/random';

// A rosette of naupaka as its own leaves, for the rosettes within a few metres of the eye
// (near-instances.ts draws it there over the plant's own shape). Each leaf is a shape of its
// own, bent along its length and folded a little along its midrib, and its outline is the
// outline of the leaf in the photograph its face is read from: there is no cut-out edge to show
// its dots, and each leaf takes the light as it faces.

// The leaf in the picture (pictures/naupaka-leaf.webp, 512 by 256): where its stalk and its tip
// are, in the picture's dots, and how far its edge stands from its midrib at each share of the
// way along, as a share of its length. Measured on the photograph: a broad spoon, widest seven
// tenths of the way along. Its upper half is read for both halves of ours (the lower is turned
// from the camera, and narrow).
const PICTURE = { width: 512, height: 256, stalk: [46.7, 118.7], tip: [330, 141.3] } as const;
// (The photograph's leaf is a nursery plant's, broad for its length: a beach leaf is two and a
// half times as long as it is wide, a spoon with a wedge for a handle, and ours was "short round
// paddles" until its edge was drawn in to that. The picture is read out to the photograph's own
// edge all the same, so that the whole of its face is on ours.)
// (eight points, the last four round the tip: with two there, a leaf at arm's length had a
// tip of three straight sides)
const OUTLINE: readonly (readonly [along: number, edge: number])[] = [
  [0.14, 0.035],
  [0.36, 0.105],
  [0.58, 0.185],
  [0.78, 0.2],
  [0.87, 0.174],
  [0.93, 0.132],
  [0.975, 0.078],
  [1, 0],
];
// The picture is read a little inside the leaf's own edge and stalk: at them it holds the light
// rim and the dark gaps of what lay round the leaf, which showed as a fringe and as pinholes.
const READ_INSIDE = { edge: 0.82, fromStalk: 0.12 };

const LEAVES = 11;
const GREEN: Triple = [1, 1, 1];
/** A leaf this far round from the last (the golden angle), the first innermost. */
const TURN_BETWEEN_LEAVES = 2.39996;
// From the innermost leaf to the outermost: how far each stands up from lying flat (radians),
// how long it is, and how far its tip bends back down.
// (a rosette is a cup, a head like a lettuce's: its outer leaves too stand well up and only
// their tips turn out. Lying nearly flat they were "plates on sticks".)
const RISES: readonly [inner: number, outer: number] = [1.38, 0.82];
// Laid open, as for its picture on a card (rosette-pictures.ts): each leaf so near to lying flat
// and its tip bent back by this share of what it is, so that the picture holds every leaf at its
// whole length. (Looked at down its stalk as it stands, a cup's leaves are foreshortened to
// "clover", and its picture was of another plant than the leaves near the eye.)
const LAID_OPEN = { rises: [0.5, 0.1] as const, bendsBack: 0.25 };
const LENGTHS: readonly [inner: number, outer: number] = [0.5, 1];
const BENDS_BACK: readonly [inner: number, outer: number] = [0.04, 0.62];
/** How far a leaf's edges stand above its midrib, as a share of its half width: it is folded like a boat, a little. */
const FOLD = 0.16;
/**
 * How each half's face takes the light across its width, as a lean of the way it faces: at the
 * midrib a little towards the other half (less than the fold itself: lit as steeply as it is
 * folded, a leaf was a light half and a dark half, like folded paper), and at its edge well
 * away from it, since a fleshy leaf's face is rounded and its margin rolled under. Faced one way
 * all across, a whole half shone at once, a white tile, where a rounded leaf shines in a streak.
 */
const FACES_ACROSS = { atMidrib: -0.06, atEdge: 0.42 };
/** How many shapes of rosette there are: one for each of a leaf atlas's four sprigs. */
export const ROSETTE_SHAPES = 4;
/** This share of a rosette's outer leaves are old and yellowed, to this colour beside the green. */
// (a clear yellow going brown, on one rosette in three: a pale yellow-green on every rosette was
// "one glowing leaf each", and none at all is not the plant either)
const YELLOWED = { share: 0.05, tint: [1.34, 1.02, 0.56] as Triple };
const rosetteStreams = createRandomStreams(192837465);

// What marks the plant: white half-flowers, a fan of five petals to one side as if the other half
// had been torn away, and white berries the size of a pea, in the joints of the leaves. One shape
// of rosette in four is in flower and one in fruit. They are coloured by their corners alone, and
// read a patch of plain white painted into a corner of the leaf's picture (`withPlainPatch`).
const PLAIN_PATCH = { left: 448, top: 192, side: 64 };
const PLAIN: readonly [number, number] = [
  (PLAIN_PATCH.left + PLAIN_PATCH.side / 2) / PICTURE.width,
  1 - (PLAIN_PATCH.top + PLAIN_PATCH.side / 2) / PICTURE.height,
];
const IN_FLOWER = 1;
const IN_FRUIT = 3;
// (lengths as shares of the longest leaf's; a flower stands so far out from the rosette's middle
// and so far up)
const FLOWER = {
  count: 4,
  petals: 5,
  long: 0.13,
  wide: 0.03,
  // (out among the outer leaves, where it is seen between them: in by the middle it was hidden
  // in the cup)
  out: [0.42, 0.62] as const,
  up: [0.3, 0.46] as const,
  fansOver: 2.5,
  petal: [1, 1, 0.96] as Triple,
  throat: [0.96, 0.93, 0.7] as Triple,
};
const BERRY = {
  count: 4,
  radius: 0.05,
  out: [0.3, 0.5] as const,
  up: [0.2, 0.36] as const,
  white: [0.95, 0.96, 0.93] as Triple,
};

/** The leaf's picture with a patch of plain white in its corner, for what is coloured by its corners alone. */
export function withPlainPatch(picture: HTMLCanvasElement): HTMLCanvasElement {
  const context = picture.getContext('2d');
  if (context === null) throw new Error("the leaf's picture cannot be drawn on");
  context.fillStyle = '#fff';
  context.fillRect(PLAIN_PATCH.left, PLAIN_PATCH.top, PLAIN_PATCH.side, PLAIN_PATCH.side);
  return picture;
}

/** The numbers of a rosette's shape as they are gathered. */
interface Gathered {
  positions: number[];
  uvs: number[];
  normals: number[];
  colours: number[];
}

/** A triangle of one plain colour at each corner, facing `normal`. */
function addPlain(
  { positions, uvs, normals, colours }: Gathered,
  corners: readonly (readonly [point: Triple, colour: Triple])[],
  normal: Triple,
): void {
  for (const [point, colour] of corners) {
    positions.push(...point);
    normals.push(...normal);
    uvs.push(...PLAIN);
    colours.push(...colour);
  }
}

const between = ([low, high]: readonly [number, number], share: number) =>
  low + (high - low) * share;

/** A half-flower in a leaf joint `round` the rosette: its petals fan out and up, away from the middle. */
function addFlower(gathered: Gathered, round: number, out: number, up: number): void {
  const centre: Triple = [Math.cos(round) * out, up, Math.sin(round) * out];
  // The fan's plane: level across the way it faces, and out-and-up along it.
  const across: Triple = [-Math.sin(round), 0, Math.cos(round)];
  const along: Triple = [Math.cos(round) * 0.8, 0.6, Math.sin(round) * 0.8];
  const normal: Triple = [-Math.cos(round) * 0.6, 0.8, -Math.sin(round) * 0.6];
  const reach = (angle: number, far: number, aside: number): Triple => {
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    return [
      centre[0] + (across[0] * c + along[0] * s) * far + (across[0] * -s + along[0] * c) * aside,
      centre[1] + (across[1] * c + along[1] * s) * far + (across[1] * -s + along[1] * c) * aside,
      centre[2] + (across[2] * c + along[2] * s) * far + (across[2] * -s + along[2] * c) * aside,
    ];
  };
  for (let petal = 0; petal < FLOWER.petals; petal++) {
    const angle = Math.PI / 2 + ((petal + 0.5) / FLOWER.petals - 0.5) * FLOWER.fansOver;
    const tip = reach(angle, FLOWER.long, 0);
    const left = reach(angle, FLOWER.long * 0.62, FLOWER.wide);
    const right = reach(angle, FLOWER.long * 0.62, -FLOWER.wide);
    addPlain(
      gathered,
      [
        [centre, FLOWER.throat],
        [left, FLOWER.petal],
        [tip, FLOWER.petal],
      ],
      normal,
    );
    addPlain(
      gathered,
      [
        [centre, FLOWER.throat],
        [tip, FLOWER.petal],
        [right, FLOWER.petal],
      ],
      normal,
    );
  }
}

/** A berry: eight faces, each lit as it faces. */
function addBerry(gathered: Gathered, [x, y, z]: Triple): void {
  const r = BERRY.radius;
  const ends: readonly Triple[] = [
    [x, y + r, z],
    [x, y - r, z],
  ];
  const round: readonly Triple[] = [
    [x + r, y, z],
    [x, y, z + r],
    [x - r, y, z],
    [x, y, z - r],
  ];
  for (const end of ends) {
    for (let side = 0; side < 4; side++) {
      const a = round[side];
      const b = round[(side + 1) % 4];
      const normal: Triple = [
        (a[0] + b[0] + end[0]) / 3 - x,
        (a[1] + b[1] + end[1]) / 3 - y,
        (a[2] + b[2] + end[2]) / 3 - z,
      ];
      addPlain(
        gathered,
        [
          [end, BERRY.white],
          [a, BERRY.white],
          [b, BERRY.white],
        ],
        normal,
      );
    }
  }
}

/** One leaf from the rosette's middle: `out` is the level way it grows, `rise` how steeply. */
function addLeaf(
  positions: number[],
  uvs: number[],
  normals: number[],
  colours: number[],
  out: number,
  rise: number,
  length: number,
  bendsBack: number,
  shade: number,
  tint: Triple,
): void {
  const [stalkX, stalkY] = PICTURE.stalk;
  const alongX = PICTURE.tip[0] - stalkX;
  const alongY = PICTURE.tip[1] - stalkY;
  const pictureLength = Math.hypot(alongX, alongY);
  const cosOut = Math.cos(out);
  const sinOut = Math.sin(out);
  // The rows across the leaf, stalk to tip: its midrib and its two edges.
  const rows: { middle: Triple; left: Triple; right: Triple; normal: Triple; uv: number[] }[] = [];
  let level = 0;
  let height = 0;
  let last = 0;
  for (const [along, edge] of [[0, 0.02] as const, ...OUTLINE]) {
    const slope = rise - bendsBack * along * along * 2.2;
    level += Math.cos(slope) * (along - last) * length;
    height += Math.sin(slope) * (along - last) * length;
    last = along;
    const half = edge * length;
    const middle: Triple = [cosOut * level, height, sinOut * level];
    // Across the leaf: level, square to the way it grows; its edges lifted by the fold.
    const acrossX = -sinOut;
    const acrossZ = cosOut;
    const lift = half * FOLD;
    // The way the leaf's face looks at this row: up, leaned back along the leaf by its slope.
    const normal: Triple = [-cosOut * Math.sin(slope), Math.cos(slope), -sinOut * Math.sin(slope)];
    const edgeAt = (side: number): Triple => [
      middle[0] + acrossX * half * side + normal[0] * lift,
      middle[1] + normal[1] * lift,
      middle[2] + acrossZ * half * side + normal[2] * lift,
    ];
    // Where the picture is read: along the midrib, and out to the leaf's upper edge for both sides.
    const read = READ_INSIDE.fromStalk + (1 - READ_INSIDE.fromStalk) * along * 0.97;
    const readEdge = edge * READ_INSIDE.edge * pictureLength;
    const midU = (stalkX + alongX * read) / PICTURE.width;
    const midV = 1 - (stalkY + alongY * read) / PICTURE.height;
    const outU = (stalkX + alongX * read + (alongY / pictureLength) * readEdge) / PICTURE.width;
    const outV =
      1 - (stalkY + alongY * read - (alongX / pictureLength) * readEdge) / PICTURE.height;
    rows.push({ middle, left: edgeAt(-1), right: edgeAt(1), normal, uv: [midU, midV, outU, outV] });
  }
  const corner = (point: Triple, normal: Triple, u: number, v: number, lit: number): void => {
    positions.push(...point);
    normals.push(...normal);
    uvs.push(u, v);
    colours.push(lit * tint[0], lit * tint[1], lit * tint[2]);
  };
  for (let row = 0; row + 1 < rows.length; row++) {
    const a = rows[row];
    const b = rows[row + 1];
    // (darker towards the stalk, down among the other leaves)
    const litA = shade * (0.6 + 0.4 * Math.min(1, row / 3));
    const litB = shade * (0.6 + 0.4 * Math.min(1, (row + 1) / 3));
    for (const side of ['left', 'right'] as const) {
      // The way each corner faces: the row's, leaned across the leaf by where on the half it is.
      const towardsItsEdge = side === 'left' ? 1 : -1;
      const facing = (n: Triple, lean: number): Triple => [
        n[0] + sinOut * lean * towardsItsEdge,
        n[1],
        n[2] - cosOut * lean * towardsItsEdge,
      ];
      const na = facing(a.normal, FACES_ACROSS.atMidrib);
      const nb = facing(b.normal, FACES_ACROSS.atMidrib);
      const ea = facing(a.normal, FACES_ACROSS.atEdge);
      const eb = facing(b.normal, FACES_ACROSS.atEdge);
      // (wound the same way seen from above on both halves: wound opposite ways, one half was
      // the leaf's upper side and the other its underside, a light half and a dark)
      const triangles: (readonly [Triple, Triple, number, number, number])[][] =
        side === 'left'
          ? [
              [
                [a.middle, na, a.uv[0], a.uv[1], litA],
                [b[side], eb, b.uv[2], b.uv[3], litB],
                [a[side], ea, a.uv[2], a.uv[3], litA],
              ],
              [
                [a.middle, na, a.uv[0], a.uv[1], litA],
                [b.middle, nb, b.uv[0], b.uv[1], litB],
                [b[side], eb, b.uv[2], b.uv[3], litB],
              ],
            ]
          : [
              [
                [a.middle, na, a.uv[0], a.uv[1], litA],
                [a[side], ea, a.uv[2], a.uv[3], litA],
                [b[side], eb, b.uv[2], b.uv[3], litB],
              ],
              [
                [a.middle, na, a.uv[0], a.uv[1], litA],
                [b[side], eb, b.uv[2], b.uv[3], litB],
                [b.middle, nb, b.uv[0], b.uv[1], litB],
              ],
            ];
      for (const triangle of triangles) {
        for (const [point, normal, u, v, lit] of triangle) corner(point, normal, u, v, lit);
      }
    }
  }
}

/**
 * A rosette of leaves round an upright stalk's end, its middle at the origin: the longest leaf is
 * one long, so a rosette drawn at a size is about that far across from middle to leaf tip.
 * `isLaidOpen` gives the same leaves pressed nearly flat, for the rosette's picture.
 */
export function createNaupakaRosette(which: number, isLaidOpen = false): BufferGeometry {
  const rises = isLaidOpen ? LAID_OPEN.rises : RISES;
  const bends = isLaidOpen ? LAID_OPEN.bendsBack : 1;
  const random = rosetteStreams(`a rosette of naupaka, ${which}`);
  const positions: number[] = [];
  const uvs: number[] = [];
  const normals: number[] = [];
  const colours: number[] = [];
  for (let leaf = 0; leaf < LEAVES; leaf++) {
    const outward = leaf / (LEAVES - 1);
    const mixed = ([inner, outer]: readonly [number, number]) => inner + (outer - inner) * outward;
    addLeaf(
      positions,
      uvs,
      normals,
      colours,
      leaf * TURN_BETWEEN_LEAVES + (random() - 0.5) * 0.55,
      mixed(rises) + (random() - 0.5) * 0.4,
      mixed(LENGTHS) * (0.8 + random() * 0.4),
      mixed(BENDS_BACK) * (0.5 + random()) * bends,
      // (the young leaves in the middle are the lightest: pale, tight, standing up)
      1.16 - 0.24 * outward + (random() - 0.5) * 0.08,
      outward > 0.6 && random() < YELLOWED.share ? YELLOWED.tint : GREEN,
    );
  }
  // (after the leaves, so that they are the leaves they were before there were flowers)
  const gathered: Gathered = { positions, uvs, normals, colours };
  if (which === IN_FLOWER) {
    for (let flower = 0; flower < FLOWER.count; flower++) {
      addFlower(
        gathered,
        random() * FULL_TURN,
        between(FLOWER.out, random()),
        between(FLOWER.up, random()),
      );
    }
  }
  if (which === IN_FRUIT) {
    // (a cluster in one joint)
    const round = random() * FULL_TURN;
    for (let berry = 0; berry < BERRY.count; berry++) {
      const at = round + (random() - 0.5) * 0.7;
      const out = between(BERRY.out, random());
      addBerry(gathered, [Math.cos(at) * out, between(BERRY.up, random()), Math.sin(at) * out]);
    }
  }
  const shape = new BufferGeometry();
  shape.setAttribute('position', new Float32BufferAttribute(positions, 3));
  shape.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  shape.setAttribute('normal', new Float32BufferAttribute(normals, 3));
  shape.setAttribute('color', new Float32BufferAttribute(colours, 3));
  return shape;
}
