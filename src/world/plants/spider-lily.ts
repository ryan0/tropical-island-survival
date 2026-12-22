import { FULL_TURN, type Triple } from '../../core/maths';
import type { Random } from '../../core/random';
import type { PlantModel } from './plant-shape';
import { createTriangles, type Corner, type Triangles } from './plant-triangles';

// The spider lily (Crinum asiaticum; docs/ISLET.md): a fountain of broad strap leaves as long as
// an arm, from a neck as thick as a wrist. The young leaves in its middle stand nearly upright;
// the rest lean out all round and arch over, each a channel along its midrib; the oldest lie on
// the ground and turn yellow and brown. A grown one carries a head of white flowers on a stalk
// among its leaves. Its leaves and its flowers are cut from photographs (pictures/crinum.webp).
// (It was a low star of plain green blades with a sparkle on a stick: "an agave".)

// Where things are in its picture, as three.js reads one (across from the left, up from the
// foot): a stretch of leaf across the whole of its upper half, the veins running across it; a
// head of flowers in the left half of its lower half.
const IN_THE_PICTURE = {
  /** A leaf reads this stretch from end to end and back, along its length; and these rows from edge to edge. */
  leafAlong: [0.02, 0.98],
  leafAcross: [0.54, 0.96],
  flowers: { left: 0.005, right: 0.495, foot: 0.005, top: 0.495 },
} as const;

const LILY = {
  /** Its neck, the bases of its leaves wrapped together: how tall, and its radius at the ground and at its top (m). */
  // (short, and the pale tan of old leaf bases: tall and green it was "a fan on a post". A
  // forearm tall since its leaves spring from all along it, the outer ones from low down: from
  // one point at the ground they were "a spearhead" each, and the plant knee high.)
  neck: { height: 0.34, radius: [0.105, 0.085], sides: 6 },
  // (a clump of them: with two dozen it was "a yucca-like fan of a few narrow leaves")
  leaves: 40,
  /** A leaf's length and its greatest width (m), the innermost and the outermost. */
  // (long enough to fall over: an arm's length, they stood out like blades)
  length: [0.9, 1.5],
  // (a hand wide and more: narrower and folded to a channel, they were "narrow daggers in a
  // star like an agave")
  width: [0.145, 0.2],
  /** How far it rises from level where it leaves the neck (radians), the innermost and the outermost. */
  // (steeply, all of them, and arching over in their outer half: rising a little and bending
  // from the foot, they lay out flat round the neck, "a stiff, spiky agave-like rosette" from
  // above however floppy)
  rises: [1.52, 1.1],
  /** How far it has bent over by its tip (radians), the innermost and the outermost. */
  bendsOver: [0.85, 2.55],
  bendsLate: 1.9,
  /** So many lengths to a leaf near the eye, and to one further off. */
  // (of five even lengths, and then of eight, an arching leaf was "faceted", "strips with
  // visible polygon elbows"; of sixteen it was "one continuous curved strap" to a fresh judge
  // shown both, and cost a frame 67 thousand triangles in the clearing. Ten that shorten
  // towards the tip turn less at the worst than sixteen even ones.)
  pieces: [10, 3],
  /**
   * Near the eye a leaf's lengths shorten towards its tip, where it bends: the share of the way
   * along that each ends at is raised to this, so that each turns about as far as the last
   * (one over `bendsLate`).
   */
  lengthsGather: 0.53,
  /** A leaf wears its picture there and back so many times, near the eye and further off. */
  // (eight, as when it had eight lengths: over each of fourteen it was "blotchy, a mottling")
  pictureStretches: [8, 3],
  /** Its edges stand this share of its half width above its midrib: a channel. */
  channel: 0.16,
  /** Its width at its foot, as a share of its greatest, which it reaches this far along. */
  // (nearly its full width from the foot: a strap's edges run side by side)
  footWidth: 0.84,
  // (widest a third of the way along, and a long point from there: widest half way and blunt,
  // a leaf was a paddle)
  // (and, the fourth time it was "an agave... narrow and pointed": a strap, as wide for most
  // of its length as it is at its widest, and a short point)
  widestAt: 0.36,
  tapers: 5,
  /** The outermost so many are old: what their colour is multiplied by at foot and tip, and how far they droop more. */
  // (a dull straw at the foot and brown by the tip, lying out on the ground: the photographs'
  // clumps all have a few. Six of a bright yellow were a skirt round every lily alike.)
  old: 4,
  oldTint: [
    [1.1, 0.98, 0.58],
    [0.98, 0.74, 0.44],
  ] as readonly [Triple, Triple],
  /** A living leaf's shade at its foot, down among the others, and along the rest of it. */
  // (a little: at three fifths, the middle of the clump was "a faceted dark star")
  shade: [0.8, 1],
  /**
   * What a living leaf's colour is multiplied by. (Its picture is of a leaf with the sun behind
   * it, which has next to no blue, and that is put back in the picture itself,
   * `plantsConfig.blueOfGreen`. Lighter than the picture: in shade the lily was "a heavy
   * mid-green" and "dark olive", 0.38 as light as the sand beside it where its photographs
   * have 0.46 to 0.56, and a fresh judge shown it two fifths lighter chose that in five pairs
   * of five. But two fifths put it at 0.60 in the sun, lighter than any photograph: this
   * measures 0.57 there and 0.43 in shade. `tools/look/leaf-colour.ts`.)
   */
  green: [1.28, 1.28, 1.28] as Triple,
  /** The stalk of flowers: where its head is (m), and its thickness. */
  // (stout, and over the leaves: at their height its head was "a white puff" among them)
  stalk: { head: [0.14, 1.3, 0.07] as Triple, radius: 0.018 },
  /** The head of flowers: how far across (m), and what its picture's colours are multiplied by (white, where the leaves' tone would dim it). */
  // (a white the sun does not push past what a screen shows: brighter, the head was "a glowing
  // fuzzy tuft")
  head: { across: 0.36, white: [1.16, 1.17, 0.9] as Triple },
} as const;

const GOLDEN_ANGLE = 2.39996;
const mix = (from: number, to: number, share: number) => from + (to - from) * share;

/** What a strap leaf is, for a plant that grows a fountain of them from one foot. */
export interface StrapLeaf {
  /** The leaves spring from this high above the ground (m). */
  springsFrom: number;
  /** And from this far out from the plant's middle (m): a finger's breadth if left out. */
  springsOut?: number;
  /** A leaf's length and its greatest width (m), the innermost and the outermost. */
  length: readonly [number, number];
  width: readonly [number, number];
  /** How far it rises from level where it springs (radians), the innermost and the outermost. */
  rises: readonly [number, number];
  /** How far it has bent over by its tip (radians), the innermost and the outermost. */
  bendsOver: readonly [number, number];
  /** How late along it the bend comes: the higher, the straighter its lower half (1.4 if left out). */
  bendsLate?: number;
  /** Its edges stand this share of its half width above its midrib: a channel. */
  channel: number;
  /** It wears its picture there and back so many times (once a length, if not given). */
  pictureStretches?: number;
  /** The share of the way along that each length ends at is raised to this (1, even lengths, if not given). */
  lengthsGather?: number;
  /** Its width at its foot, as a share of its greatest, which it reaches this far along. */
  footWidth: number;
  widestAt: number;
  /** What an old leaf's colour is multiplied by, at its foot and at its tip. */
  oldTint: readonly [Triple, Triple];
  /** A living leaf's shade at its foot, down among the others, and along the rest of it. */
  shade: readonly [number, number];
  /** What a living leaf's colour is multiplied by. */
  green: Triple;
  /** How it narrows from its widest to its tip: the lower the number, the longer the point (2.4 if left out, a blunt strap). */
  tapers?: number;
  /** What its colour is multiplied by where it springs, fading out a third of the way along: a seedling palm's orange stalk. None if left out. */
  footTint?: Triple;
}

/**
 * One strap leaf, wearing the stretch of leaf in the lily's picture: `outwards` is its place
 * among the leaves, 0 the innermost to 1 the outermost.
 */
export function addStrapLeaf(
  triangles: Triangles,
  random: Random,
  strap: StrapLeaf,
  way: number,
  outwards: number,
  isOld: boolean,
  pieces: number,
  widthTimes: number,
): void {
  const length =
    mix(strap.length[0], strap.length[1], Math.sqrt(outwards)) * (0.88 + 0.24 * random());
  const width = mix(strap.width[0], strap.width[1], outwards) * (0.9 + 0.2 * random()) * widthTimes;
  const rises = mix(strap.rises[0], strap.rises[1], outwards ** 0.8) + (random() - 0.5) * 0.24;
  const bendsOver =
    mix(strap.bendsOver[0], strap.bendsOver[1], outwards) * (0.8 + 0.4 * random()) +
    (isOld ? 0.5 : 0);
  const outX = Math.cos(way);
  const outZ = Math.sin(way);
  const acrossX = -outZ;
  const acrossZ = outX;
  const light = 0.9 + 0.2 * random();
  const [alongFrom, alongTo] = IN_THE_PICTURE.leafAlong;
  const [edge, otherEdge] = IN_THE_PICTURE.leafAcross;

  const springsOut = strap.springsOut ?? 0.03;
  let x = outX * springsOut;
  let y = strap.springsFrom;
  let z = outZ * springsOut;
  let previous: Corner[] | null = null;
  const gathers = strap.lengthsGather ?? 1;
  for (let piece = 0; piece <= pieces; piece++) {
    const along = (piece / pieces) ** gathers;
    const slope = rises - bendsOver * along ** (strap.bendsLate ?? 1.4);
    const widens =
      along < strap.widestAt
        ? strap.footWidth +
          (1 - strap.footWidth) * Math.sin(((along / strap.widestAt) * Math.PI) / 2)
        : 1 - ((along - strap.widestAt) / (1 - strap.widestAt)) ** (strap.tapers ?? 2.4);
    const half = (width / 2) * Math.max(0.02, widens);
    // The way its upper side faces: square to the way it runs, and up.
    const faces: Triple = [-Math.sin(slope) * outX, Math.cos(slope), -Math.sin(slope) * outZ];
    const lifts = strap.channel * half;
    const shade = light * mix(strap.shade[0], strap.shade[1], Math.min(1, along * 3));
    const footShows = strap.footTint === undefined ? 0 : Math.max(0, 1 - along * 3);
    const [footRed, footGreen, footBlue] = strap.footTint ?? [1, 1, 1];
    const colour: Triple = isOld
      ? [
          shade * mix(strap.oldTint[0][0], strap.oldTint[1][0], along),
          shade * mix(strap.oldTint[0][1], strap.oldTint[1][1], along),
          shade * mix(strap.oldTint[0][2], strap.oldTint[1][2], along),
        ]
      : [
          shade * strap.green[0] * mix(1, footRed, footShows),
          shade * strap.green[1] * mix(1, footGreen, footShows),
          shade * strap.green[2] * mix(1, footBlue, footShows),
        ];
    // (it reads its stretch of the picture there and back, so that its veins run on unbroken)
    const stretches = (along * (strap.pictureStretches ?? pieces)) % 2;
    const u = mix(alongFrom, alongTo, stretches <= 1 ? stretches : 2 - stretches);
    const row: Corner[] = [-1, 0, 1].map((side) => {
      const up = Math.abs(side) * lifts;
      return [
        x + acrossX * half * side + faces[0] * up,
        Math.max(0.012, y + faces[1] * up),
        z + acrossZ * half * side + faces[2] * up,
        u,
        mix(edge, otherEdge, (side + 1) / 2),
        // (lit as if it leant further back than it does: a leaf lets the light through, and one
        // that stood with its back to the sun was black)
        faces[0] * 0.6 - acrossX * side * 0.35,
        faces[1] * 0.6 + 0.4,
        faces[2] * 0.6 - acrossZ * side * 0.35,
        colour,
      ];
    });
    if (previous !== null) {
      for (let side = 0; side < 2; side++) {
        triangles.add(previous[side], previous[side + 1], row[side + 1]);
        triangles.add(previous[side], row[side + 1], row[side]);
      }
    }
    previous = row;
    // Each length runs at the slope of its own middle: at the slope of its near end, a leaf of
    // few lengths, or of a long first one, bent late and fell less far than the same leaf of
    // many ("shorter, stiffer" to a judge shown both).
    const alongNext = ((piece + 1) / pieces) ** gathers;
    const runs = rises - bendsOver * ((along + alongNext) / 2) ** (strap.bendsLate ?? 1.4);
    const step = length * (alongNext - along);
    x += Math.cos(runs) * outX * step;
    z += Math.cos(runs) * outZ * step;
    // (a leaf that has come down to the ground lies along it)
    y = Math.max(0.012, y + Math.sin(runs) * step);
  }
}

/** A stem of the leaf's own stuff between two points: the neck, and the flowers' stalk. */
export function addStrapStem(
  triangles: Triangles,
  from: Triple,
  to: Triple,
  radii: readonly [number, number],
  sides: number,
  shade: Triple,
): void {
  const [alongFrom, alongTo] = IN_THE_PICTURE.leafAlong;
  const [edge, otherEdge] = IN_THE_PICTURE.leafAcross;
  const ring = (at: Triple, radius: number, u: number): Corner[] =>
    Array.from({ length: sides + 1 }, (_, side) => {
      const round = (side / sides) * FULL_TURN;
      const cos = Math.cos(round);
      const sin = Math.sin(round);
      return [
        at[0] + cos * radius,
        at[1],
        at[2] + sin * radius,
        u,
        mix(edge, otherEdge, side / sides),
        cos,
        0.25,
        sin,
        shade,
      ];
    });
  const foot = ring(from, radii[0], alongFrom);
  const top = ring(to, radii[1], mix(alongFrom, alongTo, 0.4));
  for (let side = 0; side < sides; side++) {
    triangles.add(foot[side], top[side + 1], foot[side + 1]);
    triangles.add(foot[side], top[side], top[side + 1]);
  }
}

/** The head of flowers: its picture on a card that lies nearly level and two that stand, crossed. */
function addFlowerHead(triangles: Triangles, [x, y, z]: Triple): void {
  const { left, right, foot, top } = IN_THE_PICTURE.flowers;
  const half = LILY.head.across / 2;
  const { white } = LILY.head;
  const card = (across: Triple, up: Triple, faces: Triple) => {
    const corner = (a: number, b: number): Corner => [
      x + across[0] * a * half + up[0] * b * half,
      y + across[1] * a * half + up[1] * b * half,
      z + across[2] * a * half + up[2] * b * half,
      a < 0 ? left : right,
      b < 0 ? foot : top,
      ...faces,
      white,
    ];
    triangles.add(corner(-1, -1), corner(1, -1), corner(1, 1));
    triangles.add(corner(-1, -1), corner(1, 1), corner(-1, 1));
  };
  card([1, 0, 0], [0, 0.26, 0.966], [0, 1, 0]);
  card([0.8, 0, 0.6], [0, 1, 0], [0, 1, 0]);
  card([-0.6, 0, 0.8], [0, 1, 0], [0, 1, 0]);
}

function lilyShape(random: Random, isInFlower: boolean, isNear: boolean): Triangles {
  const triangles = createTriangles();
  const { neck } = LILY;
  addStrapStem(
    triangles,
    [0, -0.05, 0],
    [0, neck.height, 0],
    neck.radius,
    neck.sides,
    // (a yellower green than the leaves, as living leaf bases are. The brown of its old leaves
    // was "a muddy olive block" to a judge shown both: the brown on a real one is separate dry
    // sheaths, which are not built.)
    [1.15, 1.0, 0.7],
  );
  // Further off, every other leaf, half as wide again.
  const each = isNear ? 1 : 2;
  const firstWay = random() * FULL_TURN;
  for (let leaf = 0; leaf < LILY.leaves; leaf++) {
    // (the same draws whether or not it is drawn, so that both shapes are the one plant)
    const way = firstWay + leaf * GOLDEN_ANGLE + (random() - 0.5) * 0.5;
    const leafsOwn = createLeafRandom(random);
    if (leaf % each !== 0) continue;
    addStrapLeaf(
      triangles,
      leafsOwn,
      {
        ...LILY,
        // (the young ones from the neck's top, the old from low on it)
        springsFrom: mix(LILY.neck.height - 0.03, LILY.neck.height * 0.3, leaf / (LILY.leaves - 1)),
        springsOut: LILY.neck.radius[1] * 0.8,
        pictureStretches: LILY.pictureStretches[isNear ? 0 : 1],
        lengthsGather: isNear ? LILY.lengthsGather : 1,
      },
      way,
      leaf / (LILY.leaves - 1),
      leaf >= LILY.leaves - LILY.old,
      LILY.pieces[isNear ? 0 : 1],
      isNear ? 1 : 1.5,
    );
  }
  if (isInFlower) {
    const { head, radius } = LILY.stalk;
    addStrapStem(
      triangles,
      [0.02, neck.height - 0.04, 0.01],
      head,
      [radius, radius * 0.8],
      4,
      [0.85, 0.95, 0.7],
    );
    addFlowerHead(triangles, [head[0], head[1] + 0.05, head[2]]);
  }
  return triangles;
}

/** A leaf's own run of numbers, begun from one draw of the plant's: however many a leaf uses, the next leaf's are the same. */
export function createLeafRandom(random: Random): Random {
  let state = Math.floor(random() * 0x7fffffff) || 1;
  return () => {
    state = (state * 48271) % 0x7fffffff;
    return state / 0x7fffffff;
  };
}

/** A spider lily: its shape near the eye and from further off; `isInFlower` for a grown one. */
export function spiderLily(createRandom: () => Random, isInFlower: boolean): PlantModel {
  return {
    full: lilyShape(createRandom(), isInFlower, true).geometry(),
    simpler: lilyShape(createRandom(), isInFlower, false).geometry(),
  };
}
