import type { BufferGeometry } from 'three';
import { FULL_TURN, type Triple } from '../../core/maths';
import type { Random } from '../../core/random';
import { palmsConfig } from './palms-config';
import {
  addBallTriangles,
  addLeafStrip,
  createTriangles,
  type Corner,
  type LeafRow,
  type Shut,
  type Triangles,
} from './plant-triangles';
import { FROND_STATES_IN_THE_PICTURE, TORN_FROND } from './palm-pictures';

// Things lying on the ground under the trees, and things washed up on the beach.

// A fallen palm frond, dried out: the same feather picture as the fronds on the trees. Its midrib
// is a stiff bow, so it lies on its foot and its tip with its middle held off the ground, and its
// leaflets hang from the rib to the sand either side; at its foot is the stalk, bare of leaflets.
// (Flat on the ground with its rib a hand high, it was a comb pressed into the sand.)
const FROND = {
  lengths: 7,
  long: 3.6,
  /** How far its tip lies to one side of the line of its foot (m). */
  swings: 0.5,
  halfWidth: 0.75,
  /** How high its rib stands at its highest, two fifths of the way along (m). */
  arch: 0.36,
  /** A leaflet's middle, as a share of the way out to its tip and of the rib's height there. */
  leafletBends: { out: 0.55, down: 0.5 },
  /** The stalk: how long, and half its width at its foot and where the leaflets begin (m). */
  stalk: { long: 0.6, halfWide: [0.038, 0.018] },
  /** Half the width of the rib in the picture, as a share of one frond's band of it. */
  ribInPicture: 0.006,
};

/** Where a frond's rib is at a share of the way along it, and how far its leaflets reach there. */
function alongAFallenFrond(t: number, arch: number): { rib: Triple; reach: number } {
  return {
    rib: [FROND.long * t, 0.03 + arch * Math.sin(Math.PI * t ** 0.75), FROND.swings * t * t],
    reach: FROND.halfWidth * (0.45 + 0.55 * Math.sin(Math.PI * Math.min(1, 0.15 + 0.8 * t))),
  };
}

// (of the picture's fronds, one above another, it wears the torn one)
const acrossTheTornFrond = (share: number) => (TORN_FROND + share) / FROND_STATES_IN_THE_PICTURE;

/** The triangles of a fallen frond's sheet, its stalk among them. */
function sheetOfAFallenFrond(): [Corner, Corner, Corner][] {
  const sheet: [Corner, Corner, Corner][] = [];
  const { out, down } = FROND.leafletBends;
  let previous: Corner[] | null = null;
  for (let j = 0; j <= FROND.lengths; j++) {
    const t = j / FROND.lengths;
    const { rib, reach } = alongAFallenFrond(t, FROND.arch);
    const [x, y, z] = rib;
    // From one side's tips over the rib to the other's: five corners across.
    const row: Corner[] = [-1, -out, 0, out, 1].map((side) => {
      const fromRib = Math.abs(side);
      const height = fromRib === 0 ? y : fromRib === 1 ? 0.02 : Math.max(0.03, y * down);
      return [
        x,
        height,
        z + side * reach,
        t,
        acrossTheTornFrond(0.5 + side / 2),
        0,
        1,
        0.45 * side * (fromRib === 1 ? 0.5 : 1),
      ];
    });
    if (previous !== null) {
      for (let across = 0; across < row.length - 1; across++) {
        sheet.push([previous[across], previous[across + 1], row[across + 1]]);
        sheet.push([previous[across], row[across + 1], row[across]]);
      }
    }
    previous = row;
  }
  // The stalk, read from the rib's own line in the picture.
  const { long, halfWide } = FROND.stalk;
  const ribAt = (side: number) => acrossTheTornFrond(0.5 + side * FROND.ribInPicture);
  const stalkAt = (x: number, half: number, side: number, height: number): Corner => [
    x,
    height,
    side * half,
    0.01,
    ribAt(side),
    0,
    1,
    0,
  ];
  for (const [from, to, halfFrom, halfTo, highFrom, highTo] of [
    [-long, -long / 2, halfWide[0], (halfWide[0] + halfWide[1]) / 2, 0.03, 0.035],
    [-long / 2, 0, (halfWide[0] + halfWide[1]) / 2, halfWide[1], 0.035, 0.03],
  ]) {
    const a = stalkAt(from, halfFrom, -1, highFrom);
    const b = stalkAt(from, halfFrom, 1, highFrom);
    const c = stalkAt(to, halfTo, -1, highTo);
    const d = stalkAt(to, halfTo, 1, highTo);
    sheet.push([a, b, d]);
    sheet.push([a, d, c]);
  }
  return sheet;
}

/** A fallen palm frond near the eye. */
export function fallenFrond(): BufferGeometry {
  const frond = createTriangles();
  for (const [a, b, c] of sheetOfAFallenFrond()) frond.add(a, b, c);
  return frond.geometry();
}

/** The same frond from further off: its leaflets as one sheet either side of the rib. */
export function fallenFrondFromAfar(): BufferGeometry {
  const SEGMENTS = 4;
  const frond = createTriangles();
  let previous: LeafRow | null = null;
  for (let j = 0; j <= SEGMENTS; j++) {
    const t = j / SEGMENTS;
    const { rib, reach } = alongAFallenFrond(t, FROND.arch);
    const [x, y, z] = rib;
    const row: LeafRow = [
      [x, 0.02, z - reach, t, acrossTheTornFrond(0), 0, 1, 0.3],
      [x, y, z, t, acrossTheTornFrond(0.5), 0, 1, 0],
      [x, 0.02, z + reach, t, acrossTheTornFrond(1), 0, 1, -0.3],
    ];
    if (previous !== null) addLeafStrip(frond, previous, row);
    previous = row;
  }
  return frond.geometry();
}

// A fallen frond for close up. Its sheet wears a picture of a frond, whose leaflets are evenly
// spaced and of one mind ("a perfect comb", "a picket fence"): within a few steps it sinks into
// the sand, and the frond's own rib and leaflets grow out along it instead, each leaflet a dry
// folded ribbon from the rib towards the sand. No two lie alike: some hang, some curl up at the
// tip, some have snapped off short, some are gone, and neighbours lean together in bunches. Shut,
// the shape is the frond near the eye (`fallenFrond`), and takes its place unseen (plants.ts).
// The leaflets wear the rib's own colour in the picture, each a shade of its own.
const LEAFLETS = {
  eachSide: 44,
  /** The share of them that have broken off at the rib, and that have snapped part way. */
  gone: 0.1,
  snapped: 0.16,
  /** Half a leaflet's width at the rib and half way out (m): a dead one is folded, and narrow. */
  halfWide: [0.018, 0.015],
  /** How far a leaflet is swept from square to the rib towards the tip, at the frond's foot and at its tip (radians). */
  swept: [0.3, 1.0],
  /** The share that curl up at the tip, and how high (m). */
  curled: 0.12,
  curlsTo: [0.05, 0.13],
  /**
   * Each one's brightness beside the rib's, which is the palest of a frond; how much darker it
   * is by its tip; and how much darker one of its two faces is than the other.
   */
  shade: [0.64, 0.94],
  darkerAtTheTip: 0.86,
  darkerEdge: 0.84,
  /** How far its fold stands proud of its edges, as a share of half its width. */
  folded: 0.7,
  /** How far the rib stands proud of where the sheet's was (m), and how many times as wide as the stalk's end it is at the frond's foot. */
  proud: 0.02,
  ribWide: 1.5,
  /** Neighbours lean together: how far one bunch's lean strays from the last's (radians), and how much of the last's it keeps. */
  bunches: { strays: 0.55, keeps: 0.55 },
  /** How far a leaflet's middle lies aside of the line from its foot to its tip, as a share of its length, either way. */
  curlsAside: 0.16,
  /** When the eye is near, the sheet lies this far under the ground (m). */
  sheetSinksTo: -0.1,
};

// How far a leaflet's two faces lean the light apart. (By much, one face of each was black.)
const FOLD_TURNS_THE_LIGHT = 0.22;

/**
 * A fallen frond for close up: open, its own rib and leaflets; shut, its sheet (`fallenFrond`).
 */
export function fallenFrondCloseUp(random: Random): BufferGeometry {
  const frond = createTriangles();
  const { stalk } = FROND;
  const facing = (corner: Corner): Triple => [corner[5], corner[6], corner[7]];
  /** A triangle that is nothing when shut: its corners all at one place each. */
  const addGrowing = (
    corners: readonly [Corner, Corner, Corner],
    from: readonly Triple[],
  ): void => {
    const [a, b, c] = corners;
    frond.addOpening(
      a,
      b,
      c,
      undefined,
      [...from[0], ...facing(a)],
      [...from[1], ...facing(b)],
      [...from[2], ...facing(c)],
    );
  };

  // The sheet: where it is in the full shape when shut, and under the sand when open.
  for (const corners of sheetOfAFallenFrond()) {
    const sunk = ([x, , z, u, v, normalX, normalY, normalZ]: Corner): Corner => [
      x,
      LEAFLETS.sheetSinksTo,
      z,
      u,
      v,
      normalX,
      normalY,
      normalZ,
    ];
    const asItLies = (corner: Corner): Shut => [corner[0], corner[1], corner[2], ...facing(corner)];
    frond.addOpening(
      sunk(corners[0]),
      sunk(corners[1]),
      sunk(corners[2]),
      undefined,
      asItLies(corners[0]),
      asItLies(corners[1]),
      asItLies(corners[2]),
    );
  }

  // (anywhere on the rib's line in the picture will do: it is pale at its foot, darker along it)
  const ofTheRib = (along: number): [u: number, v: number] => [
    0.03 + 0.4 * along,
    acrossTheTornFrond(0.5),
  ];

  // The stalk and the rib, as a ridge: shut, a line along where the sheet's rib is.
  let ridgeBefore: { ring: [Corner, Corner, Corner]; middle: Triple } | null = null;
  const ridgeAt = (x: number, y: number, z: number, half: number, along: number): void => {
    const [u, v] = ofTheRib(along);
    const ring: [Corner, Corner, Corner] = [
      [x, y + LEAFLETS.proud * 0.2, z - half, u, v, 0, 1, -0.7, 0.82],
      [x, y + LEAFLETS.proud, z, u, v, 0, 1, 0, 1.05],
      [x, y + LEAFLETS.proud * 0.2, z + half, u, v, 0, 1, 0.7, 0.82],
    ];
    const middle: Triple = [x, y, z];
    if (ridgeBefore !== null) {
      const { ring: before, middle: middleBefore } = ridgeBefore;
      for (const side of [0, 1]) {
        addGrowing(
          [before[side], before[side + 1], ring[side + 1]],
          [middleBefore, middleBefore, middle],
        );
        addGrowing([before[side], ring[side + 1], ring[side]], [middleBefore, middle, middle]);
      }
    }
    ridgeBefore = { ring, middle };
  };
  ridgeAt(-stalk.long, 0.03, 0, stalk.halfWide[0], 0);
  for (let j = 0; j <= FROND.lengths; j++) {
    const t = j / FROND.lengths;
    const [x, y, z] = alongAFallenFrond(t, FROND.arch).rib;
    ridgeAt(x, y, z, stalk.halfWide[1] * LEAFLETS.ribWide * (1 - 0.8 * t), t);
  }

  for (const side of [-1, 1]) {
    let bunchLeans = 0;
    for (let leaflet = 0; leaflet < LEAFLETS.eachSide; leaflet++) {
      const t = 0.04 + (0.93 * (leaflet + random())) / LEAFLETS.eachSide;
      const fate = random();
      bunchLeans = bunchLeans * LEAFLETS.bunches.keeps + (random() - 0.5) * LEAFLETS.bunches.strays;
      const sweep =
        LEAFLETS.swept[0] +
        (LEAFLETS.swept[1] - LEAFLETS.swept[0]) * t +
        bunchLeans +
        (random() - 0.5) * 0.2;
      const twist = (random() - 0.5) * 1.0;
      const longAs = 0.82 + 0.33 * random();
      const hangs = 0.25 + 0.5 * random();
      const curl = random();
      const aside = (random() - 0.5) * 2 * LEAFLETS.curlsAside;
      const shade = LEAFLETS.shade[0] + (LEAFLETS.shade[1] - LEAFLETS.shade[0]) * random();
      const [u, v] = ofTheRib(random());
      if (fate < LEAFLETS.gone) continue;
      const hasSnapped = fate < LEAFLETS.gone + LEAFLETS.snapped;
      const { rib, reach } = alongAFallenFrond(t, FROND.arch);
      const length = reach * longAs * (hasSnapped ? 0.3 + 0.3 * curl : 1);
      const way: Triple = [Math.sin(sweep), 0, side * Math.cos(sweep)];
      const across: Triple = [
        Math.cos(sweep) * Math.cos(twist),
        Math.sin(twist),
        -side * Math.sin(sweep) * Math.cos(twist),
      ];
      const isCurled = !hasSnapped && curl < LEAFLETS.curled;
      const tipHeight = hasSnapped
        ? Math.max(0.04, rib[1] * 0.6)
        : isCurled
          ? LEAFLETS.curlsTo[0] + (LEAFLETS.curlsTo[1] - LEAFLETS.curlsTo[0]) * random()
          : 0.03 + 0.03 * curl;
      const heights = [rib[1] + LEAFLETS.proud * 0.5, Math.max(0.04, rib[1] * hangs), tipHeight];
      // Each is folded along its middle, as a dry leaflet is: two faces that take the light
      // differently, the fold standing a little proud. (Flat, one at arm's length was a plank.)
      // And it bows aside between foot and tip: straight, a row of them was a row of matchsticks.
      const at = (share: number, height: number, half: number, face: number): Corner => {
        const light =
          shade *
          (1 - (1 - LEAFLETS.darkerAtTheTip) * share) *
          (face < 0 ? LEAFLETS.darkerEdge : 1);
        const proud = half === 0 && share < 1 ? LEAFLETS.folded * LEAFLETS.halfWide[0] : 0;
        const bowed = aside * length * Math.sin(Math.PI * share);
        return [
          rib[0] + way[0] * length * share + across[0] * (half + bowed),
          Math.max(0.025, height + across[1] * half + proud),
          rib[2] + way[2] * length * share + across[2] * (half + bowed),
          u,
          v,
          face * FOLD_TURNS_THE_LIGHT * across[0] - across[1] * across[0],
          1,
          0.45 * side + face * FOLD_TURNS_THE_LIGHT * across[2] - across[1] * across[2],
          // (and greyer and browner than the rib, as a frond long on the ground is)
          [light * 0.97, light * 0.95, light * 0.92],
        ];
      };
      const [atRib, halfWay] = LEAFLETS.halfWide;
      const itsFoot: Triple[] = [rib, rib, rib];
      for (const face of [-1, 1]) {
        const foot = [at(0, heights[0], face * atRib, face), at(0, heights[0], 0, face)];
        const middle = [at(0.5, heights[1], face * halfWay, face), at(0.5, heights[1], 0, face)];
        const tip = at(1, heights[2], 0, face);
        addGrowing([foot[0], foot[1], middle[1]], itsFoot);
        addGrowing([foot[0], middle[1], middle[0]], itsFoot);
        addGrowing([middle[0], middle[1], tip], itsFoot);
      }
    }
  }
  return frond.geometry();
}

/** From the foot up. The lowest two spread into roots, lobed five times round. */
const STUMP_RINGS = [
  { height: -0.3, radius: 0.62, roots: 0.25 },
  { height: 0.06, radius: 0.43, roots: 0.1 },
  { height: 0.24, radius: 0.34, roots: 0 },
  { height: 0.52, radius: 0.3, roots: 0 },
  { height: 0.82, radius: 0.285, roots: 0 },
] as const;
// Where a trunk broke: splinters of pale wood round the rim, and its soft heart rotted out and
// dark, a hand below them. (A flat lid of pale wood, it was a tin's.)
// (wood long in the weather is grey-tan: orange, a fallen trunk's end was "sawn, from a lumber
// yard")
const BROKEN_WOOD: Triple = [0.94, 0.86, 0.74];
const ROTTED_HEART: Triple = [0.4, 0.35, 0.3];
// (a little below: a hand below, a stump was "a sack with a cup for a top")
const HEART_BELOW_RIM = 0.07;
// The foot a fallen palm was torn out by: a blunt mass of dead roots, dark with the soil in it.
const TORN_ROOTS: readonly [rim: Triple, middle: Triple] = [
  [0.4, 0.36, 0.32],
  [0.25, 0.23, 0.21],
];
const ROOTS_STAND_OUT = 0.36;
// The bark's picture is laid along a palm's trunk so many times a metre, and round a stump so
// many times, as shares of how often the palms' material repeats it (palms-config.ts).
const STUMP_BARK = {
  alongAMetre: 1 / palmsConfig.bark.metresAlong / palmsConfig.bark.timesAlong,
  round: 12 / palmsConfig.bark.timesRound,
};

/** How far a trunk's broken rim stands above or below its ring, at an angle round it. */
function splintered(th: number): number {
  // (a slanting break with a ragged edge: two great teeth were "a V-shaped notch", and many
  // even ones a crown)
  return 0.17 * Math.sin(th + 1) + 0.03 * Math.sin(th * 5) + 0.025 * Math.sin(th * 7 + 2);
}

/**
 * A trunk's end: from its rim in to its middle, each in its own colour (a break's splintered rim
 * and rotted heart; a torn foot's roots).
 */
function addEnd(
  triangles: Triangles,
  rim: readonly Corner[],
  middle: Triple,
  facing: Triple,
  [atRim, atMiddle]: readonly [Triple, Triple] = [BROKEN_WOOD, ROTTED_HEART],
): void {
  // (It reads the bark's picture across itself, for the grain of torn wood: one plain spot of
  // it, an end was a sheet of paper.)
  const grain = (x: number, y: number, z: number): [number, number] => [
    (x + y) * STUMP_BARK.alongAMetre * 2,
    (z * 3) / palmsConfig.bark.timesRound,
  ];
  for (let a = 0; a < rim.length - 1; a++) {
    const [x0, y0, z0] = rim[a];
    const [x1, y1, z1] = rim[a + 1];
    triangles.add(
      [...middle, ...grain(...middle), ...facing, atMiddle],
      [x1, y1, z1, ...grain(x1, y1, z1), ...facing, atRim],
      [x0, y0, z0, ...grain(x0, y0, z0), ...facing, atRim],
    );
  }
}

/**
 * A palm stump: the swollen foot of a trunk, roots spreading into the ground, snapped off
 * unevenly at hip height, broken wood showing in the break.
 */
export function stump(): BufferGeometry {
  const SIDES = 14;
  const TOP = STUMP_RINGS.length - 1;
  const triangles = createTriangles();
  const rings = STUMP_RINGS.map(({ height, radius, roots }, j) => {
    const ring: Corner[] = [];
    for (let a = 0; a <= SIDES; a++) {
      const th = (a / SIDES) * FULL_TURN;
      const lump = 1 + 0.1 * Math.sin(th * 3 + j) + roots * Math.sin(th * 5);
      // Dark at the foot; above, the bark's own picture, a little lighter one side than the other.
      const shade = j < 2 ? 0.62 : 0.92 + 0.08 * Math.sin(th * 3 + j * 2);
      ring.push([
        Math.cos(th) * radius * lump,
        height + (j === TOP ? splintered(th) : 0),
        Math.sin(th) * radius * lump,
        // (the palm's bark, whose length runs across its picture: palms-config.ts, `bark`)
        height * STUMP_BARK.alongAMetre,
        (a / SIDES) * STUMP_BARK.round,
        Math.cos(th),
        0.25,
        Math.sin(th),
        shade,
      ]);
    }
    return ring;
  });

  for (let j = 0; j < TOP; j++) {
    for (let a = 0; a < SIDES; a++) {
      triangles.add(rings[j][a], rings[j + 1][a + 1], rings[j][a + 1]);
      triangles.add(rings[j][a], rings[j + 1][a], rings[j + 1][a + 1]);
    }
  }
  addEnd(triangles, rings[TOP], [0, STUMP_RINGS[TOP].height - HEART_BELOW_RIM, 0], [0, 1, 0]);
  return triangles.geometry();
}

// A palm's trunk where it fell: a length of it lying along the ground, sunk a little into the
// sand, the foot it stood on swollen and torn out at one end and a break at the other.
const FALLEN_TRUNK = {
  sides: 12,
  /** Along it from its foot: how far (m), its radius there (m), and how far its middle lies off a straight line. */
  rings: [
    { along: -2.3, radius: 0.3, aside: 0 },
    { along: -2.0, radius: 0.22, aside: 0.02 },
    { along: -1.0, radius: 0.175, aside: 0.07 },
    { along: 0.2, radius: 0.16, aside: 0.09 },
    { along: 1.4, radius: 0.15, aside: 0.05 },
    { along: 2.3, radius: 0.145, aside: 0 },
  ],
  /** How much of its thickness is under the sand, as a share of its radius at each place. */
  sunk: 0.62,
};

export function fallenTrunk(): BufferGeometry {
  const { sides, rings: places, sunk } = FALLEN_TRUNK;
  const LAST = places.length - 1;
  const triangles = createTriangles();
  const round = Math.round((FULL_TURN * 0.16) / 0.17) / palmsConfig.bark.timesRound;
  const rings = places.map(({ along, radius, aside }, j) => {
    const ring: Corner[] = [];
    for (let a = 0; a <= sides; a++) {
      const th = (a / sides) * FULL_TURN;
      const up = Math.sin(th);
      const across = Math.cos(th);
      const broken = j === LAST ? splintered(th) : 0;
      // (a trunk is not turned on a lathe: it swells and narrows a little along and round it)
      const lumpy =
        radius *
        (1 + 0.05 * Math.sin(th * 3 + j * 1.7) + 0.03 * Math.sin(th * 2 - j)) *
        // (its foot is a knot of roots)
        (j === 0 ? 1 + 0.14 * Math.sin(th * 5) : 1);
      // Darker where it lies on the ground, and at the foot it was torn out by.
      const shade = (0.62 + 0.38 * (up * 0.5 + 0.5)) * (j === 0 ? 0.7 : 1);
      ring.push([
        along + broken,
        radius * (1 - sunk) + up * lumpy,
        aside + across * lumpy,
        along * STUMP_BARK.alongAMetre,
        (a / sides) * round,
        0,
        up,
        across,
        shade,
      ]);
    }
    return ring;
  });
  for (let j = 0; j < LAST; j++) {
    for (let a = 0; a < sides; a++) {
      triangles.add(rings[j][a], rings[j + 1][a + 1], rings[j][a + 1]);
      triangles.add(rings[j][a], rings[j + 1][a], rings[j + 1][a + 1]);
    }
  }
  const endOf = (j: number): Triple => [
    places[j].along,
    places[j].radius * (1 - sunk),
    places[j].aside,
  ];
  const [footX, footY, footZ] = endOf(0);
  addEnd(
    triangles,
    [...rings[0]].reverse(),
    [footX - ROOTS_STAND_OUT, footY, footZ],
    [-0.8, 0.6, 0],
    TORN_ROOTS,
  );
  const [endX, endY, endZ] = endOf(LAST);
  addEnd(triangles, rings[LAST], [endX - HEART_BELOW_RIM * 1.3, endY, endZ], [0.8, 0.6, 0]);
  return triangles.geometry();
}

// Driftwood: a limb the sea has thrown up at the top of the beach and left, stripped of its bark
// and bleached silver, half in the sand, with the stubs of its broken branches standing off it.
// Every photograph of an atoll's beach has some, and the islet had none: nothing on it had died
// but the palms. It wears a pale tree's bark, read along its length for the grain of bare wood.
const DRIFTWOOD = {
  sides: [7, 4] as const,
  /** Along it from its butt: how far (m), its radius (m), and how far aside and up off the sand its middle lies. */
  limb: [
    // (thick at its butt and thin at its end: of nearly one thickness it was "a smooth pipe")
    { along: -1.35, radius: 0.14, aside: 0, up: 0 },
    { along: -0.7, radius: 0.105, aside: 0.09, up: 0.01 },
    { along: 0, radius: 0.085, aside: 0.14, up: 0.03 },
    { along: 0.7, radius: 0.06, aside: 0.02, up: 0.09 },
    { along: 1.35, radius: 0.032, aside: -0.16, up: 0.2 },
  ],
  /** Its broken branches: the place on the limb each leaves from, which way round the limb and how far up from level it stands (radians), its length and its radius (m). */
  stubs: [
    { from: 1, round: 0.9, tilt: 0.75, length: 0.5, radius: 0.045 },
    { from: 2, round: -1.3, tilt: 0.4, length: 0.95, radius: 0.052 },
    { from: 3, round: 0.4, tilt: 0.95, length: 0.4, radius: 0.034 },
  ],
  /** How much of its thickness is under the sand at its butt, as a share of its radius: its thin end stands clear. */
  sunk: 0.5,
  /** The ground's level in the model: every thing is planted with its origin so far under the ground (plants.ts). */
  ground: 0.08,
  /** The bark's picture is laid so many times a metre along it and so many times round it. */
  bark: { alongAMetre: 1.6, round: 1 },
  /** Bleached: what the bark's colour is multiplied by on its top, and how much of that its underside keeps. */
  silver: 1.3,
  underside: 0.62,
  /** Where it broke: the wood's colour at the rim and at the heart, as multiples of the bark's. */
  // (its heart not much darker than its rim: darker, and turned from the sun, an end was "a black
  // notch")
  broken: [
    [1.05, 0.98, 0.9],
    [0.82, 0.77, 0.7],
  ] as readonly [Triple, Triple],
} as const;

interface WoodPlace {
  at: Triple;
  radius: number;
}

/**
 * A run of places with so many more put between each two, on a curve through them all: wood
 * bends, and a limb laid straight from place to place had "sharp elbows".
 */
function curved(places: readonly WoodPlace[], between: number): WoodPlace[] {
  const run: WoodPlace[] = [];
  const last = places.length - 1;
  for (let span = 0; span < last; span++) {
    const before = places[Math.max(0, span - 1)].at;
    const from = places[span];
    const to = places[span + 1];
    const after = places[Math.min(last, span + 2)].at;
    for (let step = 0; step <= between; step++) {
      const t = step / (between + 1);
      // (the curve of Catmull and Rom, which passes through every place it is given)
      const along = (axis: 0 | 1 | 2): number =>
        0.5 *
        (2 * from.at[axis] +
          (to.at[axis] - before[axis]) * t +
          (2 * before[axis] - 5 * from.at[axis] + 4 * to.at[axis] - after[axis]) * t * t +
          (3 * from.at[axis] - before[axis] - 3 * to.at[axis] + after[axis]) * t * t * t);
      const at: Triple = [along(0), along(1), along(2)];
      run.push({ at, radius: from.radius + (to.radius - from.radius) * t });
    }
  }
  run.push(places[last]);
  return run;
}

/** A length of round wood along a run of places, each ring square to the way it runs there. */
function addRoundWood(
  triangles: Triangles,
  places: readonly WoodPlace[],
  sides: number,
  alongAtStart: number,
  hasRaggedEnds = false,
): Corner[][] {
  const { bark, silver, underside } = DRIFTWOOD;
  let along = alongAtStart;
  const rings = places.map(({ at, radius }, j) => {
    const before = places[Math.max(0, j - 1)].at;
    const after = places[Math.min(places.length - 1, j + 1)].at;
    const runs: Triple = [after[0] - before[0], after[1] - before[1], after[2] - before[2]];
    const length = Math.hypot(...runs) || 1;
    const [rx, ry, rz] = [runs[0] / length, runs[1] / length, runs[2] / length];
    // (two ways square to its run: one level, one as nearly up as may be)
    const levelLength = Math.hypot(rz, rx) || 1;
    const level: Triple = [rz / levelLength, 0, -rx / levelLength];
    const up: Triple = [
      ry * level[2] - rz * level[1],
      rz * level[0] - rx * level[2],
      rx * level[1] - ry * level[0],
    ];
    if (j > 0) along += Math.hypot(at[0] - before[0], at[1] - before[1], at[2] - before[2]);
    const ring: Corner[] = [];
    for (let a = 0; a <= sides; a++) {
      const th = (a / sides) * FULL_TURN;
      const out: Triple = [
        Math.cos(th) * level[0] + Math.sin(th) * up[0],
        Math.cos(th) * level[1] + Math.sin(th) * up[1],
        Math.cos(th) * level[2] + Math.sin(th) * up[2],
      ];
      // (not turned on a lathe: it swells and narrows a little round it)
      // (by a seventh, and its ridges winding round it along its length: by less it was "a pipe")
      const lumpy =
        radius * (1 + 0.13 * Math.sin(th * 3 + j * 0.9) + 0.06 * Math.sin(th * 2 - j * 1.7 + 1));
      // (and where it broke it is not sawn: its rim runs on and back by as much as its thickness)
      const isAnEnd = hasRaggedEnds && (j === 0 || j === places.length - 1);
      const ragged = isAnEnd
        ? radius * (0.7 * Math.sin(th * 2 + j) + 0.4 * Math.sin(th * 5 + 1)) * (j === 0 ? -1 : 1)
        : 0;
      ring.push([
        at[0] + out[0] * lumpy + rx * ragged,
        at[1] + out[1] * lumpy + ry * ragged,
        at[2] + out[2] * lumpy + rz * ragged,
        (a / sides) * bark.round,
        along * bark.alongAMetre,
        ...out,
        silver * (underside + (1 - underside) * (out[1] * 0.5 + 0.5)),
      ]);
    }
    return ring;
  });
  for (let j = 0; j < rings.length - 1; j++) {
    for (let a = 0; a < sides; a++) {
      triangles.add(rings[j][a], rings[j][a + 1], rings[j + 1][a + 1]);
      triangles.add(rings[j][a], rings[j + 1][a + 1], rings[j + 1][a]);
    }
  }
  return rings;
}

function driftwoodOf(sides: number, hasStubs: boolean): BufferGeometry {
  const { limb, stubs, sunk, ground, broken } = DRIFTWOOD;
  const triangles = createTriangles();
  const places = limb.map(({ along, radius, aside, up }) => ({
    at: [along, ground + radius * (1 - sunk) + up, aside] as Triple,
    radius,
  }));
  const run = curved(places, hasStubs ? 2 : 1);
  const rings = addRoundWood(triangles, run, sides, 0, true);
  const last = run.length - 1;
  addEnd(triangles, [...rings[0]].reverse(), run[0].at, [-1, 0.2, 0], broken);
  addEnd(triangles, rings[last], run[last].at, [1, 0.3, 0], broken);
  if (!hasStubs) return triangles.geometry();
  for (const { from, round, tilt, length, radius } of stubs) {
    const foot = places[from].at;
    const runs: Triple = [
      0.35 * Math.cos(tilt),
      Math.sin(tilt) * Math.cos(round),
      Math.cos(tilt) * Math.sin(round),
    ];
    const reach = Math.hypot(...runs);
    const end: Triple = [
      foot[0] + (runs[0] / reach) * length,
      Math.max(ground + radius, foot[1] + (Math.abs(runs[1]) / reach) * length),
      foot[2] + (runs[2] / reach) * length,
    ];
    // (crooked: straight, a stub was a peg)
    const knee: Triple = [
      (foot[0] + end[0]) / 2 + 0.16 * length * Math.sin(from * 2.3),
      (foot[1] + end[1]) / 2 + 0.08 * length,
      (foot[2] + end[2]) / 2 + 0.16 * length * Math.cos(from * 1.7),
    ];
    // (and thinning to where it snapped: of nearly one thickness to a flat end, "a square peg")
    const stub = addRoundWood(
      triangles,
      curved(
        [
          { at: foot, radius },
          { at: knee, radius: radius * 0.72 },
          { at: end, radius: radius * 0.38 },
        ],
        1,
      ),
      Math.max(3, sides - 2),
      from,
      true,
    );
    addEnd(triangles, stub[stub.length - 1], end, [runs[0] / reach, 0.5, runs[2] / reach], broken);
  }
  return triangles.geometry();
}

/** A limb of driftwood near the eye. */
export function driftwood(): BufferGeometry {
  return driftwoodOf(DRIFTWOOD.sides[0], true);
}

/** The same from further off, and for its shadow: the limb alone, of fewer sides. */
export function driftwoodFromAfar(): BufferGeometry {
  return driftwoodOf(DRIFTWOOD.sides[1], false);
}

// A dead bush: the bare, bleached frame of a shrub the salt or a dry year has killed, still
// standing at the hedge's front and in the scrub. A few stems lean out of the sand, each forking
// twice into crooked twigs. Like the driftwood it is silver wood, and built as that is.
const DEAD_BUSH = {
  stems: 4,
  /** A stem's length (m) and its radius at the ground; each fork's branches are so much shorter and thinner. */
  stemLength: [0.5, 0.8] as const,
  stemRadius: 0.028,
  shorter: 0.68,
  thinner: 0.62,
  /** How far a stem leans out from upright, and how far a branch turns from the wood it leaves (radians). */
  stemLeans: [0.3, 0.85] as const,
  forkTurns: 0.75,
  /** It forks so many times, into so many at each. */
  forks: 3,
  branchesAtAFork: [2, 3] as const,
  /** From afar it forks once, and its wood has fewer sides. */
  forksFromAfar: 1,
} as const;

function deadBushOf(random: Random, isNear: boolean): BufferGeometry {
  const triangles = createTriangles();
  const { ground } = DRIFTWOOD;
  const forks = isNear ? DEAD_BUSH.forks : DEAD_BUSH.forksFromAfar;
  const grow = (from: Triple, way: Triple, length: number, radius: number, fork: number): void => {
    // (crooked: it turns a little half way along)
    const kneeAside = 0.14 * length;
    const knee: Triple = [
      from[0] + way[0] * length * 0.5 + (random() - 0.5) * kneeAside,
      from[1] + way[1] * length * 0.5 + random() * kneeAside * 0.5,
      from[2] + way[2] * length * 0.5 + (random() - 0.5) * kneeAside,
    ];
    const to: Triple = [
      from[0] + way[0] * length,
      Math.max(ground + radius, from[1] + way[1] * length),
      from[2] + way[2] * length,
    ];
    const isLast = fork === DEAD_BUSH.forks;
    if (fork <= forks) {
      const wood = [
        { at: from, radius },
        { at: knee, radius: radius * 0.85 },
        { at: to, radius: radius * (isLast ? 0.3 : DEAD_BUSH.thinner) },
      ];
      // (near the eye its stems and their first branches bend: its twigs are too thin to tell)
      addRoundWood(
        triangles,
        isNear && fork <= 1 ? curved(wood, 1) : wood,
        fork === 0 && isNear ? 5 : 3,
        fork,
      );
    }
    if (isLast) return;
    const [fewest, most] = DEAD_BUSH.branchesAtAFork;
    const branches = fewest + Math.floor(random() * (most - fewest + 1));
    for (let branch = 0; branch < branches; branch++) {
      const turn = (branch / branches + random() * 0.4) * FULL_TURN;
      const by = DEAD_BUSH.forkTurns * (0.5 + 0.7 * random());
      // (a way square to the wood, turned about it; then the wood's own way leant towards that, and a little up)
      const level: Triple = [way[2], 0, -way[0]];
      const levelLength = Math.hypot(level[0], level[2]) || 1;
      const side: Triple = [level[0] / levelLength, 0, level[2] / levelLength];
      const other: Triple = [
        way[1] * side[2] - way[2] * side[1],
        way[2] * side[0] - way[0] * side[2],
        way[0] * side[1] - way[1] * side[0],
      ];
      const out: Triple = [
        way[0] * Math.cos(by) +
          (side[0] * Math.cos(turn) + other[0] * Math.sin(turn)) * Math.sin(by),
        way[1] * Math.cos(by) +
          (side[1] * Math.cos(turn) + other[1] * Math.sin(turn)) * Math.sin(by) +
          0.12,
        way[2] * Math.cos(by) +
          (side[2] * Math.cos(turn) + other[2] * Math.sin(turn)) * Math.sin(by),
      ];
      const outLength = Math.hypot(...out);
      // (the same draws whether or not the branch is drawn, so that both shapes are the one bush)
      grow(
        to,
        [out[0] / outLength, out[1] / outLength, out[2] / outLength],
        length * DEAD_BUSH.shorter * (0.8 + 0.4 * random()),
        radius * DEAD_BUSH.thinner,
        fork + 1,
      );
    }
  };
  for (let stem = 0; stem < DEAD_BUSH.stems; stem++) {
    const round = (stem / DEAD_BUSH.stems + random() * 0.2) * FULL_TURN;
    const [least, most] = DEAD_BUSH.stemLeans;
    const leans = least + random() * (most - least);
    const [shortest, longest] = DEAD_BUSH.stemLength;
    grow(
      [Math.cos(round) * 0.08, ground - 0.04, Math.sin(round) * 0.08],
      [Math.sin(leans) * Math.cos(round), Math.cos(leans), Math.sin(leans) * Math.sin(round)],
      shortest + random() * (longest - shortest),
      DEAD_BUSH.stemRadius,
      0,
    );
  }
  return triangles.geometry();
}

/** A dead bush: near the eye, and from further off. Both from one run of random numbers each, begun alike. */
export function deadBush(createRandom: () => Random): {
  full: BufferGeometry;
  simpler: BufferGeometry;
} {
  return { full: deadBushOf(createRandom(), true), simpler: deadBushOf(createRandom(), false) };
}

// A lump of coral rock washed up on the beach: pale, knobbly and pitted, lying low with a third of
// it in the sand, and dark where it meets the sand. (A smooth ball of seven sides standing on the
// sand with no shade under it was "a faceted shape that floats".)
const LUMP = {
  /** How far its knobs stand out, as a share of its radius; and how flat it lies. */
  knobs: 0.3,
  squash: 0.58,
  /** How high its middle is above the sand, as a share of its squashed radius. */
  middleStandsAt: 0.32,
  /** Its shade where it meets the sand, and how far up it that has faded out (a share of its height). */
  atTheSand: { shade: 0.5, fadesBy: 0.45 },
  /** How dark its pits are, and how much of it they take. */
  pits: { shade: 0.72, share: 0.22 },
};

function washedUpLump(segments: number, rings: number): BufferGeometry {
  const { knobs, squash, middleStandsAt, atTheSand, pits } = LUMP;
  const triangles = createTriangles();
  const corners: Corner[] = [];
  const top = squash * (1 + middleStandsAt);
  for (let ring = 0; ring <= rings; ring++) {
    for (let segment = 0; segment <= segments; segment++) {
      const th = (segment / segments) * FULL_TURN;
      const ph = (ring / rings) * Math.PI;
      const nx = Math.sin(ph) * Math.cos(th);
      const ny = Math.cos(ph);
      const nz = Math.sin(ph) * Math.sin(th);
      const r =
        1 +
        knobs *
          (Math.sin(th * 3 + ph * 4) * 0.45 +
            Math.sin(th * 5 - ph * 3 + 1) * 0.3 +
            Math.sin(th * 2 - ph * 5 + 2) * 0.25);
      const height = ny * r * squash + squash * middleStandsAt;
      const pitted = Math.sin(th * 7 + ph * 9) * Math.sin(th * 4 - ph * 6 + 1) > 1 - 2 * pits.share;
      const shade =
        (atTheSand.shade +
          (1 - atTheSand.shade) * Math.min(1, Math.max(0, height / (top * atTheSand.fadesBy)))) *
        (0.9 + 0.1 * ny) *
        (pitted ? pits.shade : 1);
      corners.push([nx * r, height, nz * r, 0, 0, nx, ny * 0.8 + 0.2, nz, shade]);
    }
  }
  addBallTriangles(corners, segments, rings, (a, b, c) => {
    triangles.add(a, b, c);
  });
  return triangles.geometry();
}

/** A lump of coral rock near the eye. */
export function coralLump(): BufferGeometry {
  return washedUpLump(11, 8);
}

/** The same lump from further off. */
export function coralLumpFromAfar(): BufferGeometry {
  return washedUpLump(6, 4);
}

// A fallen coconut in its husk, lying on its side: half as long again as it is thick, three-sided
// with rounded ridges, fat at the end it hung by and drawn to a blunt point at the other; its husk's
// fibres are the palm's bark, laid round it so that the bark's rings run from end to end. (As a
// knobbly ball of seven sides it was a brown stone; smooth and one colour, a yellow egg.)
const NUT = {
  round: 10,
  along: 8,
  halfLength: 0.95,
  // (stout, three-sided and blunt at both ends: slimmer, and running to a point, it was "one
  // pointed egg")
  thickness: 0.78,
  ridges: 0.17,
  fatterEnd: 0.16,
  /** How its outline runs to each end: the lower the number, the blunter (its stalk's end, its far end). */
  ends: [0.62, 0.86],
  /** Its husk's picture is laid so many times round it, and once along it: the fibres run from end to end. */
  huskRound: 3,
};

/** A fallen nut near the eye. */
export function coconut(): BufferGeometry {
  return nutOf(NUT.round, NUT.along);
}

/** The same nut from further off, and for its shadow. */
export function coconutFromAfar(): BufferGeometry {
  return nutOf(6, 4);
}

/** A nut where it lies: turned about the upright by `turn` and tipped by `tip` (radians), so many times the model's size, its foot at `at`; and of what colour beside the husk's own. */
interface NutPlaced {
  at: Triple;
  turn: number;
  tip: number;
  size: number;
  /** How stout it is beside the model: what its thickness is multiplied by. */
  girth: number;
  tint: Triple;
}

function nutOf(round: number, along: number): BufferGeometry {
  const triangles = createTriangles();
  addNut(triangles, round, along, null);
  return triangles.geometry();
}

function addNut(
  triangles: Triangles,
  round: number,
  along: number,
  placed: NutPlaced | null,
): void {
  // (where a corner of the model, or the way it faces, comes to in the heap: tipped end up, then turned)
  const moved = ([x, y, z]: Triple, isAWay: boolean): Triple => {
    if (placed === null) return [x, y, z];
    const { at, turn, tip, size, girth } = placed;
    const stout = isAWay ? 1 : girth;
    const tippedX = x * Math.cos(tip) - y * stout * Math.sin(tip);
    const tippedY = x * Math.sin(tip) + y * stout * Math.cos(tip);
    const turnedX = tippedX * Math.cos(turn) - z * stout * Math.sin(turn);
    const turnedZ = tippedX * Math.sin(turn) + z * stout * Math.cos(turn);
    return isAWay
      ? [turnedX, tippedY, turnedZ]
      : [at[0] + turnedX * size, at[1] + tippedY * size, at[2] + turnedZ * size];
  };
  const corners: Corner[] = [];
  for (let ring = 0; ring <= along; ring++) {
    for (let segment = 0; segment <= round; segment++) {
      const th = (segment / round) * FULL_TURN;
      const ph = (ring / along) * Math.PI;
      const alongIt = -Math.cos(ph);
      const towardsFarEnd = alongIt * 0.5 + 0.5;
      const across =
        Math.sin(ph) ** (NUT.ends[0] + (NUT.ends[1] - NUT.ends[0]) * towardsFarEnd) *
        NUT.thickness *
        (1 + NUT.ridges * Math.cos(th * 3)) *
        (1 - NUT.fatterEnd * alongIt);
      const up = Math.sin(th);
      // Darker underneath, where it lies on the ground.
      // (dark underneath, where it turns to the sand it lies on and nothing lights it: lighter
      // there, a nut "seems to hover")
      const shade = 0.42 + 0.58 * (up * 0.5 + 0.5) ** 0.8;
      const [x, y, z] = moved(
        [alongIt * NUT.halfLength, across * up + NUT.thickness * 0.8, across * Math.cos(th)],
        false,
      );
      const faces = moved(
        [alongIt * 0.5, up * Math.sin(ph) * 0.8 + 0.2, Math.cos(th) * Math.sin(ph)],
        true,
      );
      const tint = placed?.tint ?? [1, 1, 1];
      corners.push([
        x,
        y,
        z,
        (segment / round) * NUT.huskRound,
        ring / along,
        ...faces,
        placed === null ? shade : [shade * tint[0], shade * tint[1], shade * tint[2]],
      ]);
    }
  }
  // (its rings run along it, not down it as a ball's do: its triangles are named the other way
  // round, or its outside would be its inside)
  addBallTriangles(corners, round, along, (a, b, c) => {
    triangles.add(a, c, b);
  });
}

// A heap of nuts: gathered and left under the palms, as people leave them to husk or to dry, and
// as every grove that is worked has. A ring of them on the sand, some on those, one or two on
// top, lying every way; grey ones and brown.
const NUT_HEAP = {
  /** So many nuts in each layer from the sand up, each layer so far out from the heap's middle (m). */
  layers: [
    { nuts: 7, out: 0.34 },
    { nuts: 4, out: 0.17 },
    { nuts: 1, out: 0 },
  ],
  /** A nut is this many times the nut's model, and each layer lies this far above the last (m). */
  nut: 0.15,
  layerUp: 0.17,
  /** Each strays this far from its place (m), and tips this far from lying level (radians). */
  strays: 0.07,
  tips: 0.5,
  /** The share of them that are brown, lately fallen; the rest have weathered grey. */
  brown: 0.25,
  brownTint: [1.0, 0.8, 0.6] as Triple,
  /** No two are one shape: each is this much slimmer or stouter than the model. */
  girths: [0.78, 1.06] as const,
} as const;

function nutHeapOf(random: Random, round: number, along: number): BufferGeometry {
  const triangles = createTriangles();
  NUT_HEAP.layers.forEach(({ nuts, out }, layer) => {
    const firstWay = random() * FULL_TURN;
    for (let nut = 0; nut < nuts; nut++) {
      const way = firstWay + (nut / nuts) * FULL_TURN;
      const stray = () => (random() - 0.5) * 2 * NUT_HEAP.strays;
      const grey = 0.95 + 0.4 * random();
      const isBrown = random() < NUT_HEAP.brown;
      const [red, green, blue] = NUT_HEAP.brownTint;
      addNut(triangles, round, along, {
        at: [
          Math.cos(way) * out + stray(),
          DRIFTWOOD.ground - 0.03 + layer * NUT_HEAP.layerUp,
          Math.sin(way) * out + stray(),
        ],
        turn: random() * FULL_TURN,
        tip: (random() - 0.5) * 2 * NUT_HEAP.tips,
        size: NUT_HEAP.nut * (0.85 + 0.3 * random()),
        girth: NUT_HEAP.girths[0] + random() * (NUT_HEAP.girths[1] - NUT_HEAP.girths[0]),
        tint: isBrown ? [grey * red, grey * green, grey * blue] : [grey, grey, grey],
      });
    }
  });
  return triangles.geometry();
}

/** A heap of nuts: near the eye, and from further off. Both from one run of random numbers each, begun alike. */
export function nutHeap(createRandom: () => Random): {
  full: BufferGeometry;
  simpler: BufferGeometry;
} {
  return {
    full: nutHeapOf(createRandom(), NUT.round, NUT.along),
    simpler: nutHeapOf(createRandom(), 5, 3),
  };
}
