import { BufferGeometry, Float32BufferAttribute } from 'three';
import { FULL_TURN, lengthOfSides, type Triple } from '../../core/maths';
import { createRandomStreams, type Random } from '../../core/random';

// A rosette of a plant's own leaves round a twig's end, for the rosettes within a few metres of
// the eye (near-instances.ts draws it there over the plant's own shape) and, laid open, for the
// picture its card bears further off (rosette-pictures.ts). Each leaf is a shape of its own, bent
// along its length and folded a little along its midrib, and its outline is the outline of the
// leaf in the photograph its face is read from: there is no cut-out edge to show its dots, and
// each leaf takes the light as it faces. What a kind's leaf is, is in its own file
// (naupaka-leaves.ts, heliotrope-leaves.ts).

/** A kind of leaf, and the rosette it grows in. */
export interface RosetteLeaf {
  /** Names its shapes' streams of random numbers. */
  name: string;
  /**
   * The leaf in its picture: the picture's size, and where the leaf's stalk and its tip are, in
   * the picture's dots. One half of it is read for both halves of ours: the half to the left of
   * the way it grows, or the other.
   */
  picture: {
    width: number;
    height: number;
    stalk: readonly [number, number];
    tip: readonly [number, number];
    readsOtherHalf?: boolean;
    /** How far its midrib bows out of the straight line from stalk to tip half way along, towards the half that is read (dots). Not at all if left out. */
    midribBows?: number;
  };
  /** How far its edge stands from its midrib at each share of the way along, as a share of its length. */
  outline: readonly (readonly [along: number, edge: number])[];
  /**
   * The first share of its length that is bare stalk, for a leaf held out on one: the picture,
   * which is of the blade, is laid from there on. None if left out.
   */
  stalk?: number;
  /**
   * The picture is read a little inside the leaf's own edge and stalk: at them it holds the
   * light rim and the dark gaps of what lay round the leaf, which show as a fringe and as pinholes.
   */
  readInside: { edge: number; fromStalk: number };
  leaves: number;
  // From the innermost leaf to the outermost: how far each stands up from lying flat (radians),
  // how long it is, how far its tip bends back down, and how light it is.
  rises: readonly [inner: number, outer: number];
  lengths: readonly [inner: number, outer: number];
  bendsBack: readonly [inner: number, outer: number];
  shades: readonly [inner: number, outer: number];
  /**
   * Laid open, as for its picture on a card: each leaf so near to lying flat and its tip bent
   * back by this share of what it is, so that the picture holds every leaf at its whole length.
   * (Looked at down its stalk as it stands, a cup's leaves are foreshortened to "clover", and
   * its picture was of another plant than the leaves near the eye.)
   * Laid so, broad leaves that stood one behind another lie edge to edge, all of one tone, and a
   * whorl a few steps off was one leaf of many lobes, a maple's: so a kind may have them so much
   * `narrower` there, and as light as `shades` says, the lower ones in the upper ones' shade.
   */
  laidOpen: {
    rises: readonly [inner: number, outer: number];
    bendsBack: number;
    narrower?: number;
    shades?: readonly [inner: number, outer: number];
  };
  /** How far a leaf's edges stand above its midrib, as a share of its half width: it is folded like a boat, a little. */
  fold: number;
  /**
   * How each half's face takes the light across its width, as a lean of the way it faces: at the
   * midrib a little towards the other half (less than the fold itself: lit as steeply as it is
   * folded, a leaf was a light half and a dark half, like folded paper), and at its edge well
   * away from it, since a fleshy leaf's face is rounded and its margin rolled under. Faced one way
   * all across, a whole half shone at once, a white tile, where a rounded leaf shines in a streak.
   */
  facesAcross: { atMidrib: number; atEdge: number };
  /**
   * How far one leaf differs from the next, at most: how far its tip lies to one side of the way
   * it sets out (a share of its length), how far it is rolled about its midrib (radians), and how
   * high its edges run in waves (a share of its half width). Alike and straight, the leaves of a
   * rosette were "moulded plastic"; and it costs nothing, for no leaf has a corner more.
   */
  differs: { sways: number; rolls: number; waves: number };
  /** This share of a rosette's outer leaves are old and yellowed, to this colour beside the green. */
  yellowed: { share: number; tint: Triple };
  /**
   * For a tree whose leaves stand one after another along the end of a shoot, and not in a
   * whorl at its tip: the shoot lies across the spray from `from` to `to` (in leaf lengths, the
   * spray's middle at 0), the oldest leaf at its `from` end and the youngest at its tip, each
   * to one side and the next to the other, up to so far round from the way the shoot runs
   * (radians). The shoot itself is drawn, of this colour. All from one point, a spray's
   * picture on a card was one leaf of many lobes, "a papaya's or a maple's"; and such a spray's
   * leaves are not darkened towards their stalks, which made of it a star with a dark middle.
   */
  alongAShoot?: { from: number; to: number; splay: number; twig: Triple };
}

/** How many shapes of rosette a kind has: one for each of a leaf atlas's four sprigs. */
export const ROSETTE_SHAPES = 4;
const GREEN: Triple = [1, 1, 1];
/** A leaf's green, so much warmer than its kind's (cooler, below 0). */
const ofItsOwnGreen = (warmer: number): Triple => [1 + warmer, 1 + warmer * 0.3, 1 - warmer];
/**
 * An old leaf hangs so much lower than its fellows (radians), under the whorl, as it does the week
 * before it falls. (Held up among them it was a yellow tongue out of every fourth rosette alike.)
 */
const AN_OLD_LEAF_HANGS = 1.15;
/**
 * One leaf's green against the next: warmer or cooler by up to this (red and blue the other way
 * about), and lighter or darker. A photograph's leaves are of every age, from a young yellow-green
 * to an old dark one, and ours were all one paint.
 */
const LEAVES_DIFFER = { warmth: 0.08, lightness: 0.12 };
/** A leaf's edge goes so far round its wave from one row of its corners to the next (radians). */
const A_WAVES_STEP = 1.4;
/** A leaf this far round from the last (the golden angle), the first innermost. */
const TURN_BETWEEN_LEAVES = 2.39996;
const rosetteStreams = createRandomStreams(192837465);

/** The numbers of a rosette's shape as they are gathered. */
export interface Gathered {
  positions: number[];
  uvs: number[];
  normals: number[];
  colours: number[];
}

// What a rosette bears beside its leaves, its flowers, buds and fruit, is coloured by its corners
// alone, and reads a patch of plain white painted into the top left corner of the leaf's picture,
// where no kind's leaf lies. (In the bottom right one it covered Cordia's tip, and every leaf of
// it ended in white.)
const PLAIN_PATCH = 64;

/** A leaf's picture with a patch of plain white in its corner, for what is coloured by its corners alone. */
export function withPlainPatch(picture: HTMLCanvasElement): HTMLCanvasElement {
  const context = picture.getContext('2d');
  if (context === null) throw new Error("the leaf's picture cannot be drawn on");
  context.fillStyle = '#fff';
  context.fillRect(0, 0, PLAIN_PATCH, PLAIN_PATCH);
  return picture;
}

/** Where in a leaf's picture the plain patch's middle is, as texture coordinates. */
export function plainSpotOf({ width, height }: RosetteLeaf['picture']): readonly [number, number] {
  return [PLAIN_PATCH / 2 / width, 1 - PLAIN_PATCH / 2 / height];
}

/** Whether a corner reads that patch, asked in a vertex shader: a flower's or a fruit's does. */
export function readsPlainPatch({ width, height }: { width: number; height: number }): string {
  return `uv.x < ${(PLAIN_PATCH / width).toFixed(4)} && uv.y > ${(1 - PLAIN_PATCH / height).toFixed(4)}`;
}

/** A triangle that reads one spot of the picture, coloured at each corner and facing `normal`. */
export function addPlain(
  { positions, uvs, normals, colours }: Gathered,
  corners: readonly (readonly [point: Triple, colour: Triple])[],
  normal: Triple,
  readAt: readonly [u: number, v: number],
): void {
  for (const [point, colour] of corners) {
    positions.push(...point);
    normals.push(...normal);
    uvs.push(...readAt);
    colours.push(...colour);
  }
}

/** How one leaf differs from its fellows (`RosetteLeaf.differs`), each as it is for that leaf, and where its edge's waves begin. */
interface LeafsOwnWay {
  sways: number;
  rolls: number;
  waves: number;
  wavesFrom: number;
}
const STRAIGHT_AND_FLAT: LeafsOwnWay = { sways: 0, rolls: 0, waves: 0, wavesFrom: 0 };

/** One leaf from the rosette's middle: `out` is the level way it grows, `rise` how steeply. */
function addLeaf(
  kind: RosetteLeaf,
  { positions, uvs, normals, colours }: Gathered,
  out: number,
  rise: number,
  length: number,
  bendsBack: number,
  shade: number,
  tint: Triple,
  from: Triple = [0, 0, 0],
  own: LeafsOwnWay = STRAIGHT_AND_FLAT,
): void {
  const { picture, readInside, facesAcross, stalk = 0 } = kind;
  const [stalkX, stalkY] = picture.stalk;
  const alongX = picture.tip[0] - stalkX;
  const alongY = picture.tip[1] - stalkY;
  // (the half of the picture's leaf that is read for both of ours: the one to the left of the
  // way it grows, or the other)
  const half = picture.readsOtherHalf === true ? -1 : 1;
  const pictureLength = lengthOfSides(alongX, alongY);
  const cosOut = Math.cos(out);
  const sinOut = Math.sin(out);
  // The rows across the leaf, stalk to tip: its midrib and its two edges.
  const rows: {
    middle: Triple;
    left: Triple;
    right: Triple;
    across: Triple;
    normal: Triple;
    uv: number[];
  }[] = [];
  const cosRoll = Math.cos(own.rolls);
  const sinRoll = Math.sin(own.rolls);
  let level = 0;
  let height = 0;
  let last = 0;
  for (const [along, edge] of [[0, 0.02] as const, ...kind.outline]) {
    const slope = rise - bendsBack * along * along * 2.2;
    level += Math.cos(slope) * (along - last) * length;
    height += Math.sin(slope) * (along - last) * length;
    last = along;
    const halfWidth = edge * length;
    // Across the leaf: level, square to the way it grows, before it is rolled about its midrib.
    const aside = own.sways * along * along * length;
    const middle: Triple = [
      from[0] + cosOut * level - sinOut * aside,
      from[1] + height,
      from[2] + sinOut * level + cosOut * aside,
    ];
    // The way the leaf's face looks at this row: up, leaned back along the leaf by its slope.
    const up: Triple = [-cosOut * Math.sin(slope), Math.cos(slope), -sinOut * Math.sin(slope)];
    const across: Triple = [
      -sinOut * cosRoll + up[0] * sinRoll,
      up[1] * sinRoll,
      cosOut * cosRoll + up[2] * sinRoll,
    ];
    const normal: Triple = [
      up[0] * cosRoll + sinOut * sinRoll,
      up[1] * cosRoll,
      up[2] * cosRoll - cosOut * sinRoll,
    ];
    // (its edges lifted by the fold, and by their waves, which run opposite ways on its two sides)
    const wave = own.waves * Math.sin(own.wavesFrom + rows.length * A_WAVES_STEP);
    const edgeAt = (side: number): Triple => {
      const lift = halfWidth * (kind.fold + wave * side);
      return [
        middle[0] + across[0] * halfWidth * side + normal[0] * lift,
        middle[1] + across[1] * halfWidth * side + normal[1] * lift,
        middle[2] + across[2] * halfWidth * side + normal[2] * lift,
      ];
    };
    // Where the picture is read: along the midrib, and out to the leaf's upper edge for both sides.
    const onTheBlade = Math.max(0, (along - stalk) / (1 - stalk));
    const read = readInside.fromStalk + (1 - readInside.fromStalk) * onTheBlade * 0.97;
    const readEdge = edge * readInside.edge * pictureLength * half;
    const bows = (picture.midribBows ?? 0) * 4 * read * (1 - read) * half;
    const readAt = (aside: number): [u: number, v: number] => [
      (stalkX + alongX * read + (alongY / pictureLength) * aside) / picture.width,
      1 - (stalkY + alongY * read - (alongX / pictureLength) * aside) / picture.height,
    ];
    rows.push({
      middle,
      left: edgeAt(-1),
      right: edgeAt(1),
      across,
      normal,
      uv: [...readAt(bows), ...readAt(bows + readEdge)],
    });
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
    // (darker towards the stalk, down among the other leaves of a whorl)
    const atStalk = kind.alongAShoot === undefined ? 0.6 : 0.9;
    const litA = shade * (atStalk + (1 - atStalk) * Math.min(1, row / 3));
    const litB = shade * (atStalk + (1 - atStalk) * Math.min(1, (row + 1) / 3));
    for (const side of ['left', 'right'] as const) {
      // The way each corner faces: the row's, leaned across the leaf by where on the half it is.
      const towardsItsEdge = side === 'left' ? -1 : 1;
      const facing = ({ normal, across }: typeof a, lean: number): Triple => [
        normal[0] + across[0] * lean * towardsItsEdge,
        normal[1] + across[1] * lean * towardsItsEdge,
        normal[2] + across[2] * lean * towardsItsEdge,
      ];
      const na = facing(a, facesAcross.atMidrib);
      const nb = facing(b, facesAcross.atMidrib);
      const ea = facing(a, facesAcross.atEdge);
      const eb = facing(b, facesAcross.atEdge);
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

/** The shoot a spray's leaves stand along: a strip seen from above and below, and one seen from the side. */
function addShoot(
  gathered: Gathered,
  { from, to, twig }: NonNullable<RosetteLeaf['alongAShoot']>,
  readAt: readonly [number, number],
): void {
  const thick = 0.022;
  const foot = from - 0.12;
  const strips: readonly (readonly [across: Triple, normal: Triple])[] = [
    [
      [0, 0, 1],
      [0, 1, 0],
    ],
    [
      [0, 1, 0],
      [0, 0, 1],
    ],
  ];
  for (const [across, normal] of strips) {
    const corner = (along: number, side: number, share: number): [Triple, Triple] => [
      [along, across[1] * thick * side * share - 0.01, across[2] * thick * side * share],
      twig,
    ];
    addPlain(
      gathered,
      [corner(foot, -1, 1), corner(foot, 1, 1), corner(to, 1, 0.5)],
      normal,
      readAt,
    );
    addPlain(
      gathered,
      [corner(foot, -1, 1), corner(to, 1, 0.5), corner(to, -1, 0.5)],
      normal,
      readAt,
    );
  }
}

/**
 * A rosette of leaves round an upright stalk's end, its middle at the origin: the longest leaf is
 * one long, so a rosette drawn at a size is about that far across from middle to leaf tip.
 * `isLaidOpen` gives the same leaves pressed nearly flat, for the rosette's picture. `adorn` adds
 * what else the rosette bears, its flowers or its fruit, after the leaves.
 */
export function createRosette(
  kind: RosetteLeaf,
  which: number,
  isLaidOpen: boolean,
  adorn?: (gathered: Gathered, which: number, random: Random) => void,
): BufferGeometry {
  const rises = isLaidOpen ? kind.laidOpen.rises : kind.rises;
  const bends = isLaidOpen ? kind.laidOpen.bendsBack : 1;
  const shades = isLaidOpen ? (kind.laidOpen.shades ?? kind.shades) : kind.shades;
  const wide = isLaidOpen ? (kind.laidOpen.narrower ?? 1) : 1;
  const drawnKind =
    wide === 1
      ? kind
      : { ...kind, outline: kind.outline.map(([along, edge]) => [along, edge * wide] as const) };
  const random = rosetteStreams(`${kind.name}, ${which}`);
  // (and how its leaves differ from another stream, so that they stand where they stood)
  const differs = rosetteStreams(`${kind.name}, ${which}, how its leaves differ`);
  const upTo = (most: number) => (differs() * 2 - 1) * most;
  const gathered: Gathered = { positions: [], uvs: [], normals: [], colours: [] };
  const shoot = kind.alongAShoot;
  for (let leaf = 0; leaf < kind.leaves; leaf++) {
    const outward = leaf / (kind.leaves - 1);
    const mixed = ([inner, outer]: readonly [number, number]) => inner + (outer - inner) * outward;
    const toOneSide = leaf % 2 === 0 ? 1 : -1;
    // (the leaf's own numbers, drawn in the order they always were)
    const round = random();
    const rise = mixed(rises) + (random() - 0.5) * 0.4;
    const length = mixed(kind.lengths) * (0.8 + random() * 0.4);
    const bendsBack = mixed(kind.bendsBack) * (0.5 + random()) * bends;
    const shade = mixed(shades) + (random() - 0.5) * 0.08;
    const isOld = outward > 0.6 && random() < kind.yellowed.share;
    addLeaf(
      drawnKind,
      gathered,
      // (along a shoot, each to a side of its own and any way from nearly along it to as far
      // round as the splay: evenly fanned, a spray was "a hand", a schefflera's leaf)
      shoot === undefined
        ? leaf * TURN_BETWEEN_LEAVES + (round - 0.5) * 0.55
        : toOneSide * shoot.splay * (0.18 + 0.82 * round),
      isOld && !isLaidOpen ? rise - AN_OLD_LEAF_HANGS : rise,
      length,
      bendsBack,
      // (the young leaves in the middle are the lightest: pale, tight, standing up)
      shade * (1 + upTo(LEAVES_DIFFER.lightness)),
      isOld ? kind.yellowed.tint : ofItsOwnGreen(upTo(LEAVES_DIFFER.warmth)),
      shoot === undefined ? undefined : [shoot.to + (shoot.from - shoot.to) * outward, 0, 0],
      {
        sways: upTo(kind.differs.sways),
        rolls: upTo(kind.differs.rolls),
        waves: kind.differs.waves * (0.4 + 0.6 * differs()),
        wavesFrom: differs() * FULL_TURN,
      },
    );
  }
  if (shoot !== undefined) addShoot(gathered, shoot, plainSpotOf(kind.picture));
  // (after the leaves, so that they are the leaves they were before there were flowers)
  adorn?.(gathered, which, random);
  const shape = new BufferGeometry();
  shape.setAttribute('position', new Float32BufferAttribute(gathered.positions, 3));
  shape.setAttribute('uv', new Float32BufferAttribute(gathered.uvs, 2));
  shape.setAttribute('normal', new Float32BufferAttribute(gathered.normals, 3));
  shape.setAttribute('color', new Float32BufferAttribute(gathered.colours, 3));
  return shape;
}

/**
 * One leaf of a kind by itself, lying where it fell: its middle over the origin and a little
 * above it, nearly flat, its tip curled up off the ground by `curls` (radians). The longest it
 * can be is one long.
 */
export function createFallenLeaf(kind: RosetteLeaf, curls: number): BufferGeometry {
  const gathered: Gathered = { positions: [], uvs: [], normals: [], colours: [] };
  // (every second point of its outline, and its tip: it is a hand long and lies among
  // thousands, and in all its points the ground round the eye was a hundred thousand triangles)
  const last = kind.outline.length - 1;
  const outline = kind.outline.filter((_, point) => point % 2 === 0 || point === last);
  addLeaf({ ...kind, outline }, gathered, 0, 0.05, 1, -curls, 1, GREEN, [-0.5, 0.1, 0]);
  const shape = new BufferGeometry();
  shape.setAttribute('position', new Float32BufferAttribute(gathered.positions, 3));
  shape.setAttribute('uv', new Float32BufferAttribute(gathered.uvs, 2));
  shape.setAttribute('normal', new Float32BufferAttribute(gathered.normals, 3));
  shape.setAttribute('color', new Float32BufferAttribute(gathered.colours, 3));
  return shape;
}

/**
 * A berry as it is seen from a step away: five sides, a top and a bottom, lit as a ball is and
 * darker underneath. (Of eight flat faces, a white one was a square in the air.) `isOpenBelow`
 * leaves out its bottom, for a bud among others.
 */
export function addBerry(
  gathered: Gathered,
  [x, y, z]: Triple,
  radius: number,
  colour: Triple,
  readAt: readonly [u: number, v: number],
  isOpenBelow = false,
): void {
  const RINGS = [
    [1, 0],
    [0.45, 0.89],
    [-0.45, 0.89],
    [-1, 0],
  ] as const;
  const SIDES = 5;
  const corner = (ring: number, side: number): readonly [Triple, Triple] => {
    const [up, out] = RINGS[ring];
    const round = ((side + (ring === 2 ? 0.5 : 0)) / SIDES) * FULL_TURN;
    const lit = 0.72 + 0.28 * up;
    return [
      [x + Math.cos(round) * out * radius, y + up * radius, z + Math.sin(round) * out * radius],
      [colour[0] * lit, colour[1] * lit, colour[2] * lit],
    ];
  };
  const face = (...corners: readonly (readonly [Triple, Triple])[]) => {
    const middle = [0, 1, 2].map(
      (axis) => corners.reduce((sum, [at]) => sum + at[axis], 0) / corners.length,
    );
    addPlain(gathered, corners, [middle[0] - x, middle[1] - y, middle[2] - z], readAt);
  };
  for (let side = 0; side < SIDES; side++) {
    face(corner(0, 0), corner(1, side + 1), corner(1, side));
    face(corner(1, side), corner(1, side + 1), corner(2, side));
    face(corner(1, side + 1), corner(2, side + 1), corner(2, side));
    if (!isOpenBelow) face(corner(2, side), corner(2, side + 1), corner(3, 0));
  }
}

/** A flower's petals: how many, each so long and so wide, fanned over so many radians, coloured from its throat to its petals' ends. */
export interface Petals {
  petals: number;
  long: number;
  wide: number;
  fansOver: number;
  petal: Triple;
  throat: Triple;
  /** For a trumpet: how far its petals' ends stand out of the fan's plane, as a share of their length. Flat if left out. */
  flares?: number;
  /** How wide a petal's end is, as a share of its greatest width: a point if left out. */
  blunt?: number;
}

/**
 * A fan of petals about `centre`, in the plane of `across` and `along` and spread about `along`:
 * a half-flower's if it fans over half a turn, a whole flower's if over a whole one.
 */
export function addPetals(
  gathered: Gathered,
  flower: Petals,
  centre: Triple,
  across: Triple,
  along: Triple,
  normal: Triple,
  readAt: readonly [u: number, v: number],
): void {
  const reach = (angle: number, far: number, aside: number): Triple => {
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    return [
      centre[0] + (across[0] * c + along[0] * s) * far + (across[0] * -s + along[0] * c) * aside,
      centre[1] + (across[1] * c + along[1] * s) * far + (across[1] * -s + along[1] * c) * aside,
      centre[2] + (across[2] * c + along[2] * s) * far + (across[2] * -s + along[2] * c) * aside,
    ];
  };
  for (let petal = 0; petal < flower.petals; petal++) {
    const angle = Math.PI / 2 + ((petal + 0.5) / flower.petals - 0.5) * flower.fansOver;
    const raised = (point: Triple, share: number): Triple => {
      const by = (flower.flares ?? 0) * flower.long * share;
      return [point[0] + normal[0] * by, point[1] + normal[1] * by, point[2] + normal[2] * by];
    };
    const left = raised(reach(angle, flower.long * 0.62, flower.wide), 0.7);
    const right = raised(reach(angle, flower.long * 0.62, -flower.wide), 0.7);
    const endsWide = flower.wide * (flower.blunt ?? 0);
    const tipLeft = raised(reach(angle, flower.long, endsWide), 1);
    const tipRight = raised(reach(angle, flower.long, -endsWide), 1);
    addPlain(
      gathered,
      [
        [centre, flower.throat],
        [left, flower.petal],
        [tipLeft, flower.petal],
      ],
      normal,
      readAt,
    );
    addPlain(
      gathered,
      [
        [centre, flower.throat],
        [tipRight, flower.petal],
        [right, flower.petal],
      ],
      normal,
      readAt,
    );
    if (endsWide === 0) continue;
    addPlain(
      gathered,
      [
        [centre, flower.throat],
        [tipLeft, flower.petal],
        [tipRight, flower.petal],
      ],
      normal,
      readAt,
    );
  }
}
