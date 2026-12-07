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
   * Which of the atlas's four sprigs its own are, counted across the picture from its top left:
   * for a kind whose picture holds leaves in some cells and a flower in another. Any of the
   * four if left out.
   */
  sprigCells?: readonly number[];
  /**
   * Close up, each of its lower sprigs stands on a stalk of this thickness from the ground, as
   * the ends of a shrub's branches do where its edge is seen from the side. None if left out.
   */
  stalks?: number;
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
  const depth = 0.72 + 0.36 * random();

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
  const shade =
    (0.5 + 0.5 * Math.min(1, Math.max(0, (y + low) / (1 + low) + 0.15))) *
    (0.62 + 0.5 * depth) *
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

// Close up a sprig is a cup of leaves: its card's middle sunk and its four corners raised, so
// that it has an inside and an outside, and is never the edge of a card.
const CUP_DEPTH = 0.42;
/** How far the light a corner is lit by leans in towards the cup's middle. */
const CUP_LIGHT_LEANS = 0.55;
// Close up there is a second layer of sprigs inside the first, so many for each of the outer
// ones, so much further in and so much darker: what is seen between the outer leaves is leaves.
const INNER_SPRIGS = { share: 0.5, radii: 0.88, shade: 0.62 };
/** Further away, every third sprig is drawn, so much larger. */
const SIMPLER = { every: 3, larger: 1.6 };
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

// A stalk is three-sided, runs to the ground this share of the way in towards the ball's middle,
// and is the brown of a shrub's young wood beside its leaves.
const STALK_SIDES = 3;
const STALK_FOOT_INWARDS = 0.4;
const STALK_SHADE: Triple = [0.42, 0.37, 0.33];
/** Every second sprig this far down the ball or lower stands on a stalk, from 1 at the top to -1. */
const STALKS_BELOW = 0;

function addStalk(
  triangles: Triangles,
  sprig: Sprig,
  mass: LeafMass,
  thickness: number,
  region: AtlasRegion | undefined,
): void {
  const [px, py, pz] = sprig.centre;
  const footX = px + (mass.centre[0] - px) * STALK_FOOT_INWARDS;
  const footZ = pz + (mass.centre[2] - pz) * STALK_FOOT_INWARDS;
  for (let side = 0; side < STALK_SIDES; side++) {
    const a0 = (side / STALK_SIDES) * FULL_TURN;
    const a1 = ((side + 1) / STALK_SIDES) * FULL_TURN;
    const c0 = Math.cos(a0);
    const s0 = Math.sin(a0);
    const c1 = Math.cos(a1);
    const s1 = Math.sin(a1);
    const r = thickness / 2;
    const foot0: Corner = [footX + c0 * r, 0, footZ + s0 * r, 0.1, 0, c0, 0.3, s0, STALK_SHADE];
    const foot1: Corner = [footX + c1 * r, 0, footZ + s1 * r, 0.2, 0, c1, 0.3, s1, STALK_SHADE];
    const top1: Corner = [px + c1 * r, py, pz + s1 * r, 0.2, py, c1, 0.3, s1, STALK_SHADE];
    const top0: Corner = [px + c0 * r, py, pz + s0 * r, 0.1, py, c0, 0.3, s0, STALK_SHADE];
    // (shut, a stalk is a point at its sprig: it is there only close up)
    const gone: Shut = [px, py, pz, 0, 1, 0];
    triangles.addOpening(foot0, foot1, top1, region, gone, gone, gone);
    triangles.addOpening(foot0, top1, top0, region, gone, gone, gone);
  }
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
  barkRegion: AtlasRegion | undefined,
): void {
  for (let i = 0; i < mass.sprigs; i++) {
    const sprig = placeSprig(random, mass, i);
    addSprigCard(full, sprig, sprig.size, region);
    if (i % SIMPLER.every === 0) addSprigCard(simpler, sprig, sprig.size * SIMPLER.larger, region);
    if (closeUp === null) continue;
    addSprigCup(closeUp, sprig, region);
    const downTheBall = 1 - ((i + 0.5) / mass.sprigs) * (1 + mass.reachBelowMiddle);
    if (mass.stalks !== undefined && downTheBall < STALKS_BELOW && i % 2 === 0) {
      addStalk(closeUp, sprig, mass, mass.stalks, barkRegion);
    }
  }
  if (closeUp === null) return;
  const [rx, ry, rz] = mass.radii;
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
}
