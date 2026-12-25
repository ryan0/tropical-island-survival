import { BufferGeometry, Float32BufferAttribute } from 'three';
import type { Triple } from '../../core/maths';
import { cornersOf, textureAt } from './leaf-outline';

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

/** One leaf of a rosette, as it grows. */
interface LeafAsItGrows {
  /** Its stalk's end. */
  from: Triple;
  /** The level way it grows, and how steeply it rises (radians). */
  goes: number;
  rise: number;
  length: number;
  bendsBack: number;
  /** How light it is, and what its picture's colours are multiplied by. */
  shade: number;
  tint: Triple;
  /** How it differs from its fellows (`RosetteLeaf.differs`), and where its edge's waves begin. */
  sways: number;
  rolls: number;
  waves: number;
  wavesFrom: number;
}

/** A leaf's line is followed from stalk to tip in so many steps. */
const STEPS_ALONG_A_LEAF = 24;

/** One leaf of a rosette. */
export function addLeaf(
  { positions, uvs, normals, colours }: Gathered,
  kind: RosetteLeaf,
  { from, goes, rise, length, bendsBack, shade, tint, ...own }: LeafAsItGrows,
): void {
  const { facesAcross } = kind;
  const cosOut = Math.cos(goes);
  const sinOut = Math.sin(goes);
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
  addLeaf(
    gathered,
    { ...kind, outline },
    {
      from: [-0.5, 0.1, 0],
      goes: 0,
      rise: 0.05,
      length: 1,
      bendsBack: -curls,
      shade: 1,
      tint: GREEN,
      sways: 0,
      rolls: 0,
      waves: 0,
      wavesFrom: 0,
    },
  );
  const shape = new BufferGeometry();
  shape.setAttribute('position', new Float32BufferAttribute(gathered.positions, 3));
  shape.setAttribute('uv', new Float32BufferAttribute(gathered.uvs, 2));
  shape.setAttribute('normal', new Float32BufferAttribute(gathered.normals, 3));
  shape.setAttribute('color', new Float32BufferAttribute(gathered.colours, 3));
  return shape;
}
