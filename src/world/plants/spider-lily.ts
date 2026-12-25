import { FULL_TURN, smoothstep, type Triple } from '../../core/maths';
import type { Random } from '../../core/random';
import type { PlantModel } from './plant-shape';
import { createTriangles, type Corner, type Triangles } from './plant-triangles';

// The spider lily (Crinum asiaticum; docs/ISLET.md): a fountain of broad strap leaves as long as
// an arm, from a neck as thick as a wrist. The young leaves in its middle stand nearly upright;
// the rest lean out all round and arch over, each a channel along its midrib; the oldest lie on
// the ground and turn yellow and brown. A grown one carries a head of white flowers on a stalk
// among its leaves. Its leaves are cut from a photograph (pictures/crinum.webp).
// (It was a low star of plain green blades with a sparkle on a stick: "an agave".)

// Where things are in its picture, as three.js reads one (across from the left, up from the
// foot): a stretch of leaf across the whole of its upper half, the veins running across it; and
// in the empty quarter at its lower right, the white of a petal, painted there (`withItsPetals`).
export const IN_THE_PICTURE = {
  /** A leaf reads this stretch from end to end and back, along its length; and these rows from edge to edge. */
  leafAlong: [0.02, 0.98],
  leafAcross: [0.54, 0.96],
  petal: { x: 0.78, y: 0.24, half: 0.16 },
} as const;

const LILY = {
  /** Its neck, the bases of its leaves wrapped together: how tall, and its radius at the ground and at its top (m). */
  // (short, and the pale tan of old leaf bases: tall and green it was "a fan on a post". A
  // forearm tall since its leaves spring from all along it, the outer ones from low down: from
  // one point at the ground they were "a spearhead" each, and the plant knee high.)
  neck: { height: 0.23, radius: [0.105, 0.085], sides: 8 },
  /**
   * What the neck's colour is multiplied by, where so high (m) and so thick beside its own
   * thickness: dry brown sheaths about its foot, paler and greener up to where its leaves part.
   * (One yellow-green from end to end, it was "a carrot".)
   */
  neckIs: [
    { up: -0.05, thick: 1.3, tint: [1.1, 0.78, 1.2] },
    { up: 0.03, thick: 1.15, tint: [1.45, 1.02, 1.5] },
    { up: 0.12, thick: 0.98, tint: [1.6, 1.15, 1.5] },
    { up: 0.23, thick: 0.85, tint: [1.1, 1.05, 0.9] },
  ] as readonly { up: number; thick: number; tint: Triple }[],
  /** Dry sheaths and dead leaves about its foot: so many, as short and as narrow as this beside a living leaf, and their colours at foot and tip. */
  dry: {
    count: 12,
    length: [0.3, 0.62],
    width: [0.075, 0.13],
    rises: [1.5, 0.9],
    bendsOver: [2.2, 3],
    tint: [
      [1.45, 1.06, 1.6],
      [1.1, 0.76, 1.2],
    ] as readonly [Triple, Triple],
  },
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
  /**
   * How far round it a lily asks for room (m): as far as its leaves reached when they all arched
   * alike. Measured from leaves that wander, every lily's spot was another.
   */
  asksForRoom: 1.20623,
  /** So many lengths to a leaf near the eye, and to one further off. */
  // (of five even lengths, and then of eight, an arching leaf was "faceted", "strips with
  // visible polygon elbows"; of sixteen it was "one continuous curved strap" to a fresh judge
  // shown both, and cost a frame 67 thousand triangles in the clearing. Ten that shorten
  // towards the tip turn less at the worst than sixteen even ones. And of three even lengths further
  // off, each leaf stood stiff to an elbow: an agave, that turned into a lily twelve metres from the eye.)
  pieces: [10, 4],
  /**
   * A leaf's lengths shorten towards its tip, where it bends: the share of the way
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
    [1.55, 1.3, 0.8],
    [1.5, 0.95, 1.1],
  ] as readonly [Triple, Triple],
  /** A living leaf's shade at its foot, down among the others, and along the rest of it. */
  // (dark down in the heart, and light again by half way along. At four fifths, light by a
  // third of the way, the heart was "one unshaded green mass", a thing of plastic.)
  shade: [0.5, 1],
  lightBy: 0.5,
  /** The lowest leaves lie in the shade of the rest: the outermost have this share of the innermost's light. */
  outermostLight: 0.72,
  /** Its midrib is lighter than its blade, and its edges darker, by this share. */
  ribShows: 0.13,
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
  /**
   * How its leaves differ (`StrapLeaf.differs`). All of them arching alike in planes through its
   * middle, the plant was turned on a lathe: "one moulded plastic fountain". In photographs a
   * leaf wanders to one side, rolls over as it goes, and one in seven has folded over. (Folded at
   * one crease, its end hung behind it, and it was a leaf cut off square.)
   */
  differs: {
    sways: 0.5,
    rolls: 0.75,
    long: 0.16,
    folded: { share: 0.14, from: 0.46, until: 0.74, by: 1.1 },
  },
  /** The stalk of flowers: where its head is (m), and its thickness. */
  // (stout, and over the leaves: at their height its head was "a white puff" among them)
  stalk: { head: [0.14, 1.3, 0.07] as Triple, radius: 0.018 },
  /**
   * The head: so many flowers, each at the end of a tube so long (m) that leaves the stalk's top
   * its own way, from nearly upright to a little below level; the last few still shut. Each has
   * six long white petals that curl back, and as many purple threads with an orange tip. (It was
   * a photograph of a head on three crossed cards, with the dark between its petals in it: "a wire
   * cage", "grey strands over black".)
   */
  flowers: {
    count: 15,
    shut: 5,
    tube: { length: 0.1, radius: 0.0035, tint: [1.5, 1.35, 2.2] as Triple },
    bud: { length: 0.09, radius: 0.008 },
    petals: 6,
    petal: { length: 0.108, halfWide: 0.0088 },
    /**
     * A petal near the eye, by where it has got to along it: so far along the flower's axis, away
     * from it and down by its own weight, in petals' lengths, and so wide beside its widest. It is a
     * channel along its middle. (Of three flat lengths with a blunt end it was a strip of paper.)
     */
    petalRuns: [
      { onAxis: 0, away: 0, sinks: 0, wide: 0.42 },
      { onAxis: 0.2, away: 0.16, sinks: 0, wide: 0.72 },
      { onAxis: 0.31, away: 0.43, sinks: 0.01, wide: 0.96 },
      { onAxis: 0.29, away: 0.72, sinks: 0.06, wide: 0.92 },
      { onAxis: 0.17, away: 0.93, sinks: 0.14, wide: 0.5 },
      { onAxis: 0.07, away: 1.02, sinks: 0.2, wide: 0.03 },
    ],
    petalChannel: 0.3,
    /** The threads: as long beside a petal, half as thick as this (m), spread so far from the axis, and their tips'. */
    thread: { length: 0.78, halfThick: 0.0011, spreads: 0.62, tint: [0.5, 0.13, 0.3] as Triple },
    threadTip: { length: 0.013, halfThick: 0.0021, tint: [0.72, 0.34, 0.1] as Triple },
    /** From further off a flower has every other petal, each one triangle and so many times as wide. */
    widerFromAfar: 2.4,
    // (a white the sun does not push past what a screen shows: brighter, the head was "a
    // glowing fuzzy tuft")
    white: [0.96, 0.98, 0.93] as Triple,
    throat: [0.8, 0.95, 0.6] as Triple,
  },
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
  /** The share of the way along by which it has all its light (a third if left out). */
  lightBy?: number;
  /** The outermost leaves have this share of the innermost's light (all of it if left out). */
  outermostLight?: number;
  /** Its midrib is lighter than its blade, and its edges darker, by this share (none if left out). */
  ribShows?: number;
  /** What a living leaf's colour is multiplied by. */
  green: Triple;
  /** How it narrows from its widest to its tip: the lower the number, the longer the point (2.4 if left out, a blunt strap). */
  tapers?: number;
  /**
   * How one leaf differs from the next, each by its own way out of the plant: it wanders to one
   * side by its tip and rolls about its midrib by up to so much (radians), is longer or shorter by up
   * to this share, and so many of them are folded over, between so far along and so far, by that
   * much more (radians). All alike if left out.
   */
  differs?: {
    sways: number;
    rolls: number;
    long: number;
    folded: { share: number; from: number; until: number; by: number };
  };
  /** What its colour is multiplied by where it springs, fading out a third of the way along: a seedling palm's orange stalk. None if left out. */
  footTint?: Triple;
}

/** A number from 0 to 1 that is a leaf's own, by the way it leaves its plant, and no stream's. */
function ofItsOwn(way: number, which: number): number {
  const mixed = Math.sin(way * 12.9898 + which * 37.719) * 43758.5453;
  return mixed - Math.floor(mixed);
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
  const { differs } = strap;
  const itsOwn = (which: number) => (differs === undefined ? 0 : ofItsOwn(way, which) * 2 - 1);
  const length =
    mix(strap.length[0], strap.length[1], Math.sqrt(outwards)) *
    (0.88 + 0.24 * random()) *
    (1 + itsOwn(1) * (differs?.long ?? 0));
  const sways = itsOwn(2) * (differs?.sways ?? 0);
  const rolls = itsOwn(3) * (differs?.rolls ?? 0);
  const isFolded = differs !== undefined && !isOld && ofItsOwn(way, 4) < differs.folded.share;
  const foldedBy = (along: number) =>
    isFolded ? differs.folded.by * smoothstep(differs.folded.from, differs.folded.until, along) : 0;
  const width = mix(strap.width[0], strap.width[1], outwards) * (0.9 + 0.2 * random()) * widthTimes;
  const rises = mix(strap.rises[0], strap.rises[1], outwards ** 0.8) + (random() - 0.5) * 0.24;
  const bendsOver =
    mix(strap.bendsOver[0], strap.bendsOver[1], outwards) * (0.8 + 0.4 * random()) +
    (isOld ? 0.5 : 0);
  // (an old leaf dries from its edges and draws in on itself towards its tip; at its full width it
  // hung before the eye as "a carrot")
  const driesIn = (along: number) => (isOld ? 1 - 0.55 * Math.min(1, along * 1.4) : 1);
  const light = (0.9 + 0.2 * random()) * (isOld ? 1 : mix(1, strap.outermostLight ?? 1, outwards));
  const ribShows = strap.ribShows ?? 0;
  const [alongFrom, alongTo] = IN_THE_PICTURE.leafAlong;
  const [edge, otherEdge] = IN_THE_PICTURE.leafAcross;

  const springsOut = strap.springsOut ?? 0.03;
  let x = Math.cos(way) * springsOut;
  let y = strap.springsFrom;
  let z = Math.sin(way) * springsOut;
  let previous: Corner[] | null = null;
  const gathers = strap.lengthsGather ?? 1;
  for (let piece = 0; piece <= pieces; piece++) {
    const along = (piece / pieces) ** gathers;
    const slope = rises - bendsOver * along ** (strap.bendsLate ?? 1.4) - foldedBy(along);
    const goes = way + sways * along * along;
    const [outX, outZ] = [Math.cos(goes), Math.sin(goes)];
    const widens =
      along < strap.widestAt
        ? strap.footWidth +
          (1 - strap.footWidth) * Math.sin(((along / strap.widestAt) * Math.PI) / 2)
        : 1 - ((along - strap.widestAt) / (1 - strap.widestAt)) ** (strap.tapers ?? 2.4);
    const half = (width / 2) * Math.max(0.02, widens) * driesIn(along);
    // The way its upper side faces: square to the way it runs, and up; and the way it is wide.
    // Both are rolled about the way it runs, more towards its tip.
    const [cos, sin] = [Math.cos(rolls * along), Math.sin(rolls * along)];
    const [upX, upY, upZ] = [-Math.sin(slope) * outX, Math.cos(slope), -Math.sin(slope) * outZ];
    const faces: Triple = [upX * cos + outZ * sin, upY * cos, upZ * cos - outX * sin];
    const across: Triple = [-outZ * cos + upX * sin, upY * sin, outX * cos + upZ * sin];
    const lifts = (isOld ? 3 : 1) * strap.channel * half;
    const shade =
      light * mix(strap.shade[0], strap.shade[1], Math.min(1, along / (strap.lightBy ?? 1 / 3)));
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
    const lit = (times: number): Triple => [
      colour[0] * times,
      colour[1] * times,
      colour[2] * times,
    ];
    const [ribs, blade] = [lit(1 + ribShows), lit(1 - ribShows)];
    const row: Corner[] = [-1, 0, 1].map((side) => {
      const up = Math.abs(side) * lifts;
      return [
        x + across[0] * half * side + faces[0] * up,
        Math.max(0.012, y + across[1] * half * side + faces[1] * up),
        z + across[2] * half * side + faces[2] * up,
        u,
        mix(edge, otherEdge, (side + 1) / 2),
        // (lit as if it leant further back than it does: a leaf lets the light through, and one
        // that stood with its back to the sun was black)
        faces[0] * 0.6 - across[0] * side * 0.35,
        faces[1] * 0.6 - across[1] * side * 0.35 + 0.4,
        faces[2] * 0.6 - across[2] * side * 0.35,
        side === 0 ? ribs : blade,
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
    const halfWay = (along + alongNext) / 2;
    const runs = rises - bendsOver * halfWay ** (strap.bendsLate ?? 1.4) - foldedBy(halfWay);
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

/** The lily's neck: leaf bases wrapped together, in dry sheaths at the foot. */
function addNeck(triangles: Triangles, sides: number): void {
  const { neckIs, neck } = LILY;
  const [alongFrom, alongTo] = IN_THE_PICTURE.leafAlong;
  const [edge, otherEdge] = IN_THE_PICTURE.leafAcross;
  const rings = neckIs.map(({ up, thick, tint }) =>
    Array.from({ length: sides + 1 }, (_, side): Corner => {
      const round = (side / sides) * FULL_TURN;
      const [cos, sin] = [Math.cos(round), Math.sin(round)];
      const radius = neck.radius[0] * thick;
      const u = mix(alongFrom, alongTo, (up / neck.height) * 0.4 + 0.1);
      const v = mix(edge, otherEdge, side / sides);
      return [cos * radius, up, sin * radius, u, v, cos, 0.25, sin, tint];
    }),
  );
  for (let ring = 0; ring + 1 < rings.length; ring++) {
    const [foot, top] = [rings[ring], rings[ring + 1]];
    for (let side = 0; side < sides; side++) {
      triangles.add(foot[side], top[side + 1], foot[side + 1]);
      triangles.add(foot[side], top[side], top[side + 1]);
    }
  }
}

/** The lily's picture with the white of its petals painted into the quarter that holds none of it. */
export function withItsPetals(picture: HTMLCanvasElement): HTMLCanvasElement {
  const context = picture.getContext('2d');
  if (context === null) throw new Error("the lily's picture cannot be painted on");
  const { x, y, half } = IN_THE_PICTURE.petal;
  context.fillStyle = 'rgb(243,245,240)';
  context.fillRect(
    (x - half) * picture.width,
    (1 - y - half) * picture.height,
    2 * half * picture.width,
    2 * half * picture.height,
  );
  return picture;
}

/** A point so far from another along ways that need not be of unit length. */
const goneFrom = (from: Triple, ...steps: readonly (readonly [way: Triple, far: number])[]) =>
  steps.reduce<Triple>(
    ([x, y, z], [way, far]) => [x + way[0] * far, y + way[1] * far, z + way[2] * far],
    from,
  );

const cross = (a: Triple, b: Triple): Triple => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];

const STRAIGHT_UP: Triple = [0, 1, 0];
const NOWHERE: Triple = [0, 0, 0];

/** A corner of a flower, all of which is one spot of the picture, tinted. */
function flowerCorner(at: Triple, faces: Triple, tint: Triple): Corner {
  const { x, y } = IN_THE_PICTURE.petal;
  return [...at, x, y, ...faces, tint];
}

/** One petal: out of the flower's throat at `from`, away from its axis to `aside`, and curling back. */
function addPetal(triangles: Triangles, from: Triple, axis: Triple, aside: Triple): void {
  const { petal, petalRuns, petalChannel, white, throat } = LILY.flowers;
  // (square to both: the way the petal is wide)
  const wide = cross(axis, aside);
  let previous: Corner[] | null = null;
  petalRuns.forEach(({ onAxis, away, sinks, wide: share }, at) => {
    const middle = goneFrom(
      from,
      [axis, onAxis * petal.length],
      [aside, away * petal.length],
      [STRAIGHT_UP, -sinks * petal.length],
    );
    // Its upper side looks up the flower's axis, and outwards as it curls back.
    const curled = at / (petalRuns.length - 1);
    const faces = goneFrom(NOWHERE, [axis, 0.75], [aside, 0.9 * curled - 0.45], [STRAIGHT_UP, 0.3]);
    const half = petal.halfWide * share;
    const row = [-1, 0, 1].map((side) =>
      flowerCorner(
        goneFrom(middle, [wide, side * half], [faces, Math.abs(side) * petalChannel * half]),
        goneFrom(faces, [wide, -0.55 * side]),
        at === 0 ? throat : white,
      ),
    );
    if (previous !== null) {
      for (const side of [0, 1]) {
        triangles.add(previous[side], previous[side + 1], row[side + 1]);
        triangles.add(previous[side], row[side + 1], row[side]);
      }
    }
    previous = row;
  });
}

/** One petal from further off: a triangle, and wider, for every other petal is left out. */
function addPetalFromAfar(triangles: Triangles, from: Triple, axis: Triple, aside: Triple): void {
  const { petal, white, widerFromAfar } = LILY.flowers;
  const wide = cross(axis, aside);
  const half = petal.halfWide * widerFromAfar;
  const faces = goneFrom(NOWHERE, [axis, 0.6], [aside, 0.2], [STRAIGHT_UP, 0.5]);
  const tip = goneFrom(
    from,
    [axis, 0.2 * petal.length],
    [aside, 0.85 * petal.length],
    [STRAIGHT_UP, -0.15 * petal.length],
  );
  triangles.add(
    flowerCorner(goneFrom(from, [wide, half]), faces, white),
    flowerCorner(goneFrom(from, [wide, -half]), faces, white),
    flowerCorner(tip, faces, white),
  );
}

/** One of the threads that stand out of a flower between its petals, with its tip laid across its end. */
function addThread(triangles: Triangles, from: Triple, axis: Triple, aside: Triple): void {
  const { petal, thread, threadTip } = LILY.flowers;
  const long = thread.length * petal.length;
  const wide = cross(axis, aside);
  const faces = goneFrom(NOWHERE, [axis, 0.5], [STRAIGHT_UP, 0.6]);
  const middle = goneFrom(from, [axis, 0.62 * long], [aside, 0.4 * thread.spreads * long]);
  const end = goneFrom(from, [axis, 0.95 * long], [aside, thread.spreads * long]);
  const at = (place: Triple, side: number, tint: Triple) =>
    flowerCorner(goneFrom(place, [wide, side]), faces, tint);
  const { halfThick, tint } = thread;
  triangles.add(
    at(from, halfThick, tint),
    at(from, -halfThick, tint),
    at(middle, -halfThick, tint),
  );
  triangles.add(
    at(from, halfThick, tint),
    at(middle, -halfThick, tint),
    at(middle, halfThick, tint),
  );
  triangles.add(at(middle, halfThick, tint), at(middle, -halfThick, tint), at(end, 0, tint));
  const [oneEnd, otherEnd] = [-0.5, 0.5].map((share) =>
    goneFrom(end, [wide, share * threadTip.length]),
  );
  const [below, above] = [-1, 1].map((side) => goneFrom(end, [axis, side * threadTip.halfThick]));
  const corner = (place: Triple) => flowerCorner(place, faces, threadTip.tint);
  triangles.add(corner(oneEnd), corner(below), corner(otherEnd));
  triangles.add(corner(oneEnd), corner(otherEnd), corner(above));
}

/** The head of flowers at the stalk's top. */
function addFlowerHead(triangles: Triangles, random: Random, head: Triple, isNear: boolean): void {
  const { count, shut, tube, bud, petals } = LILY.flowers;
  const on = (from: Triple, axis: Triple, length: number): Triple => [
    from[0] + axis[0] * length,
    from[1] + axis[1] * length,
    from[2] + axis[2] * length,
  ];
  for (let flower = 0; flower < count; flower++) {
    const way = flower * GOLDEN_ANGLE + (random() - 0.5) * 0.5;
    const rises = mix(1.35, -0.25, (flower + 0.5) / count) + (random() - 0.5) * 0.3;
    const level = Math.cos(rises);
    const axis: Triple = [Math.cos(way) * level, Math.sin(rises), Math.sin(way) * level];
    const isShut = flower < shut;
    const throat = on(head, axis, tube.length * (0.85 + 0.3 * random()));
    if (!isNear) {
      // (its tube, and a shut flower's bud on it, one flat-sided length)
      const [end, thick] = isShut
        ? [on(throat, axis, bud.length), bud.radius]
        : [throat, tube.radius];
      addStrapStem(triangles, head, end, [tube.radius, thick], 2, tube.tint);
    } else {
      addStrapStem(triangles, head, throat, [tube.radius, tube.radius], 3, tube.tint);
    }
    const turned = random() * FULL_TURN;
    if (isShut) {
      if (!isNear) continue;
      const middle = on(throat, axis, bud.length * 0.4);
      addStrapStem(triangles, throat, middle, [tube.radius, bud.radius], 3, tube.tint);
      addStrapStem(triangles, middle, on(throat, axis, bud.length), [bud.radius, 0], 3, tube.tint);
      continue;
    }
    // (two ways square to the flower's axis and to each other, to lay its petals round)
    const across: Triple = [-Math.sin(way), 0, Math.cos(way)];
    const up: Triple = [-Math.cos(way) * Math.sin(rises), level, -Math.sin(way) * Math.sin(rises)];
    for (let petal = 0; petal < petals; petal += isNear ? 1 : 2) {
      const round = turned + (petal / petals) * FULL_TURN + (random() - 0.5) * 0.25;
      const aside = goneFrom(NOWHERE, [across, Math.cos(round)], [up, Math.sin(round)]);
      if (isNear) addPetal(triangles, throat, axis, aside);
      else addPetalFromAfar(triangles, throat, axis, aside);
    }
    if (!isNear) continue;
    for (let thread = 0; thread < petals; thread++) {
      const round = turned + ((thread + 0.5) / petals) * FULL_TURN + (random() - 0.5) * 0.4;
      const aside = goneFrom(NOWHERE, [across, Math.cos(round)], [up, Math.sin(round)]);
      addThread(triangles, throat, axis, aside);
    }
  }
}

function lilyShape(random: Random, isInFlower: boolean, isNear: boolean): Triangles {
  const triangles = createTriangles();
  const { neck } = LILY;
  // (its dry sheaths draw from a stream of their own: the leaves stand as they did)
  const dryOnes = createLeafRandom(() => 0.37);
  addNeck(triangles, isNear ? neck.sides : 5);
  // Further off, every other leaf, half as wide again.
  const each = isNear ? 1 : 2;
  const wider = isNear ? 1 : 1.5;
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
        springsFrom: mix(LILY.neck.height - 0.03, 0.05, leaf / (LILY.leaves - 1)),
        springsOut: LILY.neck.radius[1] * 0.8,
        pictureStretches: LILY.pictureStretches[isNear ? 0 : 1],
      },
      way,
      leaf / (LILY.leaves - 1),
      leaf >= LILY.leaves - LILY.old,
      LILY.pieces[isNear ? 0 : 1],
      wider,
    );
  }
  const { dry } = LILY;
  for (let sheath = 0; sheath < dry.count; sheath++) {
    const way = firstWay + 1.1 + sheath * GOLDEN_ANGLE;
    const its = createLeafRandom(dryOnes);
    if (sheath % each !== 0) continue;
    addStrapLeaf(
      triangles,
      its,
      {
        ...LILY,
        ...dry,
        oldTint: dry.tint,
        springsFrom: 0.03 + 0.1 * its(),
        springsOut: LILY.neck.radius[0] * 0.9,
        pictureStretches: 2,
        lengthsGather: 1,
      },
      way,
      sheath / (dry.count - 1),
      true,
      isNear ? 5 : 2,
      wider,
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
    addFlowerHead(
      triangles,
      createLeafRandom(() => 0.61),
      head,
      isNear,
    );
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
    extent: { level: LILY.asksForRoom, highestFromAfar: LILY.stalk.head[1] },
  };
}
