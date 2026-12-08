import { FULL_TURN, type Triple } from '../../core/maths';
import { createRandomStreams, type Random } from '../../core/random';
import type { AtlasRegion } from './leaf-atlas';
import type { Corner, Shade, ShapeLevels, Shut, Triangles } from './plant-triangles';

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
   * of the mass's reach, so much darker and so much larger. (From afar a bush has a dark heart
   * in their place: plant-shape.ts.)
   */
  darkInside?: { share: number; radii: number; shade: number; larger: number };
  /**
   * For a tree's crown, which is looked up into: its sprigs low down and deep inside are
   * darkened only this much of what a bush's are (0 to 1). A bush is seen from above, and its
   * underside is dark; a crown's lowest sprays are the ones nearest the eye, the sun's own
   * shadows shade them, and darkened as a bush's they were black leaves against the sky.
   */
  darkensBelow?: number;
  /**
   * How far in and out of the ball's surface its sprigs are set, as shares of the ball's reach:
   * a loose crown's lie anywhere through the outer third of it. A plant whose leaves make one
   * closed roof has them all near the surface: set looser, the ones furthest out stood off the
   * bush with nothing under them ("floating leaves": Ryan, 7 December 2026).
   */
  shell?: readonly [inner: number, outer: number];
  /**
   * For a mass whose nearest sprigs are drawn as their own leaves (plants.ts, `sprigAsLeaves`):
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
}

/** One sprig of a leaf mass, before it is drawn at its size. */
interface Sprig {
  centre: Triple;
  /** Half the card, across and along, at size 1. */
  across: Triple;
  along: Triple;
  size: number;
  /** The corner of the sprig's cell of the atlas. */
  cell: readonly [u: number, v: number];
  shade: Shade;
  /** The normal it is lit with: the ball's surface where it sits, tipped up. */
  litAs: Triple;
}

const LOOSE_SHELL: readonly [number, number] = [0.72, 1.08];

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
  const depth = innermost + (outermost - innermost) * random();

  let nx = dx + (random() - 0.5) * 0.9;
  let ny = y + (random() - 0.5) * 0.9 + 0.25;
  let nz = dz + (random() - 0.5) * 0.9;
  const nl = Math.hypot(nx, ny, nz) || 1;
  const towardsSky = mass.facesSky ?? 0;
  nx = (nx / nl) * (1 - towardsSky);
  ny = (ny / nl) * (1 - towardsSky) + towardsSky;
  nz = (nz / nl) * (1 - towardsSky);
  const turned = Math.hypot(nx, ny, nz) || 1;
  nx /= turned;
  ny /= turned;
  nz /= turned;
  // Two directions in the card's plane. Any will do for a card that faces straight up.
  let tx = nz;
  const ty = 0;
  let tz = -nx;
  let tl = Math.hypot(tx, tz);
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
    (0.85 + 0.3 * random());

  return {
    centre: [cx + dx * rx * depth, cy + y * ry * depth, cz + dz * rz * depth],
    across: [tx * cr + bx * sr, ty * cr + by * sr, tz * cr + bz * sr],
    along: [bx * cr - tx * sr, by * cr - ty * sr, bz * cr - tz * sr],
    size,
    cell:
      sprigCells === undefined
        ? [(anyCell & 1) * 0.5, (anyCell >> 1) * 0.5]
        : // (a picture's cells are counted from its top left, its texture coordinates from its bottom left)
          [(named & 1) * 0.5, (1 - (named >> 1)) * 0.5],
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
  const [nx, ny, nz] = sprig.litAs;
  const { shade } = sprig;
  const ax = sprig.across[0] * size;
  const ay = sprig.across[1] * size;
  const az = sprig.across[2] * size;
  const ex = sprig.along[0] * size;
  const ey = sprig.along[1] * size;
  const ez = sprig.along[2] * size;
  return [
    [px - ax - ex, py - ay - ey, pz - az - ez, u0, v0, nx, ny, nz, shade],
    [px + ax - ex, py + ay - ey, pz + az - ez, u0 + 0.5, v0, nx, ny, nz, shade],
    [px + ax + ex, py + ay + ey, pz + az + ez, u0 + 0.5, v0 + 0.5, nx, ny, nz, shade],
    [px - ax + ex, py - ay + ey, pz - az + ez, u0, v0 + 0.5, nx, ny, nz, shade],
  ];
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
 * A sprig's card folded along one diagonal, two of its corners lifted and two let down by
 * `folds` of its half width: the two triangles of a flat card, facing two ways. A flat card
 * seen edge on is a line: a bush of them from beside it was streaks with the sky between, where
 * the cups they take over from are a full bank (a blind critic picked the hedge of cards out
 * for that, from 26 m).
 */
function addFoldedCard(
  triangles: Triangles,
  sprig: Sprig,
  size: number,
  folds: number,
  region: AtlasRegion | undefined,
): void {
  const [ax, ay, az] = sprig.across;
  const [ex, ey, ez] = sprig.along;
  const lift = folds * size;
  const out: [number, number, number] = [
    (ay * ez - az * ey) * lift,
    (az * ex - ax * ez) * lift,
    (ax * ey - ay * ex) * lift,
  ];
  const [a, b, c, d] = createCardCorners(sprig, size).map((corner, which): Corner => {
    const way = which % 2 === 0 ? 1 : -1;
    return [
      corner[0] + out[0] * way,
      corner[1] + out[1] * way,
      corner[2] + out[2] * way,
      corner[3],
      corner[4],
      corner[5],
      corner[6],
      corner[7],
      corner[8],
    ];
  });
  // (folded along the diagonal between the two corners let down)
  triangles.add(a, b, d, region);
  triangles.add(b, c, d, region);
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
// (the inner sprigs are placed by a stream of their own, so that the shapes made before there
// were any, and after them in the same stream, stay as they were)
const innerStreams = createRandomStreams(564738291);

const darkened = (shade: Shade, by: number): Shade =>
  typeof shade === 'number' ? shade * by : [shade[0] * by, shade[1] * by, shade[2] * by];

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
 * A sprig as a standing cup: its card's middle where its twig ends and its four sides folded up
 * round that, so far that a leaf lying along the middle of a side stands at `steepness` and is
 * as long as it was on the flat card.
 */
function addStandingCup(
  triangles: Triangles,
  sprig: Sprig,
  steepness: number,
  region: AtlasRegion | undefined,
  sinksUnder?: LeafMass['cupSinksUnder'],
): void {
  const { size, shade } = sprig;
  const [px, py, pz] = sprig.centre;
  const [u0, v0] = sprig.cell;
  const [ax, ay, az] = sprig.across;
  const [ex, ey, ez] = sprig.along;
  const ox = ay * ez - az * ey;
  const oy = az * ex - ax * ez;
  const oz = ax * ey - ay * ex;
  const out = Math.cos(steepness) * size;
  const up = Math.sin(steepness) * size;
  const corner = (across: -1 | 1, along: -1 | 1, smaller = 1, flatter = 1): Corner => [
    px + ((ax * across + ex * along) * out + ox * up * flatter) * smaller,
    py + ((ay * across + ey * along) * out + oy * up * flatter) * smaller,
    pz + ((az * across + ez * along) * out + oz * up * flatter) * smaller,
    u0 + (across + 1) * 0.25,
    v0 + (along + 1) * 0.25,
    sprig.litAs[0] - (ax * across + ex * along) * CUP_LIGHT_LEANS,
    sprig.litAs[1] - (ay * across + ey * along) * CUP_LIGHT_LEANS,
    sprig.litAs[2] - (az * across + ez * along) * CUP_LIGHT_LEANS,
    shade,
  ];
  const middle: Corner = [px, py, pz, u0 + 0.25, v0 + 0.25, ...sprig.litAs, shade];
  const corners = [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)];
  if (sinksUnder === undefined) {
    for (let from = 0; from < 4; from++) {
      triangles.add(middle, corners[from], corners[(from + 1) % 4], region);
    }
    return;
  }
  const { smaller, flatter } = sinksUnder;
  const drawnIn = [
    corner(-1, -1, smaller, flatter),
    corner(1, -1, smaller, flatter),
    corner(1, 1, smaller, flatter),
    corner(-1, 1, smaller, flatter),
  ];
  const whole = (at: Corner): Shut => [at[0], at[1], at[2], at[5], at[6], at[7]];
  for (let from = 0; from < 4; from++) {
    const to = (from + 1) % 4;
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
  { full, simpler, closeUp }: ShapeLevels,
  random: Random,
  mass: LeafMass,
  region: AtlasRegion | undefined,
): SprigPlace[] {
  const places: SprigPlace[] = [];
  for (let i = 0; i < mass.sprigs; i++) {
    const sprig = placeSprig(random, mass, i);
    const [ax, ay, az] = sprig.across;
    const [ex, ey, ez] = sprig.along;
    places.push({
      centre: sprig.centre,
      faces: [ay * ez - az * ey, az * ex - ax * ez, ax * ey - ay * ex],
      size: sprig.size,
      across: sprig.across,
      picture: Math.round(sprig.cell[0] * 2) + 2 * (1 - Math.round(sprig.cell[1] * 2)),
    });
    const { cupped } = mass;
    if (cupped === undefined) addSprigCard(full, sprig, sprig.size, region);
    else addStandingCup(full, sprig, cupped, region);
    if (cupped === undefined) {
      if (i % SIMPLER.every === 0)
        addFoldedCard(simpler, sprig, sprig.size * SIMPLER.larger, SIMPLER.folds, region);
    } else if (i % SIMPLER_CUPS.every === 0) {
      const shaded = { ...sprig, shade: darkened(sprig.shade, SIMPLER_CUPS.shade) };
      addFoldedCard(simpler, shaded, sprig.size * SIMPLER_CUPS.larger, SIMPLER_CUPS.folds, region);
    }
    if (closeUp !== null) {
      // (a standing cup is the same close up; a card that is no cup, carried by its own wood,
      // stays a card; any other opens into a cup as the eye nears)
      if (cupped !== undefined) addStandingCup(closeUp, sprig, cupped, region, mass.cupSinksUnder);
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
      const dark = { ...sprig, shade: darkened(sprig.shade, shade) };
      addSprigCard(full, dark, sprig.size * larger, region);
      if (closeUp !== null) addSprigCard(closeUp, dark, sprig.size * larger, region);
    }
  }
  if (closeUp === null || mass.hasNoSecondLayer === true) return places;
  const inner: LeafMass = {
    ...mass,
    radii: [rx * INNER_SPRIGS.radii, ry * INNER_SPRIGS.radii, rz * INNER_SPRIGS.radii],
    sprigs: Math.round(mass.sprigs * INNER_SPRIGS.share),
  };
  const placedBy = innerStreams(`${mass.centre.join()} ${mass.sprigs}`);
  for (let i = 0; i < inner.sprigs; i++) {
    // (flat cards: what is behind the outer leaves is not seen from the side)
    const sprig = placeSprig(placedBy, inner, i);
    addCardThatOpens(
      closeUp,
      { ...sprig, shade: darkened(sprig.shade, INNER_SPRIGS.shade) },
      region,
    );
  }
  return places;
}
