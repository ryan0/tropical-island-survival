import { FULL_TURN, mix, smoothstep } from '../../core/maths';
import { within, type Random, type Range } from '../../core/random';
import type { HeightOverTriangles } from '../height-over-triangles';
import type { GroundHeight, Landmarks, Point } from '../landmarks';
import type { IsInRock } from '../rocks/rocks';
import { reefConfig, type CoralKind } from './reef-config';
import { standCoral, type Foot, type StandingHeight } from './reef-footing';

// Where the reef's corals go. Coral heads - mounds of old reef rock, "bommies" - stand in patches
// on the sandy floor 1.3-7 m down, each packed with corals, with rubble round its foot and smaller
// corals on the sand about it. On the reef slopes, deeper down, corals grow straight on the floor.
// Everything takes its numbers from the layout's one stream in turn, so changing what one coral
// draws moves every coral placed after it.

/** A coral head. */
export interface CoralHead {
  x: number;
  z: number;
  /** The height of the sea floor under it. */
  floor: number;
  radius: number;
  /** How high it stands above the floor. */
  height: number;
}

/** Where one coral, head or lump of rubble goes. */
export interface PlacedCoral {
  x: number;
  y: number;
  z: number;
  size: number;
  /** How far it leans from upright, with the slope of what it grows on. */
  tilt: number;
  /** The direction it leans in; a head is turned to it. */
  bearing: number;
  /** How much lower than its width it is. */
  squash: number;
  /** Which of its kind's tints it has (any whole number), where that is not by its own chance. */
  tint?: number;
}

/** A coral as it is offered a place, before it is stood there (reef-footing.ts). */
interface OfferedCoral {
  x: number;
  /** About how high its foot is: enough to say whether it fits under the surface. */
  y: number;
  z: number;
  size: number;
  /** The direction of the little it leans of its own. */
  bearing: number;
  squash: number;
  /** How high its foot is held above what it stands on. */
  raised?: number;
  tint?: number;
}

export interface ReefLayout {
  heads: CoralHead[];
  /** For each kind, the corals of each of its models: `corals[kind][model]`. */
  corals: Record<CoralKind, PlacedCoral[][]>;
  /**
   * How many of each model's corals, from the first, belong to the reef off home: the rest stand
   * round the atoll, and are turned and tinted from a stream of their own.
   */
  offHome: Record<CoralKind, number[]>;
  /** The same for all that is no part of a stand: the stands were laid last. */
  beforeStands: Record<CoralKind, number[]>;
}

/** What the layout asks of the reef's shape, all round the atoll (island-shape.ts). */
export interface ReefZones {
  /** How hard the sea beats on the reef in a direction: 0 round the north, 1 round the south. */
  seaExposure: (direction: number) => number;
  /** 1 on the floor of one of the gardens' deep basins, 0 outside. */
  gardenBasin: (x: number, z: number) => number;
  /** 1 on a flat-topped head of the strip behind the crest, 0 off one. */
  headBehindCrest: (x: number, z: number) => number;
  /** 1 on the reef's high ground, where coral grows; 0 on its sand. */
  reefHighGround: (x: number, z: number) => number;
  /** How far along the reef's zones a spot lies, from the ocean beach outwards (metres). */
  alongTheReef: (x: number, z: number) => number;
}

export interface ReefLayoutDependencies {
  /** The layout's own stream, for the reef off home. */
  random: Random;
  /** A stream of its own for the reef round the rest of the atoll, so that it moves nothing off home. */
  randomRoundAtoll: Random;
  /** And one for the stands. */
  randomOfStands: Random;
  groundHeight: GroundHeight;
  /** The height of the ground as it is drawn, where that is: what corals on the floor stand on. */
  groundAsDrawn: HeightOverTriangles;
  /** The same of each of the heads' models at size 1, and the foot of each model of every other kind. */
  headSkins: readonly HeightOverTriangles[];
  feet: Record<CoralKind, readonly Foot[]>;
  isInRock: IsInRock;
  landmarks: Landmarks;
  zones: ReefZones;
}

/** Places corals, keeping only those that fit under the surface and clear of the rocks. */
interface CoralPlacer {
  random: Random;
  groundHeight: GroundHeight;
  isInRock: IsInRock;
  /** The floor, to stand corals on. */
  floor: StandingHeight;
  /**
   * Stands a coral on the floor or on a head. One that would reach too near the surface is made
   * smaller, and left out if then too small, or if it can stand nowhere near without part of its
   * foot hanging. It is one of its kind's models by chance, unless `modelRoll` (any whole number)
   * picks it.
   */
  put(kind: CoralKind, coral: OfferedCoral, on: StandingHeight, modelRoll?: number): void;
  /** Puts a head on the floor under its middle. */
  putHead(head: CoralHead, bearing: number): void;
  /** The height of a head's skin over a place, as it is drawn; -Infinity beside it. */
  skinOf(head: CoralHead): StandingHeight;
  corals: ReefLayout['corals'];
}

type TopCoralKind = 'bush' | 'table' | 'brain' | 'knob' | 'stag';

/** A head's rock is sunk this share of its height into the floor, so that it grows out of it. */
const SUNK_SHARE = 0.12;
/** The rock stands this many times the head's height above its sunken foot: the part sunk, too. */
export const HEAD_ROCK_HEIGHT = 1.12;

const HEAD_SEARCH = { tries: 60000, most: 70, reachFromHome: reefConfig.headsWithin };
const HEAD_FLOOR = { shallowest: -1.3, deepest: -7 };
/** Heads keep this far clear of rocks, and of the water along the pier. */
const HEAD_CLEAR_OF_ROCKS = 1.5;
const PIER_CLEARANCE = { toEachSide: 8, alongBeyondLength: 10 };
/** A head lower than this is not made. */
const LOWEST_HEAD = 0.4;
/** Neighbouring heads may crowd each other, but no closer than this share of their radii. */
const CROWDING = 0.9;

/** How far out from a head's middle, in radii, its flat top gives way to its sides. */
const SIDES_FROM = 0.8;
const TOP_CORAL_SIZES: Record<TopCoralKind, Range> = {
  table: [0.7, 1.7],
  stag: [0.6, 1.1],
  brain: [0.6, 1.9],
  bush: [0.6, 1.3],
  knob: [0.6, 1.2],
};
/** Corals grow on the sand about a head only where it is at least this deep. */
const SAND_CORALS_SHALLOWEST = -1;

const SLOPES = { tries: 60000, corals: 900, reachFromHome: 160, shallowest: -2.5, deepest: -8 };

/** Every coral kept is this far clear of the rocks. */
const CORAL_CLEAR_OF_ROCKS = 0.2;

function noCorals(): ReefLayout['corals'] {
  const models = (kind: CoralKind): PlacedCoral[][] =>
    Array.from({ length: reefConfig.kinds[kind].shapes }, () => []);
  return {
    head: models('head'),
    rubble: models('rubble'),
    brain: models('brain'),
    bush: models('bush'),
    stag: models('stag'),
    table: models('table'),
    knob: models('knob'),
    smallKnob: models('smallKnob'),
    smallBrain: models('smallBrain'),
    clam: models('clam'),
  };
}

function createCoralPlacer(
  { groundHeight, groundAsDrawn, isInRock, headSkins, feet, zones }: ReefLayoutDependencies,
  random: Random,
  corals: ReefLayout['corals'],
): CoralPlacer {
  const { smallestSize } = reefConfig;
  const { behindCrest, amongWaves, wavesFrom } = reefConfig.highestTop;
  const highestTopAt = (x: number, z: number) =>
    mix(behindCrest, amongWaves, smoothstep(wavesFrom[0], wavesFrom[1], zones.alongTheReef(x, z)));
  // (kept here and not with the heads, which the reef fish hold on to: with them they would hold
  // on to every triangle of the ground)
  const skins = new Map<CoralHead, StandingHeight>();

  function put(kind: CoralKind, coral: OfferedCoral, on: StandingHeight, modelRoll?: number): void {
    const { shapes, tall, leansTo } = reefConfig.kinds[kind];
    const { x, y, z, bearing, squash, raised = 0, tint } = coral;
    const highestTop = highestTopAt(x, z);
    let size = coral.size;
    if (y + tall * size * squash > highestTop) size = (highestTop - y) / (tall * squash);
    if (size < smallestSize || isInRock(x, z, CORAL_CLEAR_OF_ROCKS)) return;
    const model = modelRoll === undefined ? Math.floor(random() * shapes) : modelRoll % shapes;
    const foot = feet[kind][model];
    const stance = standCoral(
      { x, z, size, squash, raised, bearing, foot, tall, leansTo, highestTop },
      on,
    );
    if (stance !== null) corals[kind][model].push({ ...stance, squash, tint });
  }

  function putHead(head: CoralHead, bearing: number): void {
    const { x, z, radius } = head;
    const y = bottomOfHead(head);
    const rockHeight = head.height * HEAD_ROCK_HEIGHT;
    const model = Math.floor(random() * headSkins.length);
    corals.head[model].push({
      x,
      y,
      z,
      size: radius,
      tilt: 0,
      bearing,
      squash: rockHeight / radius,
    });
    // (a place is turned back to lie as it does on the model)
    const [cos, sin] = [Math.cos(bearing) / radius, Math.sin(bearing) / radius];
    const skinOfModel = headSkins[model];
    skins.set(head, (atX, atZ) => {
      const across = atX - x;
      const along = atZ - z;
      return y + rockHeight * skinOfModel(across * cos - along * sin, across * sin + along * cos);
    });
  }

  function skinOf(head: CoralHead): StandingHeight {
    const skin = skins.get(head);
    if (skin === undefined) throw new Error('a coral head that was never put on the floor');
    return skin;
  }

  // (the deep floor beyond the reef is one great square, and no part of the ground's triangles)
  const floor: StandingHeight = (x, z) => {
    const drawn = groundAsDrawn(x, z);
    return drawn === -Infinity ? groundHeight(x, z) : drawn;
  };

  return { random, groundHeight, isInRock, floor, put, putHead, skinOf, corals };
}

/** The height of a head's foot, sunk a little into the sea floor. */
export function bottomOfHead(head: CoralHead): number {
  return head.floor - SUNK_SHARE * head.height;
}

/** The height of a head's top `radiiOut` radii from its middle: nearly flat, falling at the rim. */
function topOfHead(head: CoralHead, radiiOut: number): number {
  const profile = Math.pow(Math.max(0, 1 - Math.pow(radiiOut, 3.5)), 0.5);
  return bottomOfHead(head) + 1.03 * head.height * profile;
}

/** A point `radiiOut` radii from a head's middle, towards `towards`. */
function aroundHead(head: CoralHead, towards: number, radiiOut: number): Point {
  return {
    x: head.x + Math.cos(towards) * radiiOut * head.radius,
    z: head.z + Math.sin(towards) * radiiOut * head.radius,
  };
}

/** A head is no true circle: a place that misses its rock is moved in by so many radii at a time until it does not. */
const MOVED_IN_BY = 0.03;

/** A place on a head's rock, `radiiOut` radii from its middle or as far out towards there as the rock goes. */
function onHead(head: CoralHead, skin: StandingHeight, towards: number, radiiOut: number): Point {
  let place = aroundHead(head, towards, radiiOut);
  for (let out = radiiOut; out > 0 && skin(place.x, place.z) < head.floor; out -= MOVED_IN_BY) {
    place = aroundHead(head, towards, out);
  }
  return place;
}

/** What the corals of a head stand on: its rock, and the floor it stands on. */
function topAt(placer: CoralPlacer, skin: StandingHeight): StandingHeight {
  return (x, z) => Math.max(placer.floor(x, z), skin(x, z));
}

function headPatches(x: number, z: number): number {
  return (
    Math.sin(x * 0.11 + 1.7 * Math.sin(z * 0.07)) *
    Math.sin(z * 0.13 + 1.2 * Math.sin(x * 0.09) + 1)
  );
}

function slopePatches(x: number, z: number): number {
  return (
    Math.sin(x * 0.045 + 1.3 * Math.sin(z * 0.05)) *
    Math.sin(z * 0.04 + 1.6 * Math.sin(x * 0.035) + 2)
  );
}

function isAlongThePier(pier: Landmarks['pier'], x: number, z: number): boolean {
  return (
    Math.abs(x - pier.x) < PIER_CLEARANCE.toEachSide &&
    Math.abs(z - pier.z0) < pier.length + PIER_CLEARANCE.alongBeyondLength
  );
}

/**
 * The coral heads: in patches, clear of the pier. Where the water is shallow enough they grow up
 * to just under the surface, as wide flat platforms; in deeper water they are lower mounds.
 */
function findHeads(placer: CoralPlacer, landmarks: Landmarks): CoralHead[] {
  const { random, groundHeight, isInRock } = placer;
  const { home, pier } = landmarks;
  const heads: CoralHead[] = [];
  for (let tries = 0; tries < HEAD_SEARCH.tries && heads.length < HEAD_SEARCH.most; tries++) {
    const x = home.x + (random() * 2 - 1) * HEAD_SEARCH.reachFromHome;
    const z = home.z + (random() * 2 - 1) * HEAD_SEARCH.reachFromHome;
    const floor = groundHeight(x, z);
    if (floor > HEAD_FLOOR.shallowest || floor < HEAD_FLOOR.deepest) continue;
    // A random threshold, so that the patches have ragged edges.
    if (headPatches(x, z) < 0.1 + random() * 0.3) continue;
    if (isInRock(x, z, HEAD_CLEAR_OF_ROCKS) || isAlongThePier(pier, x, z)) continue;

    // Most are small, a few wide; each reaches to about 0.7-1 m under the surface, unless that
    // would make it too tall for its width.
    const radius = 1.4 + random() * random() * 5.5;
    const height = Math.min(-floor - 0.72 - 0.3 * random(), 1.2 + radius * 0.6);
    if (height <= LOWEST_HEAD) continue;
    const crowds = (other: CoralHead) =>
      Math.hypot(x - other.x, z - other.z) < (radius + other.radius) * CROWDING;
    if (heads.some(crowds)) continue;

    const head: CoralHead = { x, z, floor, radius, height };
    heads.push(head);
    placer.putHead(head, random() * FULL_TURN);
  }
  return heads;
}

/** Bushes, tables and lobed mounds on top; mounds and knobs down the sides. */
function pickCoralOnTop(random: Random, radiiOut: number): TopCoralKind {
  const pick = random();
  if (radiiOut < SIDES_FROM) {
    if (pick < 0.36) return 'bush';
    if (pick < 0.56) return 'table';
    if (pick < 0.8) return 'brain';
    return pick < 0.93 ? 'knob' : 'stag';
  }
  if (pick < 0.5) return 'brain';
  return pick < 0.75 ? 'bush' : 'knob';
}

function layCoralsOnTop(placer: CoralPlacer, head: CoralHead, count: number): void {
  const { random } = placer;
  const skin = placer.skinOf(head);
  const top = topAt(placer, skin);
  // Small heads carry smaller corals.
  const scale = Math.min(1, 0.5 + head.radius * 0.2);
  for (let i = 0; i < count; i++) {
    const towards = random() * FULL_TURN;
    const radiiOut = Math.sqrt(random()) * 1.04;
    const kind = pickCoralOnTop(random, radiiOut);
    const size = within(random, TOP_CORAL_SIZES[kind]) * scale;
    const y = topOfHead(head, radiiOut) - 0.06;
    const place = onHead(head, skin, towards, radiiOut);
    placer.put(kind, { ...place, y, size, bearing: towards, squash: 1 }, top);
  }
}

/** Between the corals on a head, a carpet of small ones, so that little bare rock shows. */
function layCarpet(placer: CoralPlacer, head: CoralHead, share = 1): void {
  const { random } = placer;
  const skin = placer.skinOf(head);
  const top = topAt(placer, skin);
  const count = head.radius * head.radius * 2.6 * share;
  for (let i = 0; i < count; i++) {
    const towards = random() * FULL_TURN;
    const radiiOut = Math.sqrt(random());
    const kind = random() < 0.5 ? 'smallKnob' : random() < 0.7 ? 'smallBrain' : 'bush';
    const size = 0.3 + random() * 0.35;
    const y = topOfHead(head, radiiOut) - 0.05;
    const place = onHead(head, skin, towards, radiiOut);
    placer.put(kind, { ...place, y, size, bearing: towards, squash: 1 }, top);
  }
}

/** Broken rock round the foot of a head, half sunk in the sand; most of it close in. */
function layRubble(placer: CoralPlacer, head: CoralHead): void {
  const { random, groundHeight, floor } = placer;
  const count = 5 + head.radius * 5;
  for (let i = 0; i < count; i++) {
    const towards = random() * FULL_TURN;
    const radiiOut = 0.95 + random() * random();
    const { x, z } = aroundHead(head, towards, radiiOut);
    const size = 0.3 + random() * random() * 0.9;
    const bearing = random() * FULL_TURN;
    const squash = 0.6 + random() * 0.4;
    placer.put('rubble', { x, y: groundHeight(x, z) - 0.08, z, size, bearing, squash }, floor);
  }
}

/** A few giant clams set into the top of a head. */
function layClams(placer: CoralPlacer, head: CoralHead): void {
  const { random } = placer;
  const skin = placer.skinOf(head);
  const top = topAt(placer, skin);
  const count = 1 + head.radius * 0.5;
  for (let i = 0; i < count; i++) {
    const towards = random() * FULL_TURN;
    const radiiOut = Math.sqrt(random()) * 0.75;
    const y = topOfHead(head, radiiOut) - 0.12;
    const size = 0.3 + random() * 0.3;
    const place = onHead(head, skin, towards, radiiOut);
    placer.put('clam', { ...place, y, size, bearing: towards, squash: 1 }, top);
  }
}

/** Smaller corals on the sand about a head, about a third as many as on its top. */
function layCoralsOnSand(placer: CoralPlacer, head: CoralHead, coralsOnTop: number): void {
  const { random, groundHeight } = placer;
  const count = coralsOnTop * 0.3;
  for (let i = 0; i < count; i++) {
    const towards = random() * FULL_TURN;
    const radiiOut = 1.1 + random() * 0.9;
    const { x, z } = aroundHead(head, towards, radiiOut);
    const floor = groundHeight(x, z);
    if (floor > SAND_CORALS_SHALLOWEST) continue;
    const kind = random() < 0.45 ? 'brain' : random() < 0.5 ? 'knob' : 'bush';
    const size = 0.4 + random() * 0.6;
    const bearing = random() * FULL_TURN;
    placer.put(kind, { x, y: floor - 0.03, z, size, bearing, squash: 1 }, placer.floor);
  }
}

/**
 * Each head is packed with coral: bushes, tables and lobed mounds on top, mounds and knobs down
 * its sides; then smaller corals on the sand about it.
 */
function coverHead(placer: CoralPlacer, head: CoralHead): void {
  const coralsOnTop = Math.round(6 + head.radius * head.radius * 4.4);
  layCoralsOnTop(placer, head, coralsOnTop);
  layCarpet(placer, head);
  layRubble(placer, head);
  layClams(placer, head);
  layCoralsOnSand(placer, head, coralsOnTop);
}

/** Mostly the simple small knobs and mounds. */
function pickSlopeCoral(random: Random): CoralKind {
  if (random() < 0.5) return 'smallKnob';
  if (random() < 0.6) return 'smallBrain';
  return random() < 0.5 ? 'knob' : 'bush';
}

/**
 * The reef slopes, 2.5-8 m down: knob and lobed corals growing thickly straight on the sea floor,
 * in broad patches. Those offered count towards the number wanted even if they are left out.
 */
function laySlopes(placer: CoralPlacer, home: Point): void {
  const { random, groundHeight } = placer;
  for (let tries = 0, offered = 0; tries < SLOPES.tries && offered < SLOPES.corals; tries++) {
    const x = home.x + (random() * 2 - 1) * SLOPES.reachFromHome;
    const z = home.z + (random() * 2 - 1) * SLOPES.reachFromHome;
    const floor = groundHeight(x, z);
    if (floor > SLOPES.shallowest || floor < SLOPES.deepest) continue;
    if (slopePatches(x, z) < 0.05 + random() * 0.3) continue;
    const kind = pickSlopeCoral(random);
    const size = 0.45 + random() * 0.9;
    const bearing = random() * FULL_TURN;
    placer.put(kind, { x, y: floor - 0.04, z, size, bearing, squash: 1 }, placer.floor);
    offered++;
  }
}

// ---- Round the rest of the atoll ----
//
// The reef off home was laid out first, with the atoll's only coral, and is left as it was. The
// rest goes by what docs/REEF.md says grows where: by how hard the sea beats on a stretch of the
// reef. Where it beats hardest the coral is stout and low, bushes and knobs (stout Acropora,
// cauliflower coral); in the lee it is lobed mounds, staghorn thickets and tables.

const { roundTheAtoll } = reefConfig;
/** A basin's heads stand in clusters: a place is taken only where this pattern is above the level. */
const BASIN_HEADS_ABOVE = -0.15;
/** A place counts as a basin's floor, a strip head's top or high ground from this much of it. */
const WELL_INSIDE = 0.8;

/** Whether a place lies in the square about home that the first layout searched. */
function isOffHome(home: Point, x: number, z: number, reach: number): boolean {
  return Math.abs(x - home.x) < reach && Math.abs(z - home.z) < reach;
}

/** A coral for the top of a head, by how hard the sea beats there (0 to 1). */
function pickCoralByExposure(random: Random, exposure: number): TopCoralKind {
  const pick = random();
  // (the shares in the lee, and where the swell arrives: each row adds up to 1)
  const shares: [TopCoralKind, number, number][] = [
    ['brain', 0.36, 0.2],
    ['stag', 0.22, 0.03],
    ['table', 0.24, 0.12],
    ['bush', 0.12, 0.4],
    ['knob', 0.06, 0.25],
  ];
  let upTo = 0;
  for (const [kind, inLee, inSwell] of shares) {
    upTo += inLee + (inSwell - inLee) * exposure;
    if (pick < upTo) return kind;
  }
  return 'bush';
}

/**
 * Corals scattered thinly over the ground are of one model of their kind over a patch this many
 * metres across: each model of each kind in each square of the map is a mesh and a draw of its
 * own, and with every model in every square there were two corals to a mesh.
 */
const ONE_MODEL_OVER = 64;

/** A whole number for the patch of ground a place lies in. */
function patchOf(x: number, z: number): number {
  return Math.abs(Math.floor(x / ONE_MODEL_OVER) * 7 + Math.floor(z / ONE_MODEL_OVER) * 13);
}

/** A place somewhere in the square the rest of the atoll's reef is searched over. */
function somewhereRoundAtoll(random: Random): Point {
  return {
    x: (random() * 2 - 1) * roundTheAtoll.reach,
    z: (random() * 2 - 1) * roundTheAtoll.reach,
  };
}

/** Heads on the floors of the gardens' deep basins, in clusters: something to dive to in each. */
function findBasinHeads(placer: CoralPlacer, zones: ReefZones, home: Point): CoralHead[] {
  const { random, groundHeight, isInRock } = placer;
  const { tries, most } = roundTheAtoll.basinHeads;
  const heads: CoralHead[] = [];
  for (let tried = 0; tried < tries && heads.length < most; tried++) {
    const { x, z } = somewhereRoundAtoll(random);
    if (isOffHome(home, x, z, reefConfig.headsWithin)) continue;
    if (zones.gardenBasin(x, z) < WELL_INSIDE) continue;
    if (headPatches(x, z) < BASIN_HEADS_ABOVE + random() * 0.3) continue;

    const floor = groundHeight(x, z);
    if (floor > HEAD_FLOOR.shallowest || floor < HEAD_FLOOR.deepest) continue;
    if (isInRock(x, z, HEAD_CLEAR_OF_ROCKS)) continue;

    const radius = 1.4 + random() * random() * 5.5;
    const height = Math.min(-floor - 0.72 - 0.3 * random(), 1.2 + radius * 0.6);
    if (height <= LOWEST_HEAD) continue;
    const crowds = (other: CoralHead) =>
      Math.hypot(x - other.x, z - other.z) < (radius + other.radius) * CROWDING;
    if (heads.some(crowds)) continue;

    const head: CoralHead = { x, z, floor, radius, height };
    heads.push(head);
    placer.putHead(head, random() * FULL_TURN);
  }
  return heads;
}

/** A basin's head is covered as one off home is, but with the corals of its own side of the atoll. */
function coverBasinHead(placer: CoralPlacer, head: CoralHead, exposure: number): void {
  const { random } = placer;
  const { coverShare } = roundTheAtoll.basinHeads;
  const skin = placer.skinOf(head);
  const top = topAt(placer, skin);
  const coralsOnTop = Math.round((6 + head.radius * head.radius * 4.4) * coverShare);
  const scale = Math.min(1, 0.5 + head.radius * 0.2);
  for (let i = 0; i < coralsOnTop; i++) {
    const towards = random() * FULL_TURN;
    const radiiOut = Math.sqrt(random()) * 1.04;
    const kind = pickCoralByExposure(random, exposure);
    const size = within(random, TOP_CORAL_SIZES[kind]) * scale;
    const y = topOfHead(head, radiiOut) - 0.06;
    const place = onHead(head, skin, towards, radiiOut);
    placer.put(kind, { ...place, y, size, bearing: towards, squash: 1 }, top);
  }
  layCarpet(placer, head, coverShare);
  layRubble(placer, head);
  layClams(placer, head);
}

/**
 * Coral straight on the reef's own ground, wherever `grows` says it does: low and stubby, of
 * the kinds of its side of the atoll, with a giant clam bored in here and there.
 */
function layOnTheGround(
  placer: CoralPlacer,
  zones: ReefZones,
  home: Point,
  search: { tries: number; most: number; shallowest?: number; deepest?: number },
  grows: (x: number, z: number) => number,
): void {
  const { random, groundHeight } = placer;
  for (let tried = 0, offered = 0; tried < search.tries && offered < search.most; tried++) {
    const { x, z } = somewhereRoundAtoll(random);
    if (isOffHome(home, x, z, SLOPES.reachFromHome)) continue;
    if (grows(x, z) < WELL_INSIDE) continue;

    const floor = groundHeight(x, z);
    if (search.shallowest !== undefined && floor > search.shallowest) continue;
    if (search.deepest !== undefined && floor < search.deepest) continue;

    const exposure = zones.seaExposure(Math.atan2(z, x));
    const kind: CoralKind = random() < 0.1 ? 'clam' : pickCoralByExposure(random, exposure);
    const size = kind === 'clam' ? 0.3 + random() * 0.3 : 0.45 + random() * 0.8;
    const bearing = random() * FULL_TURN;
    const coral = { x, y: floor - 0.04, z, size, bearing, squash: 1 };
    placer.put(kind, coral, placer.floor, patchOf(x, z));
    offered++;
  }
}

/** The heads round the rest of the atoll, with all that grows on them and on the reef's own ground. */
function layRoundAtoll(placer: CoralPlacer, zones: ReefZones, home: Point): CoralHead[] {
  const heads = findBasinHeads(placer, zones, home);
  for (const head of heads) {
    coverBasinHead(placer, head, zones.seaExposure(Math.atan2(head.z, head.x)));
  }
  layOnTheGround(placer, zones, home, roundTheAtoll.onStripHeads, zones.headBehindCrest);
  layOnTheGround(placer, zones, home, roundTheAtoll.onHighGround, zones.reefHighGround);
  return heads;
}

// ---- Stands ----
//
// Where coral does well it covers the rock, in stands: some paces of one kind and one colour (a
// stand of Acropora is mostly one coral, broken and grown again), packed until they touch, tables
// one over another, with small corals in the gaps. Between stands the rock is as it was.
// (reference-photos/coral, table-acropora-field-fagatele-bay; under-water,
// palmyra-coral-field-fading-to-blue-green. Scattered one by one, a thousand corals round the
// whole atoll left its slopes bare.)

interface Stand {
  x: number;
  z: number;
  radius: number;
}

/** How large a stand's corals are, how far apart, and how much higher than the last some stand, by kind. */
const IN_A_STAND: Record<TopCoralKind, { sizes: Range; apart: number; tiers: number }> = {
  table: { sizes: [1.1, 2.3], apart: 1.35, tiers: 0.34 },
  stag: { sizes: [0.9, 1.5], apart: 0.85, tiers: 0.05 },
  brain: { sizes: [0.7, 2.3], apart: 1.4, tiers: 0 },
  bush: { sizes: [0.7, 1.3], apart: 0.95, tiers: 0 },
  knob: { sizes: [0.7, 1.3], apart: 0.95, tiers: 0 },
};
/** The share of a stand's places that a small coral of another kind has. */
const SMALL_IN_A_STAND = 0.25;
const GOLDEN_ANGLE = FULL_TURN * 0.381966;
/** Below these depths the swell is felt less, and then not at all, and the kinds of the lee grow. */
const SWELL_FELT_TO = { fades: -4, gone: -9 };

function layStands(placer: CoralPlacer, zones: ReefZones): void {
  const { random, groundHeight, floor: seaFloor } = placer;
  const { tries, most, radii, shallowest, deepest } = reefConfig.stands;
  const stands: Stand[] = [];
  for (let tried = 0; tried < tries && stands.length < most; tried++) {
    const { x, z } = somewhereRoundAtoll(random);
    if (zones.reefHighGround(x, z) < WELL_INSIDE) continue;
    const floor = groundHeight(x, z);
    if (floor > shallowest || floor < deepest) continue;
    const radius = within(random, radii);
    const crowds = (other: Stand) => Math.hypot(x - other.x, z - other.z) < radius + other.radius;
    if (stands.some(crowds)) continue;

    stands.push({ x, z, radius });
    const swell = smoothstep(SWELL_FELT_TO.gone, SWELL_FELT_TO.fades, floor);
    const kind = pickCoralByExposure(random, zones.seaExposure(Math.atan2(z, x)) * swell);
    const tint = Math.floor(random() * 1000);
    const { sizes, apart, tiers } = IN_A_STAND[kind];
    const count = Math.round((radius / apart) ** 2 * 3.2);
    for (let i = 0; i < count; i++) {
      const towards = i * GOLDEN_ANGLE + random() * 0.5;
      const out = radius * Math.sqrt((i + random()) / count);
      const place = { x: x + Math.cos(towards) * out, z: z + Math.sin(towards) * out };
      if (zones.reefHighGround(place.x, place.z) < WELL_INSIDE) continue;
      const foot = { ...place, bearing: random() * FULL_TURN, squash: 1 };
      const y = groundHeight(place.x, place.z) - 0.04;
      const patch = patchOf(x, z);
      if (random() < SMALL_IN_A_STAND) {
        const small = random() < 0.6 ? 'smallKnob' : 'smallBrain';
        placer.put(small, { ...foot, y, size: 0.35 + random() * 0.5 }, seaFloor, patch);
      } else {
        const size = within(random, sizes);
        const raised = tiers * random();
        placer.put(kind, { ...foot, y: y + raised, raised, size, tint }, seaFloor, patch);
      }
    }
  }
}

export function layOutReef(dependencies: ReefLayoutDependencies): ReefLayout {
  const { landmarks, zones } = dependencies;
  const corals = noCorals();
  /** How many of each model there are so far. */
  const countEach = (): Record<CoralKind, number[]> => {
    const counts = Object.entries(corals).map(([kind, models]) => [
      kind,
      models.map((placed) => placed.length),
    ]);
    return Object.fromEntries(counts) as Record<CoralKind, number[]>;
  };
  const placerOffHome = createCoralPlacer(dependencies, dependencies.random, corals);
  const heads = findHeads(placerOffHome, landmarks);
  for (const head of heads) coverHead(placerOffHome, head);
  laySlopes(placerOffHome, landmarks.home);
  const offHome = countEach();

  const elsewhere = createCoralPlacer(dependencies, dependencies.randomRoundAtoll, corals);
  // (after the heads off home: the reef fish take their numbers head by head, in this order)
  heads.push(...layRoundAtoll(elsewhere, zones, landmarks.home));
  const beforeStands = countEach();
  layStands(createCoralPlacer(dependencies, dependencies.randomOfStands, corals), zones);
  return { heads, corals, offHome, beforeStands };
}
