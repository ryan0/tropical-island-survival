import { BufferGeometry, Float32BufferAttribute } from 'three';
import { lengthOfSides, type Triple } from '../../core/maths';

// One leaf of a rosette (leaf-rosettes.ts): what a kind's leaf is, how it is cut to its outline and
// bent, and how its picture is read.

/** The numbers of a rosette's shape as they are gathered. */
export interface Gathered {
  positions: number[];
  uvs: number[];
  normals: number[];
  colours: number[];
}

export const GREEN: Triple = [1, 1, 1];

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
  /** How far a leaf's very tip rolls under besides, at most (radians), as a fleshy leaf's does. Not at all if left out. */
  curlsUnder?: number;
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
   * For a whorl looked at from the side at arm's length: its leaves leave the shoot one after
   * another, the youngest at its middle and the oldest so far down, each from the shoot's own
   * skin, which is so far out there (all in leaf lengths). All from one point if left out, as
   * they are in every rosette's picture: a fan pinned to the end of a stick.
   */
  claspsItsShoot?: { down: number; out: readonly [inner: number, outer: number] };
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

/** A leaf's edge goes so far round its waves from stalk to tip (radians). */
const WAVES_ALONG_AN_EDGE = 11;

/** How one leaf differs from its fellows (`RosetteLeaf.differs`), each as it is for that leaf, and where its edge's waves begin. */
interface LeafsOwnWay {
  sways: number;
  rolls: number;
  waves: number;
  wavesFrom: number;
}
const STRAIGHT_AND_FLAT: LeafsOwnWay = { sways: 0, rolls: 0, waves: 0, wavesFrom: 0 };

/** A leaf's line is followed from stalk to tip in so many steps. */
const STEPS_ALONG_A_LEAF = 24;
/** Of the corners a leaf may have, so many times its outline's points are on its edge, and the rest on its midrib. */
const CORNERS_ON_ITS_EDGE = 1.5;

/**
 * Where a leaf's corners are, for an outline of so many points: along its midrib, and along its
 * edge, which is a curve through those points. The edge has more than the midrib: with one for
 * one a leaf at arm's length was cut from paper with straight snips, and its midrib, bent only
 * where its edge had a point, had a kink in it.
 */
function cornersOf(outline: RosetteLeaf['outline']): {
  onMidrib: readonly number[];
  onEdge: RosetteLeaf['outline'];
} {
  const points = [[0, 0.02] as const, ...outline];
  const last = points.length - 1;
  const steps = Math.round(outline.length * CORNERS_ON_ITS_EDGE);
  const alongMidrib = 2 * outline.length - steps + 1;
  // (past the tip the curve goes on down the other edge, where the tip is round, and straight on
  // where it is a point)
  const [beforeTip, edgeBeforeTip] = points[last - 1];
  const tipIsRound = edgeBeforeTip > 1 - beforeTip;
  const past = tipIsRound
    ? ([beforeTip, -edgeBeforeTip] as const)
    : ([2 - beforeTip, -edgeBeforeTip] as const);
  const before = [-points[1][0], 2 * points[0][1] - points[1][1]] as const;
  const point = (at: number) => (at < 0 ? before : at > last ? past : points[at]);
  // How the curve runs through a point: as the line between its neighbours does, and no faster
  // than its shorter side, or it would overrun a point that has another close by.
  const runsThrough = (at: number): readonly [number, number] => {
    const [a, b, c] = [point(at - 1), point(at), point(at + 1)];
    const alongIt = [c[0] - a[0], c[1] - a[1]] as const;
    const shorter = Math.min(
      lengthOfSides(b[0] - a[0], b[1] - a[1]),
      lengthOfSides(c[0] - b[0], c[1] - b[1]),
    );
    const by = Math.min(0.5, shorter / Math.max(1e-6, lengthOfSides(...alongIt)));
    return [alongIt[0] * by, alongIt[1] * by];
  };
  const onEdge = Array.from({ length: steps + 1 }, (_, step) => {
    const at = (step / steps) * last;
    const piece = Math.min(last - 1, Math.floor(at));
    const t = at - piece;
    const [from, to] = [points[piece], points[piece + 1]];
    const [setsOut, arrives] = [runsThrough(piece), runsThrough(piece + 1)];
    const curved = (axis: 0 | 1) =>
      from[axis] * (1 + 2 * t) * (1 - t) ** 2 +
      setsOut[axis] * t * (1 - t) ** 2 +
      to[axis] * t * t * (3 - 2 * t) -
      arrives[axis] * t * t * (1 - t);
    return [curved(0), Math.max(0, curved(1))] as const;
  });
  return {
    onMidrib: Array.from({ length: alongMidrib + 1 }, (_, step) => step / alongMidrib),
    onEdge,
  };
}

/** Where a leaf's picture is read, in its dots, at a share of the way along and so far from its midrib (a share of its length). */
function pictureAt(
  { picture, readInside, stalk = 0 }: RosetteLeaf,
  along: number,
  edge: number,
): readonly [x: number, y: number] {
  const [stalkX, stalkY] = picture.stalk;
  const alongX = picture.tip[0] - stalkX;
  const alongY = picture.tip[1] - stalkY;
  // (the half of the picture's leaf that is read for both of ours: the one to the left of the
  // way it grows, or the other)
  const half = picture.readsOtherHalf === true ? -1 : 1;
  const pictureLength = lengthOfSides(alongX, alongY);
  // Along the midrib, and out to the leaf's upper edge for both sides.
  const onTheBlade = Math.max(0, (along - stalk) / (1 - stalk));
  const read = readInside.fromStalk + (1 - readInside.fromStalk) * onTheBlade * 0.97;
  const aside =
    ((picture.midribBows ?? 0) * 4 * read * (1 - read) + edge * readInside.edge * pictureLength) *
    half;
  return [
    stalkX + alongX * read + (alongY / pictureLength) * aside,
    stalkY + alongY * read - (alongX / pictureLength) * aside,
  ];
}

function textureAt(kind: RosetteLeaf, along: number, edge: number): readonly [number, number] {
  const [x, y] = pictureAt(kind, along, edge);
  return [x / kind.picture.width, 1 - y / kind.picture.height];
}

/** The lines a leaf's picture is given (`withItsMidribAndMargin`): how wide in its dots, and how pale. */
export interface LeafsLines {
  midrib: { wideAtStalk: number; wideAtTip: number; colour: string };
  margin: { wide: number; colour: string };
}

/**
 * A leaf's picture with its midrib and its margin drawn along the lines they are read along. A
 * midrib, thick and near white, is what tells a leaf's upper side from a smooth green paddle, and
 * drawn at a leaf's size on the screen the photograph's own was gone; and a fleshy leaf's margin
 * is a pale line round it, for light gets through there: without it a leaf ended as a sheet of
 * paper does. (It is what gives a leaf its thickness, at no triangle's cost.)
 */
export function withItsMidribAndMargin(
  picture: HTMLCanvasElement,
  kind: RosetteLeaf,
  { midrib, margin }: LeafsLines,
): HTMLCanvasElement {
  const context = picture.getContext('2d');
  if (context === null) throw new Error("the leaf's picture cannot be drawn on");
  context.lineJoin = 'round';
  context.strokeStyle = margin.colour;
  context.lineWidth = margin.wide;
  context.beginPath();
  for (const [along, edge] of cornersOf(kind.outline).onEdge) {
    context.lineTo(...pictureAt(kind, along, edge));
  }
  context.stroke();
  context.strokeStyle = midrib.colour;
  const pieces = 12;
  for (let piece = 0; piece < pieces; piece++) {
    const share = piece / pieces;
    context.lineWidth = midrib.wideAtStalk + (midrib.wideAtTip - midrib.wideAtStalk) * share;
    context.beginPath();
    context.moveTo(...pictureAt(kind, share, 0));
    context.lineTo(...pictureAt(kind, share + 1 / pieces, 0));
    context.stroke();
  }
  return picture;
}

/** One leaf from the rosette's middle: `out` is the level way it grows, `rise` how steeply. */
export function addLeaf(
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
  const { facesAcross } = kind;
  const cosOut = Math.cos(out);
  const sinOut = Math.sin(out);
  const cosRoll = Math.cos(own.rolls);
  const sinRoll = Math.sin(own.rolls);
  // (its tip rolls under in its last quarter, one leaf's more than the next's)
  const curlsUnder = (kind.curlsUnder ?? 0) * ((own.wavesFrom * 1.7) % 1);
  const slopeAt = (along: number) =>
    rise - bendsBack * along * along * 2.2 - curlsUnder * along ** 7;
  /** What the leaf is at a share of the way along: its midrib's place there, and the ways it faces. */
  const lineAt = (along: number) => {
    // (followed in short steps, so that the leaf is one curve however few corners show it)
    let level = 0;
    let height = 0;
    const steps = Math.ceil(along * STEPS_ALONG_A_LEAF);
    for (let step = 0; step < steps; step++) {
      const slope = slopeAt(((step + 0.5) / steps) * along);
      level += Math.cos(slope) * (along / steps) * length;
      height += Math.sin(slope) * (along / steps) * length;
    }
    const slope = slopeAt(along);
    // Across the leaf: level, square to the way it grows, before it is rolled about its midrib.
    const aside = own.sways * along * along * length;
    const middle: Triple = [
      from[0] + cosOut * level - sinOut * aside,
      from[1] + height,
      from[2] + sinOut * level + cosOut * aside,
    ];
    // The way the leaf's face looks here: up, leaned back along the leaf by its slope.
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
    return { middle, across, normal };
  };
  /** A corner of the leaf's shape: where it is, how it faces, where it reads the picture, how light it is, and how far along the leaf. */
  interface Corner {
    point: Triple;
    normal: Triple;
    uv: readonly [number, number];
    lit: number;
    along: number;
  }
  // (darker towards the stalk, down among the other leaves of a whorl)
  const atStalk = kind.alongAShoot === undefined ? 0.6 : 0.9;
  const litAt = (along: number) => shade * (atStalk + (1 - atStalk) * Math.min(1, along / 0.55));
  /** A corner on the midrib as one half has it (`side` 0 to the left, 1 to the right), or on that half's edge. */
  const cornerAt = (along: number, edge: number | null, side: -1 | 1): Corner => {
    const { middle, across, normal } = lineAt(along);
    const lean = (edge === null ? facesAcross.atMidrib : facesAcross.atEdge) * side;
    const halfWidth = (edge ?? 0) * length;
    // (its edges lifted by the fold, and by their waves, which run opposite ways on its two sides)
    const wave = own.waves * Math.sin(own.wavesFrom + along * WAVES_ALONG_AN_EDGE);
    const lift = halfWidth * (kind.fold + wave * side);
    const offMidrib = halfWidth * side;
    return {
      point: [
        middle[0] + across[0] * offMidrib + normal[0] * lift,
        middle[1] + across[1] * offMidrib + normal[1] * lift,
        middle[2] + across[2] * offMidrib + normal[2] * lift,
      ],
      normal: [
        normal[0] + across[0] * lean,
        normal[1] + across[1] * lean,
        normal[2] + across[2] * lean,
      ],
      uv: textureAt(kind, along, edge ?? 0),
      lit: litAt(along),
      along,
    };
  };
  const { onMidrib, onEdge } = cornersOf(kind.outline);
  const add = ({ point, normal, uv, lit }: Corner): void => {
    positions.push(...point);
    normals.push(...normal);
    uvs.push(...uv);
    colours.push(lit * tint[0], lit * tint[1], lit * tint[2]);
  };
  for (const side of [-1, 1] as const) {
    const middles = onMidrib.map((along) => cornerAt(along, null, side));
    const edges = onEdge.map(([along, edge]) => cornerAt(along, edge, side));
    // (wound the same way seen from above on both halves: wound opposite ways, one half was
    // the leaf's upper side and the other its underside, a light half and a dark)
    const triangle = (a: Corner, further: Corner, nearer: Corner): void => {
      for (const each of side === -1 ? [a, further, nearer] : [a, nearer, further]) add(each);
    };
    // From stalk to tip between the two lines, whichever is behind going on to its next corner.
    // (At the tip they meet, and the midrib's last step would be a triangle of no size.)
    let m = 0;
    let e = 0;
    while (e + 1 < edges.length) {
      const midribIsBehind = m + 2 < middles.length && middles[m + 1].along <= edges[e + 1].along;
      if (midribIsBehind) triangle(middles[m], middles[++m], edges[e]);
      else triangle(middles[m], edges[e + 1], edges[e++]);
    }
  }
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
