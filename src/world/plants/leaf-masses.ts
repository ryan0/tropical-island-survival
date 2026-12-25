import { FULL_TURN, lengthOfSides, smoothstep, type Triple } from '../../core/maths';
import { createRandomStreams, type Random } from '../../core/random';
import type { AtlasRegion } from './leaf-atlas';
import type { Corner, Shade, ShapeLevels, Shut, Triangles } from './plant-triangles';
import type { OutlinePoint, SprigOutline } from './sprig-outlines';

/**
 * A mass of foliage: sprigs of leaves set all over a ball, each a small card turned outwards and
 * then knocked askew, so that the outline is made of leaves.
 */
export interface LeafMass {
  centre: Triple;
  radii: Triple;
  sprigs: number;
  sprigSize: number;
  /** How far below the middle of the ball the sprigs go, from 0 to 1. */
  reachBelowMiddle: number;
  /** The colour its leaves are, as a multiple of the atlas's green: left out for that green. */
  tint?: Triple;
  /**
   * How far its sprigs are turned from facing out of the ball towards facing the sky, 0 to 1: a
   * shrub whose every branch ends in a cup of leaves holds them up to the light. Out of the ball
   * if left out.
   */
  facesSky?: number;
  /**
   * Close up a mass has a second, darker layer of sprigs inside the first, so that it is not
   * seen through. A plant whose inside is its own branches, grown to carry each sprig, has none.
   */
  hasNoSecondLayer?: boolean;
  /**
   * For a plant whose inside is its own bare wood: from a few steps that wood is too thin to
   * see, and the plant was seen through, its leaves a shell hung in the air against the sky
   * ("the floating leaves is still noticeable": Ryan, 7 December 2026). A layer of flat, darker
   * sprigs well inside the first, in the nearer shapes: so many for each outer one, at so much
   * of the mass's reach, coloured by so much and so much larger. (From afar a bush has a dark heart
   * in their place: plant-shape.ts.) As the eye comes near they draw in to a sprig's own size: larger,
   * the ones that showed between a bush's leaves were black leaves twice the size of any other.
   */
  darkInside?: { share: number; radii: number; shade: Triple; larger: number };
  /**
   * For a tree's crown, which is looked up into: its sprigs low down and deep inside are
   * darkened only this much of what a bush's are (0 to 1). A bush is seen from above, and its
   * underside is dark; a crown's lowest sprays are the ones nearest the eye, the sun's own
   * shadows shade them, and darkened as a bush's they were black leaves against the sky.
   */
  darkensBelow?: number;
  /**
   * For a tree's crown: a real one is clumps of leaves with dark hollows between them, where a
   * mass is one smooth ball. Its hollows are so close together (radians of the ball to a turn of
   * their pattern), draw a sprig in by up to this share of the mass's reach and darken it by up to this.
   */
  hollows?: { apart: number; deep: number; dark: number };
  /**
   * How far in and out of the ball's surface its sprigs are set, as shares of the ball's reach:
   * a loose crown's lie anywhere through the outer third of it. A plant whose leaves make one
   * closed roof has them all near the surface: set looser, the ones furthest out stood off the
   * bush with nothing under them ("floating leaves": Ryan, 7 December 2026).
   */
  shell?: readonly [inner: number, outer: number];
  /**
   * For a mass whose nearest sprigs are drawn as their own leaves (plant-kind.ts, `sprigAsLeaves`):
   * close up, as the eye comes near, each cup sinks under those leaves: it lies so much flatter
   * (a share of how far its corners stand up) and is so much smaller. The leaves are drawn
   * over the cup, which bears their picture and is lit as part of the bush's round, and they
   * are not quite where it shows them: left where it was, the cup showed round every leaf's
   * edge as a line of pale dots ("dashed pale rims"); only made smaller, as outlines on them.
   */
  cupSinksUnder?: { flatter: number; smaller: number };
  /**
   * How steeply its sprigs stand as cups, in radians from lying flat. A plant whose every twig
   * ends in a cup of leaves has each sprig's card folded up into one at every distance but the
   * furthest, and its picture is of those leaves laid open (rosette-pictures.ts): seen from the
   * side it is then leaves standing, as its sprigs drawn leaf by leaf near the eye are, and never
   * a plate on a stick. Flat cards if left out.
   */
  cupped?: number;
  /**
   * Which of the atlas's four sprigs its own are, counted across the picture from its top left:
   * for a kind whose picture holds leaves in some cells and a flower in another. Any of the
   * four if left out.
   */
  sprigCells?: readonly number[];
  /**
   * For a mass whose picture is of its own leaves: the outlines of its four sprigs, counted
   * likewise. Its cards are cut to them, and draw what they drew (sprig-outlines.ts). The
   * picture's whole square if left out.
   */
  outlines?: readonly SprigOutline[];
  /**
   * For a tree: from afar a card bears two sprigs side by side, its picture's upper two, and not
   * one sprig enlarged, so that its leaves are seen at nearly their own size on fewer cards.
   * (Crowns of single sprigs drawn larger were blotches from the water, a tree of leaves a pace
   * long.) A kind that flowers has its flower in one of the lower two. A mass inside another,
   * seen only between the outer one's leaves, has fewer. A shrub has them in its furthest shape
   * alone, where a pair is a dozen dots wide. Single sprigs if left out.
   */
  fromAfar?: 'pairs of sprigs' | 'fewer pairs of sprigs' | 'pairs of sprigs furthest off';
  /**
   * Whether its cups are cut to the outline of eight corners and not of four: two fifths of
   * the square where the other is three, for twice a cup's few triangles. For a plant that fills
   * the view, cup over cup.
   */
  cupsCutClosely?: boolean;
  /** Whether its cups are so few that each would be missed: all are drawn, as cups, from further away too. */
  isOfFewCups?: boolean;
}

/** Where a sprig of a mass was put, for whatever grows the branches that carry it. */
export interface SprigPlace {
  centre: Triple;
  /** The way it faces: out of the plant. */
  faces: Triple;
  /** Half its card's width. */
  size: number;
  /** The way its card's picture runs across. */
  across: Triple;
  /** Which of the atlas's four sprigs its picture is, counted across the picture from its top left. */
  picture: number;
  /** What its bough turns it by (near-instances.ts, `NearPart`). */
  swings?: { runs: Triple; lever: number };
}

/** One sprig of a leaf mass, before it is drawn at its size. */
interface Sprig {
  centre: Triple;
  /** Where it would be if its crown had no hollows. */
  centreWithoutHollows: Triple;
  /** Half the card, across and along, at size 1. */
  across: Triple;
  along: Triple;
  size: number;
  /** The corner of the sprig's cell of the atlas. */
  cell: readonly [u: number, v: number];
  /** How many cells across its card shows, from that one on, and how many times as wide as high it is: one unless it says. */
  cellsAcross?: 1 | 2;
  /** What its card is cut to. */
  outline: SprigOutline;
  shade: Shade;
  /** The normal it is lit with: the ball's surface where it sits, tipped up. */
  litAs: Triple;
}

const cross = (a: Triple, b: Triple): Triple => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];

const LOOSE_SHELL: readonly [number, number] = [0.72, 1.08];

const WHOLE_SQUARE: readonly OutlinePoint[] = [
  [-1, -1],
  [1, -1],
  [1, 1],
  [-1, 1],
];
const NOT_CUT: SprigOutline = { four: WHOLE_SQUARE, eight: WHOLE_SQUARE };

/** The upper two of the atlas's sprigs as one card: which cells it shows, and the oblong that holds both. */
function twoSideBySide(
  outlines: LeafMass['outlines'],
): Pick<Sprig, 'cell' | 'cellsAcross' | 'outline'> {
  const [left, right] = [0, 1].map((which) => (outlines?.[which] ?? NOT_CUT).four);
  const ups = [...left, ...right].map(([, y]) => y);
  const [lowest, highest] = [Math.min(...ups), Math.max(...ups)];
  // (across the two cells from -1 to 1: each cell's own -1 to 1 is half of that)
  const from = (Math.min(...left.map(([x]) => x)) - 1) / 2;
  const to = (Math.max(...right.map(([x]) => x)) + 1) / 2;
  const four: OutlinePoint[] = [
    [from, lowest],
    [to, lowest],
    [to, highest],
    [from, highest],
  ];
  return { cell: [0, 0.5], cellsAcross: 2, outline: { four, eight: four } };
}

/**
 * A sprig with its card turned, in its own plane, until its picture runs across round the mass and
 * not in and out of it. (A card as wide as two, turned any way, stood out of a crown at its ends:
 * the crown was larger and more ragged than the one that takes its place nearer to.)
 */
function laidRoundTheMass(sprig: Sprig, { centre, radii }: LeafMass): Sprig {
  const faces = cross(sprig.across, sprig.along);
  const outOfTheMass = [0, 1, 2].map(
    (axis) => (sprig.centre[axis] - centre[axis]) / radii[axis] ** 2,
  ) as [number, number, number];
  const round = cross(faces, outOfTheMass);
  const length = lengthOfSides(...round);
  if (length < 0.05) return sprig;
  const across: Triple = [round[0] / length, round[1] / length, round[2] / length];
  return { ...sprig, across, along: cross(faces, across) };
}

/** Which of the atlas's four sprigs a cell is, counted across the picture from its top left. */
const pictureOf = ([u, v]: Sprig['cell']): number =>
  Math.round(u * 2) + 2 * (1 - Math.round(v * 2));

/** How deep in a hollow of its crown a sprig stands, 0 to 1: a slow pattern over the ball, each mass's its own. */
function inAHollow(
  [dx, dy, dz]: readonly [number, number, number],
  [cx, cy, cz]: LeafMass['centre'],
  apart: number,
): number {
  const often = FULL_TURN / apart;
  const itsOwn = cx * 3.1 + cy * 1.7 + cz * 2.3;
  const swell =
    Math.sin(often * (dx + 0.6 * dy) + itsOwn) +
    Math.sin(often * (dz - 0.5 * dy) + itsOwn * 1.7) +
    Math.sin(often * (dy + 0.4 * dx - 0.3 * dz) + itsOwn * 2.3);
  return smoothstep(0.1, 1.5, -swell);
}

/** The sprig of a leaf mass that comes `i`th from the top. */
function placeSprig(random: Random, mass: LeafMass, i: number): Sprig {
  const { centre, radii, sprigs, sprigSize, reachBelowMiddle: low } = mass;
  const [cx, cy, cz] = centre;
  const [rx, ry, rz] = radii;
  // From the top of the ball down, round a spiral that turns by the golden angle at each sprig,
  // so that no two line up.
  const y = 1 - ((i + 0.5) / sprigs) * (1 + low);
  const r = Math.sqrt(Math.max(0, 1 - y * y));
  const ph = i * 2.39996 + cx * 3;
  const dx = r * Math.cos(ph);
  const dz = r * Math.sin(ph);
  const [innermost, outermost] = mass.shell ?? LOOSE_SHELL;
  const { hollows } = mass;
  const hollow = hollows === undefined ? 0 : inAHollow([dx, y, dz], centre, hollows.apart);
  const depthWithoutHollows = innermost + (outermost - innermost) * random();
  const depth = depthWithoutHollows - (hollows === undefined ? 0 : hollows.deep * hollow);

  let nx = dx + (random() - 0.5) * 0.9;
  let ny = y + (random() - 0.5) * 0.9 + 0.25;
  let nz = dz + (random() - 0.5) * 0.9;
  const nl = lengthOfSides(nx, ny, nz) || 1;
  const towardsSky = mass.facesSky ?? 0;
  nx = (nx / nl) * (1 - towardsSky);
  ny = (ny / nl) * (1 - towardsSky) + towardsSky;
  nz = (nz / nl) * (1 - towardsSky);
  const turned = lengthOfSides(nx, ny, nz) || 1;
  nx /= turned;
  ny /= turned;
  nz /= turned;
  // Two directions in the card's plane. Any will do for a card that faces straight up.
  let tx = nz;
  const ty = 0;
  let tz = -nx;
  let tl = lengthOfSides(tx, tz);
  if (tl < 0.05) {
    tx = 1;
    tz = 0;
    tl = 1;
  }
  tx /= tl;
  tz /= tl;
  const bx = ny * tz - nz * ty;
  const by = nz * tx - nx * tz;
  const bz = nx * ty - ny * tx;

  const turn = random() * FULL_TURN;
  const cr = Math.cos(turn);
  const sr = Math.sin(turn);
  const size = sprigSize * (0.8 + 0.45 * random());
  // Which of the atlas's four sprigs it is: any, or one of those the mass names.
  const pick = random();
  const { sprigCells } = mass;
  const anyCell = Math.floor(pick * 4);
  const named = sprigCells === undefined ? 0 : sprigCells[Math.floor(pick * sprigCells.length)];
  // Sprigs low down and deep inside are darker.
  const darkens = mass.darkensBelow ?? 1;
  const shade =
    (1 - darkens * (0.5 - 0.5 * Math.min(1, Math.max(0, (y + low) / (1 + low) + 0.15)))) *
    (1 - darkens * (0.38 - 0.5 * depth)) *
    (hollows === undefined ? 1 : 1 - hollows.dark * hollow) *
    (0.85 + 0.3 * random());

  const cell: Sprig['cell'] =
    sprigCells === undefined
      ? [(anyCell & 1) * 0.5, (anyCell >> 1) * 0.5]
      : // (a picture's cells are counted from its top left, its texture coordinates from its bottom left)
        [(named & 1) * 0.5, (1 - (named >> 1)) * 0.5];

  const centreAt = (depthHere: number): Triple => [
    cx + dx * rx * depthHere,
    cy + y * ry * depthHere,
    cz + dz * rz * depthHere,
  ];
  return {
    centre: centreAt(depth),
    centreWithoutHollows: centreAt(depthWithoutHollows),
    across: [tx * cr + bx * sr, ty * cr + by * sr, tz * cr + bz * sr],
    along: [bx * cr - tx * sr, by * cr - ty * sr, bz * cr - tz * sr],
    size,
    cell,
    outline: mass.outlines?.[pictureOf(cell)] ?? NOT_CUT,
    shade:
      mass.tint === undefined
        ? shade
        : [shade * mass.tint[0], shade * mass.tint[1], shade * mass.tint[2]],
    // Every card is lit as if it were part of the ball's surface: that is what makes the mass
    // read as one rounded bush.
    litAs: [dx * 0.75, y * 0.6 + 0.5, dz * 0.75],
  };
}

/** The four corners of a sprig's flat card, at a size. */
function createCardCorners(sprig: Sprig, size: number): [Corner, Corner, Corner, Corner] {
  const [px, py, pz] = sprig.centre;
  const [u0, v0] = sprig.cell;
  const { shade, across, along, outline, cellsAcross = 1 } = sprig;
  const corner = ([x, y]: OutlinePoint): Corner => [
    px + (across[0] * x * cellsAcross + along[0] * y) * size,
    py + (across[1] * x * cellsAcross + along[1] * y) * size,
    pz + (across[2] * x * cellsAcross + along[2] * y) * size,
    u0 + (x + 1) * 0.25 * cellsAcross,
    v0 + (y + 1) * 0.25,
    ...sprig.litAs,
    shade,
  ];
  const [a, b, c, d] = outline.four;
  return [corner(a), corner(b), corner(c), corner(d)];
}

/** A sprig as it counts in its plant's reach and height: uncut, and not drawn into a hollow. */
const asCounted = (sprig: Sprig): Sprig => ({
  ...sprig,
  centre: sprig.centreWithoutHollows,
  outline: NOT_CUT,
});

/**
 * Counts the corners a card has uncut in a shape's reach and height: the plants were planted by
 * those, and stand where they stood.
 */
function countWhole(triangles: Triangles, uncut: readonly Corner[]): void {
  for (const corner of uncut) triangles.reachTo(corner);
}

function addSprigCard(
  triangles: Triangles,
  sprig: Sprig,
  size: number,
  region: AtlasRegion | undefined,
): void {
  const [a, b, c, d] = createCardCorners(sprig, size);
  triangles.add(a, b, c, region);
  triangles.add(a, c, d, region);
}

/**
 * The corners of a sprig's card folded along one diagonal, two of them lifted and two let down
 * by `folds` of its half width: the two triangles of a flat card, facing two ways. A flat card
 * seen edge on is a line: a bush of them from beside it was streaks with the sky between, where
 * the cups they take over from are a full bank (a blind critic picked the hedge of cards out
 * for that, from 26 m).
 */
function foldedCorners(
  sprig: Sprig,
  size: number,
  folds: number,
): [Corner, Corner, Corner, Corner] {
  const [ax, ay, az] = sprig.across;
  const [ex, ey, ez] = sprig.along;
  const lift = folds * size;
  const out: Triple = [
    (ay * ez - az * ey) * lift,
    (az * ex - ax * ez) * lift,
    (ax * ey - ay * ex) * lift,
  ];
  const lifted = (corner: Corner, by: number): Corner => [
    corner[0] + out[0] * by,
    corner[1] + out[1] * by,
    corner[2] + out[2] * by,
    corner[3],
    corner[4],
    corner[5],
    corner[6],
    corner[7],
    corner[8],
  ];
  // (the fold runs through the card's middle, let down as far as the two corners on it: a
  // corner cut short of the square's is lifted by its share of the way out to it)
  const share = ([x]: OutlinePoint) => 2 * Math.abs(x) - 1;
  const [a, b, c, d] = createCardCorners(sprig, size);
  const { four } = sprig.outline;
  return [lifted(a, share(four[0])), lifted(b, -1), lifted(c, share(four[2])), lifted(d, -1)];
}

function addFoldedCard(
  triangles: Triangles,
  sprig: Sprig,
  size: number,
  folds: number,
  region: AtlasRegion | undefined,
): void {
  const [a, b, c, d] = foldedCorners(sprig, size, folds);
  // (folded along the diagonal between the two corners let down)
  triangles.add(a, b, d, region);
  triangles.add(b, c, d, region);
  countWhole(triangles, foldedCorners(asCounted(sprig), size, folds));
}

// Close up a sprig is a cup of leaves: its card's middle sunk and its four corners raised, so
// that it has an inside and an outside, and is never the edge of a card.
const CUP_DEPTH = 0.42;
/** How far the light a corner is lit by leans in towards the cup's middle. */
const CUP_LIGHT_LEANS = 0.55;
// Close up there is a second layer of sprigs inside the first, so many for each of the outer
// ones, so much further in and so much darker: what is seen between the outer leaves is leaves.
const INNER_SPRIGS = { share: 0.5, radii: 0.88, shade: 0.62 };
/** Further away, every third sprig is drawn, so much larger, and folded a little (`addFoldedCard`). */
const SIMPLER = { every: 3, larger: 1.6, folds: 0.25 };
// (of cups, a little less enlarged and darkened: a flat card shows its whole face to the sky
// where a cup shows its side, and from 25 m the cards were a looser, brighter bush of larger
// leaves than the cups they take over from. Cups from afar too were the one bush, and cost
// every view a hundred thousand triangles and more.)
// (And since the simpler shape takes over from 22 m: every second cup, folded so that it is
// never seen edge on, less enlarged and less darkened.)
const SIMPLER_CUPS = { every: 2, larger: 1.3, shade: 0.9, folds: 0.4 };
/** Of a mass whose cards bear two sprigs each from afar: in the simpler shape, and in the shape for the furthest. */
const PAIRS = {
  'pairs of sprigs': {
    simpler: { ...SIMPLER_CUPS, every: 3, larger: 1.03 },
    farther: { ...SIMPLER_CUPS, every: 6, larger: 1.27 },
  },
  'fewer pairs of sprigs': {
    simpler: { ...SIMPLER_CUPS, every: 5, larger: 1.08 },
    farther: { ...SIMPLER_CUPS, every: 10, larger: 1.45 },
  },
  'pairs of sprigs furthest off': {
    simpler: null,
    // (as much leaf as the shape it takes over from: with a fifth less, a hedge seen from above
    // showed its dark hearts in holes)
    farther: { ...SIMPLER_CUPS, every: 4, larger: 1.48 },
  },
};
// (the inner sprigs are placed by a stream of their own, so that the shapes made before there
// were any, and after them in the same stream, stay as they were)
const innerStreams = createRandomStreams(564738291);

const darkened = (shade: Shade, by: Shade): Shade => {
  if (typeof shade === 'number' && typeof by === 'number') return shade * by;
  const [a, b] = [shade, by].map((of): Triple => (typeof of === 'number' ? [of, of, of] : of));
  return [a[0] * b[0], a[1] * b[1], a[2] * b[2]];
};

function addSprigCup(triangles: Triangles, sprig: Sprig, region: AtlasRegion | undefined): void {
  const { size } = sprig;
  const [px, py, pz] = sprig.centre;
  const [u0, v0] = sprig.cell;
  const [ax, ay, az] = sprig.across;
  const [ex, ey, ez] = sprig.along;
  // The way the card faces: out from the plant.
  const ox = ay * ez - az * ey;
  const oy = az * ex - ax * ez;
  const oz = ax * ey - ay * ex;
  const { shade } = sprig;
  const lift = CUP_DEPTH * size;
  const corner = (across: -1 | 1, along: -1 | 1): Corner => [
    px + (ax * across + ex * along) * size + ox * lift,
    py + (ay * across + ey * along) * size + oy * lift,
    pz + (az * across + ez * along) * size + oz * lift,
    u0 + (across + 1) * 0.25,
    v0 + (along + 1) * 0.25,
    sprig.litAs[0] - (ax * across + ex * along) * CUP_LIGHT_LEANS,
    sprig.litAs[1] - (ay * across + ey * along) * CUP_LIGHT_LEANS,
    sprig.litAs[2] - (az * across + ez * along) * CUP_LIGHT_LEANS,
    shade,
  ];
  // Shut, it is the flat card of the full shape: its corners not raised, and lit as the card is.
  const shut = (across: -1 | 1, along: -1 | 1): Shut => [
    px + (ax * across + ex * along) * size,
    py + (ay * across + ey * along) * size,
    pz + (az * across + ez * along) * size,
    ...sprig.litAs,
  ];
  const middle: Corner = [px, py, pz, u0 + 0.25, v0 + 0.25, ...sprig.litAs, shade];
  const shutMiddle: Shut = [px, py, pz, ...sprig.litAs];
  const corners = [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)];
  const shuts = [shut(-1, -1), shut(1, -1), shut(1, 1), shut(-1, 1)];
  for (let from = 0; from < 4; from++) {
    const to = (from + 1) % 4;
    triangles.addOpening(
      middle,
      corners[from],
      corners[to],
      region,
      shutMiddle,
      shuts[from],
      shuts[to],
    );
  }
}

/**
 * The corners of an outline on a sprig's standing cup, which is its card's middle where its twig
 * ends and its four sides folded up round that, so far that a leaf lying along the middle of a
 * side stands at `steepness` and is as long as it was on the flat card. A side rises evenly from
 * the middle to the square's edge: a place on it stands as high as it is far out, across or
 * along, whichever is the more. The folds between the sides are the square's diagonals, where
 * an outline has a corner.
 */
function cupCorners(
  { centre, cell, across, along, litAs, size, shade }: Sprig,
  outline: readonly OutlinePoint[],
  steepness: number,
  { smaller, flatter } = { smaller: 1, flatter: 1 },
): Corner[] {
  const [px, py, pz] = centre;
  const [u0, v0] = cell;
  const [ax, ay, az] = across;
  const [ex, ey, ez] = along;
  const ox = ay * ez - az * ey;
  const oy = az * ex - ax * ez;
  const oz = ax * ey - ay * ex;
  const out = Math.cos(steepness) * size;
  const up = Math.sin(steepness) * size;
  return outline.map(([x, y]) => {
    const rises = up * flatter * Math.max(Math.abs(x), Math.abs(y));
    return [
      px + ((ax * x + ex * y) * out + ox * rises) * smaller,
      py + ((ay * x + ey * y) * out + oy * rises) * smaller,
      pz + ((az * x + ez * y) * out + oz * rises) * smaller,
      u0 + (x + 1) * 0.25,
      v0 + (y + 1) * 0.25,
      litAs[0] - (ax * x + ex * y) * CUP_LIGHT_LEANS,
      litAs[1] - (ay * x + ey * y) * CUP_LIGHT_LEANS,
      litAs[2] - (az * x + ez * y) * CUP_LIGHT_LEANS,
      shade,
    ];
  });
}

/** A sprig as a standing cup, cut to an outline (`cupCorners`). */
function addStandingCup(
  triangles: Triangles,
  sprig: Sprig,
  outline: readonly OutlinePoint[],
  steepness: number,
  region: AtlasRegion | undefined,
  sinksUnder?: LeafMass['cupSinksUnder'],
): void {
  const { centre, cell, litAs, shade } = sprig;
  const middle: Corner = [...centre, cell[0] + 0.25, cell[1] + 0.25, ...litAs, shade];
  const corners = cupCorners(sprig, outline, steepness);
  if (sinksUnder === undefined) {
    for (let from = 0; from < corners.length; from++) {
      triangles.add(middle, corners[from], corners[(from + 1) % corners.length], region);
    }
    return;
  }
  const drawnIn = cupCorners(sprig, outline, steepness, sinksUnder);
  const whole = (at: Corner): Shut => [at[0], at[1], at[2], at[5], at[6], at[7]];
  for (let from = 0; from < corners.length; from++) {
    const to = (from + 1) % corners.length;
    triangles.addOpening(
      middle,
      drawnIn[from],
      drawnIn[to],
      region,
      whole(middle),
      whole(corners[from]),
      whole(corners[to]),
    );
  }
}

/** A sprig's flat card that is so many times as large when shut, and its own size open. */
function addCardThatDrawsIn(
  triangles: Triangles,
  sprig: Sprig,
  larger: number,
  region: AtlasRegion | undefined,
): void {
  const open = createCardCorners(sprig, sprig.size);
  const shut = createCardCorners(sprig, sprig.size * larger).map((at): Shut => [
    at[0],
    at[1],
    at[2],
    at[5],
    at[6],
    at[7],
  ]);
  triangles.addOpening(open[0], open[1], open[2], region, shut[0], shut[1], shut[2]);
  triangles.addOpening(open[0], open[2], open[3], region, shut[0], shut[2], shut[3]);
}

/** A sprig's flat card that is there only close up: shut, it is a point at the sprig's middle. */
function addCardThatOpens(
  triangles: Triangles,
  sprig: Sprig,
  region: AtlasRegion | undefined,
): void {
  const gone: Shut = [...sprig.centre, ...sprig.litAs];
  const card = createCardCorners(sprig, sprig.size);
  triangles.addOpening(card[0], card[1], card[2], region, gone, gone, gone);
  triangles.addOpening(card[0], card[2], card[3], region, gone, gone, gone);
}

/**
 * Further away, every third sprig is drawn, larger. Close up each is a cup over a second layer
 * of them: the same sprigs in the same places at the same size as in the full shape, so that
 * the one shape can take the other's place with nothing seen to change.
 */
export function addLeafMass(
  levels: ShapeLevels,
  random: Random,
  mass: LeafMass,
  region: AtlasRegion | undefined,
): SprigPlace[] {
  const { full, simpler, farther, closeUp } = levels;
  /** What is added next hangs on a twig that ends at a sprig's middle; or, with null, on none. */
  const hangOn = (twigsEnd: Triple | null) => {
    full.hangOn(twigsEnd);
    simpler.hangOn(twigsEnd);
    closeUp?.hangOn(twigsEnd);
  };
  const places: SprigPlace[] = [];
  const pair = mass.fromAfar === undefined ? null : twoSideBySide(mass.outlines);
  const cupOutline = ({ outline }: Sprig) =>
    mass.cupsCutClosely === true ? outline.eight : outline.four;
  for (let i = 0; i < mass.sprigs; i++) {
    const sprig = placeSprig(random, mass, i);
    hangOn(sprig.centre);
    const [ax, ay, az] = sprig.across;
    const [ex, ey, ez] = sprig.along;
    places.push({
      centre: sprig.centre,
      faces: [ay * ez - az * ey, az * ex - ax * ez, ax * ey - ay * ex],
      size: sprig.size,
      across: sprig.across,
      picture: pictureOf(sprig.cell),
    });
    const { cupped } = mass;
    if (cupped === undefined) addSprigCard(full, sprig, sprig.size, region);
    else addStandingCup(full, sprig, cupOutline(sprig), cupped, region);
    countWhole(
      full,
      cupped === undefined
        ? createCardCorners(asCounted(sprig), sprig.size)
        : cupCorners(asCounted(sprig), WHOLE_SQUARE, cupped),
    );
    if (cupped === undefined) {
      if (i % SIMPLER.every === 0)
        addFoldedCard(simpler, sprig, sprig.size * SIMPLER.larger, SIMPLER.folds, region);
    } else {
      const drawIn = (
        into: Triangles | null,
        { every, larger, shade, folds }: typeof SIMPLER_CUPS,
        bears: typeof pair,
      ) => {
        if (into === null || i % every !== 0) return;
        const turned = bears === null ? sprig : { ...laidRoundTheMass(sprig, mass), ...bears };
        const shaded = { ...turned, shade: darkened(sprig.shade, shade) };
        addFoldedCard(into, shaded, sprig.size * larger, folds, region);
      };
      const pairs = mass.fromAfar === undefined ? null : PAIRS[mass.fromAfar];
      const inPairs = pairs?.simpler ?? null;
      // (With every second of a dozen cups gone it was another plant, that turned into itself, and from
      // dark to light where the ones left faced away from the lamp, as the eye came near.)
      if (mass.isOfFewCups === true)
        addStandingCup(simpler, sprig, sprig.outline.four, cupped, region);
      else if (inPairs === null) drawIn(simpler, SIMPLER_CUPS, null);
      else drawIn(simpler, inPairs, pair);
      if (pairs !== null) drawIn(farther, pairs.farther, pair);
    }
    if (closeUp !== null) {
      // (a standing cup is the same close up; a card that is no cup, carried by its own wood,
      // stays a card; any other opens into a cup as the eye nears)
      if (cupped !== undefined)
        addStandingCup(closeUp, sprig, cupOutline(sprig), cupped, region, mass.cupSinksUnder);
      else if (mass.hasNoSecondLayer === true) addSprigCard(closeUp, sprig, sprig.size, region);
      else addSprigCup(closeUp, sprig, region);
    }
  }
  const [rx, ry, rz] = mass.radii;
  if (mass.darkInside !== undefined) {
    const { share, radii, shade, larger } = mass.darkInside;
    const inside: LeafMass = {
      ...mass,
      radii: [rx * radii, ry * radii, rz * radii],
      sprigs: Math.round(mass.sprigs * share),
    };
    const placedBy = innerStreams(`inside ${mass.centre.join()} ${mass.sprigs}`);
    for (let i = 0; i < inside.sprigs; i++) {
      const sprig = placeSprig(placedBy, inside, i);
      hangOn(sprig.centre);
      const dark = { ...sprig, shade: darkened(sprig.shade, shade) };
      addSprigCard(full, dark, sprig.size * larger, region);
      countWhole(full, createCardCorners(asCounted(dark), sprig.size * larger));
      if (closeUp !== null) addCardThatDrawsIn(closeUp, dark, larger, region);
    }
  }
  if (closeUp === null || mass.hasNoSecondLayer === true) {
    hangOn(null);
    return places;
  }
  const inner: LeafMass = {
    ...mass,
    radii: [rx * INNER_SPRIGS.radii, ry * INNER_SPRIGS.radii, rz * INNER_SPRIGS.radii],
    sprigs: Math.round(mass.sprigs * INNER_SPRIGS.share),
  };
  const placedBy = innerStreams(`${mass.centre.join()} ${mass.sprigs}`);
  for (let i = 0; i < inner.sprigs; i++) {
    // (flat cards: what is behind the outer leaves is not seen from the side)
    const sprig = placeSprig(placedBy, inner, i);
    hangOn(sprig.centre);
    addCardThatOpens(
      closeUp,
      { ...sprig, shade: darkened(sprig.shade, INNER_SPRIGS.shade) },
      region,
    );
  }
  hangOn(null);
  return places;
}
