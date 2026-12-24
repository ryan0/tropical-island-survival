import { clamp, FULL_TURN, mix, smoothstep } from '../../core/maths';
import { within, type Random, type Range } from '../../core/random';
import type { Point } from '../landmarks';
import { valueNoise } from '../rocks/rock-noise';
import { reefConfig, type CoralKind } from './reef-config';
import type { CoralPlacer, ReefZones, TopCoralKind } from './reef-layout';

// The reef's cover: the corals that grow straight on its high ground, all round the atoll. From
// the air a real reef is no set of things but a mottling: patches of every size with ragged edges
// that run into one another, one kind leading here and another there and shading over between,
// great colonies and small ones side by side, and stragglers out over the bare rock.
// (reference-photos: coral, maldives-kudahuvadhoo; sea-floor, lizard-island; under-water,
// baker-island-reef-slope. It stood in stands before, each a disc of one kind and one size laid
// by an even spiral: from 5 to 60 m up those were heaps of round pebbles with bare floor between.)
//
// Three patterns say how it lies: how richly coral grows at a place, which kinds do best there,
// and which colour of each. The corals are laid largest first, each where there is still room.

const { cover } = reefConfig;

/** A pattern of soft patches, 0 to 1, about this many metres from one to the next. */
function patches(x: number, z: number, across: number, seed: number): number {
  return valueNoise(x / across + 31.7, seed * 0.37, z / across - 12.3, seed);
}

/** How richly coral grows at a place, 0 to 1, by its patterns alone: broad patches with ragged edges. */
function richness(x: number, z: number, [from, to]: Range = cover.grows): number {
  // (the place is moved about first, so that no patch is round)
  const { broad, ragged, fine } = cover.patches;
  const atX = x + 3.4 * (patches(x, z, ragged, 3) - 0.5);
  const atZ = z + 3.4 * (patches(x, z, ragged, 4) - 0.5);
  const pattern =
    0.44 * patches(atX, atZ, broad, 1) +
    0.34 * patches(atX, atZ, ragged, 2) +
    0.22 * patches(x, z, fine, 5);
  return smoothstep(from, to, pattern);
}

/** On the ocean's reef coral this thin (0 to 1) is none. */
const GROWS_FROM = 0.02;

/** Below these depths the swell is felt less, and then not at all, and the kinds of the lee grow. */
const SWELL_FELT_TO = { fades: -4, gone: -9 };

/** Tables and staghorn stand where the floor lies this deep (m): none above the first, all below the second. */
const TALL_KINDS_IN = { from: -1.7, to: -3.2 };

/** The kinds that lead somewhere, with their shares in the lee and where the swell arrives. */
const LEADING: readonly (readonly [TopCoralKind, number, number])[] = [
  ['brain', 0.34, 0.2],
  ['stag', 0.2, 0.05],
  ['table', 0.24, 0.17],
  ['bush', 0.14, 0.34],
  ['knob', 0.08, 0.24],
];

/** A coral for a place: any kind may grow anywhere, but where a kind does well it leads. */
function pickKind(
  random: Random,
  { x, z }: Point,
  floor: number,
  exposure: number,
  allowed: (kind: TopCoralKind) => boolean,
): TopCoralKind {
  const { kindsPatch, kindsLead } = cover;
  const weights = LEADING.map(([kind, inLee, inSwell], index) => {
    if (!allowed(kind)) return 0;
    // (tables and staghorn want water over them: on the shallow flat they are few)
    const suits =
      kind === 'table' || kind === 'stag'
        ? smoothstep(TALL_KINDS_IN.from, TALL_KINDS_IN.to, floor)
        : 1;
    const doesWell = patches(x, z, kindsPatch, 11 + index) - 0.5;
    return suits * mix(inLee, inSwell, exposure) * Math.exp(kindsLead * doesWell);
  });
  let left = random() * weights.reduce((sum, weight) => sum + weight, 0);
  for (const [index, weight] of weights.entries()) {
    left -= weight;
    if (left <= 0) return LEADING[index][0];
  }
  return 'bush';
}

/** Which of a kind's tints a coral has: mostly the one that leads there. */
function pickTint(random: Random, { x, z }: Point, seed: number): number {
  const leads = Math.floor(patches(x, z, cover.kindsPatch * 0.8, 20 + seed) * 12);
  return random() < cover.tintLeads ? leads : Math.floor(random() * 1000);
}

interface Room {
  isFree(place: Point, radius: number): boolean;
  take(place: Point, radius: number): void;
}

/** What has been laid so far, by the square of the map each middle is in, to ask it for room. */
function createRoom(): Room {
  const SQUARE = 3;
  const taken = new Map<string, { x: number; z: number; radius: number }[]>();
  const squareOf = (value: number) => Math.floor(value / SQUARE);
  return {
    isFree({ x, z }, radius) {
      for (let column = squareOf(x) - 1; column <= squareOf(x) + 1; column++) {
        for (let row = squareOf(z) - 1; row <= squareOf(z) + 1; row++) {
          for (const other of taken.get(`${column},${row}`) ?? []) {
            const apart = (radius + other.radius) * cover.crowding;
            if ((x - other.x) ** 2 + (z - other.z) ** 2 < apart * apart) return false;
          }
        }
      }
      return true;
    },
    take({ x, z }, radius) {
      const key = `${squareOf(x)},${squareOf(z)}`;
      const here = taken.get(key);
      if (here === undefined) taken.set(key, [{ x, z, radius }]);
      else here.push({ x, z, radius });
    },
  };
}

interface Square extends Point {
  /** How hard the sea beats on it. */
  exposure: number;
  /** Whether it is of the lagoon and not of the ocean's reef. */
  isLagoon: boolean;
}

/** The patterns the cover is laid by, for the ground to be painted with (reef-map.ts). */
export interface CoverPattern {
  /** The squares of the map with any cover, by the corner nearest north-west, and how wide each is. */
  squares: readonly (Point & { isLagoon: boolean })[];
  side: number;
  /** How thickly coral grows at a place in one of them, and how pale it is, each 0 to 1. */
  thickness: (x: number, z: number, isLagoon: boolean) => number;
  tone: (x: number, z: number) => number;
}

/** The squares of the map whose floor lies at a depth coral grows at. */
function findSquares(placer: CoralPlacer, zones: ReefZones): Square[] {
  const { square, shallowest, deepest } = cover;
  const { reach } = reefConfig.roundTheAtoll;
  const squares: Square[] = [];
  for (let x = -reach; x < reach; x += square) {
    for (let z = -reach; z < reach; z += square) {
      const middle = { x: x + square / 2, z: z + square / 2 };
      const floor = placer.groundHeight(middle.x, middle.z);
      if (floor > shallowest + 1 || floor < deepest - 2) continue;
      const swell = smoothstep(SWELL_FELT_TO.gone, SWELL_FELT_TO.fades, floor);
      const isLagoon = zones.alongTheReef(middle.x, middle.z) < 0;
      const exposure = isLagoon ? 0 : zones.seaExposure(Math.atan2(middle.z, middle.x)) * swell;
      squares.push({ x, z, exposure, isLagoon });
    }
  }
  return squares;
}

/** One kind of coral goes by one model over a patch of ground this wide: each model is a draw of its own. */
const ONE_MODEL_OVER = 24;
const modelAt = ({ x, z }: Point): number =>
  Math.abs(Math.floor(x / ONE_MODEL_OVER) * 7 + Math.floor(z / ONE_MODEL_OVER) * 13);

interface Layer {
  /** How many are tried for in a square metre of the richest ground. */
  tries: number;
  sizes: Partial<Record<TopCoralKind, Range>>;
}

type LayOne = (place: Point, floor: number, exposure: number) => void;

/** Lays the reef's cover: the great colonies first, then the middling, then the small between and beyond them. */
export function layCover(placer: CoralPlacer, zones: ReefZones): CoverPattern {
  const { random, groundHeight, floor: seaFloor } = placer;
  const { square, shallowest, deepest, small } = cover;
  const layers: readonly Layer[] = cover.layers;
  const squares = findSquares(placer, zones);
  const room = createRoom();

  /** How thickly coral grows at a place, 0 to 1: nothing on sand, too shallow or too deep. */
  function growsAt(place: Point, pattern: number, floor: number, isLagoon: boolean): number {
    if (floor > shallowest || floor < deepest) return 0;
    const inDepth =
      smoothstep(shallowest, shallowest - 0.8, floor) * smoothstep(deepest, deepest + 5, floor);
    const rich = pattern * inDepth;
    // (In the lagoon it stands in patches of its own on the sand, which take rock with them.)
    if (isLagoon) return rich;
    if (rich <= GROWS_FROM) return 0;
    // (and out over the edge of the high ground, here further and there less)
    const onRock = zones.reefHighGround(place.x, place.z);
    return rich * smoothstep(cover.rockFrom[0], cover.rockFrom[1], onRock + 0.3 * (random() - 0.5));
  }

  function lay(tries: number, thickly: (grows: number) => number, layOne: LayOne): void {
    const inSquare = tries * square * square;
    for (const { x, z, exposure, isLagoon } of squares) {
      const count = Math.floor(inSquare + random());
      for (let tried = 0; tried < count; tried++) {
        const place = { x: x + random() * square, z: z + random() * square };
        const wanted = random();
        // (the pattern first: where it says nothing grows, the floor's height need not be worked out)
        const pattern = richness(place.x, place.z, isLagoon ? cover.growsInLagoon : cover.grows);
        if (pattern <= (isLagoon ? 0 : GROWS_FROM)) continue;
        const floor = groundHeight(place.x, place.z);
        if (wanted < thickly(growsAt(place, pattern, floor, isLagoon)))
          layOne(place, floor, exposure);
      }
    }
  }

  function put(
    kind: CoralKind,
    place: Point,
    {
      floor,
      size,
      tint,
      raised = 0,
    }: { floor: number; size: number; tint: number; raised?: number },
  ): void {
    const radius = size * 0.5;
    if (!room.isFree(place, radius)) return;
    room.take(place, radius);
    const bearing = random() * FULL_TURN;
    const { highestTop, flattest } = cover;
    // (where the water is shallow a coral grows out and not up, as low as it must be)
    const mostSquash = (highestTop - floor - raised) / (reefConfig.kinds[kind].tall * size);
    const squash = Math.max(flattest, Math.min(within(random, cover.squash), mostSquash));
    const y = floor - 0.04 + raised;
    const coral = { ...place, y, raised, size, bearing, squash, tint, highestTop };
    placer.put(kind, coral, seaFloor, modelAt(place));
  }

  for (const { tries, sizes } of layers) {
    lay(
      tries,
      (grows) => grows,
      (place, floor, exposure) => {
        const kind = pickKind(random, place, floor, exposure, (each) => sizes[each] !== undefined);
        const range = sizes[kind];
        if (range === undefined) return;
        // (more small than great, of any kind)
        const size = mix(range[0], range[1], random() * random());
        const raised = kind === 'table' ? cover.tablesRaised * random() * random() : 0;
        const which = LEADING.findIndex(([each]) => each === kind);
        put(kind, place, { floor, size, tint: pickTint(random, place, which), raised });
      },
    );
  }
  // The small ones grow between the others, and thinly out beyond them over the bare rock.
  lay(
    small.tries,
    (grows) => clamp(grows * 0.8 + small.beyond * Math.min(1, grows * 12), 0, 1),
    (place, floor) => {
      const pick = random();
      const kind = pick < small.clams ? 'clam' : pick < 0.62 ? 'smallKnob' : 'smallBrain';
      const size = mix(small.sizes[0], small.sizes[1], random() * random());
      put(kind, place, { floor, size, tint: pickTint(random, place, 7) });
    },
  );

  return {
    squares,
    side: square,
    thickness: (x, z, isLagoon) => richness(x, z, isLagoon ? cover.growsInLagoon : cover.grows),
    tone: (x, z) => patches(x, z, cover.kindsPatch * 0.6, 40),
  };
}
