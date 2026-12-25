import { clamp, FULL_TURN, lengthOfSides, mix, smoothstep } from '../../core/maths';
import { within, type Random, type Range } from '../../core/random';
import { createKeptBySquare } from '../kept-by-square';
import type { Point } from '../landmarks';
import { pickByShare, squaresOfFloor, tryPlacesIn, type FloorSquare } from '../placing';
import { valueNoise } from '../value-noise';
import { coralKinds, type CoralKind, type GreatCoralKind } from './coral-kinds';
import type { CoralPlacer } from './coral-placer';
import { reefConfig } from './reef-config';
import type { ReefZones } from './reef-layout';

// The reef's cover: the corals that grow straight on its high ground, all round the atoll. From
// the air a real reef is no set of things but a mottling: patches of every size with ragged edges
// that run into one another, one kind leading here and another there and shading over between,
// great colonies and small ones side by side, and stragglers out over the bare rock.
// (reference-photos: coral, maldives-kudahuvadhoo; sea-floor, lizard-island; under-water,
// baker-island-reef-slope. In stands, each a disc of one kind and one size, it was from the air
// heaps of round pebbles with bare floor between.)
//
// Three patterns say how it lies: how richly coral grows at a place, which kinds do best there,
// and which colour of each. The corals are laid largest first, each where there is still room.

const { cover } = reefConfig;
const { shallowest, deepest, sharesBySwell } = cover;

/** A pattern of soft patches, 0 to 1, about this many metres from one to the next. */
function patches(x: number, z: number, across: number, seed: number): number {
  return valueNoise(x / across + 31.7, seed * 0.37, z / across - 12.3, seed);
}

/** How richly coral grows at a place, 0 to 1, by its patterns alone: broad patches with ragged edges. */
function richness(x: number, z: number, isLagoon: boolean): number {
  // (the place is moved about first, so that no patch is round)
  const { broad, ragged, fine } = cover.patches;
  const atX = x + 3.4 * (patches(x, z, ragged, 3) - 0.5);
  const atZ = z + 3.4 * (patches(x, z, ragged, 4) - 0.5);
  const pattern =
    0.44 * patches(atX, atZ, broad, 1) +
    0.34 * patches(atX, atZ, ragged, 2) +
    0.22 * patches(x, z, fine, 5);
  const [from, to] = isLagoon ? cover.growsInLagoon : cover.grows;
  return smoothstep(from, to, pattern);
}

/** On the ocean's reef coral this thin (0 to 1) is none. */
const GROWS_FROM = 0.02;

/** Below these depths the swell is felt less, and then not at all, and the kinds of the lee grow. */
const SWELL_FELT_TO = { fades: -4, gone: -9 };

/** Tables and staghorn stand where the floor lies this deep (m): none above the first, all below the second. */
const TALL_KINDS_IN = { from: -1.7, to: -3.2 };

/** Where on the map a square of the cover lies. */
interface CoverSquare extends FloorSquare {
  /** Whether it is of the lagoon and not of the ocean's reef. */
  isLagoon: boolean;
  /** How hard the sea beats on it. */
  exposure: number;
}

/** The squares of the map whose floor lies at a depth coral grows at. */
function findSquares(placer: CoralPlacer, zones: ReefZones): CoverSquare[] {
  const { reach } = reefConfig;
  // (a floor is no deeper or shallower over a square than so much beside its middle)
  const floors: Range = [deepest - 2, shallowest + 1];
  return squaresOfFloor(placer.groundHeight, reach, cover.square, floors).map((square) => {
    const { middle, floor } = square;
    const isLagoon = zones.alongTheReef(middle.x, middle.z) < 0;
    const swell = smoothstep(SWELL_FELT_TO.gone, SWELL_FELT_TO.fades, floor);
    const exposure = isLagoon ? 0 : zones.seaExposure(Math.atan2(middle.z, middle.x)) * swell;
    return { ...square, isLagoon, exposure };
  });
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

/**
 * How thickly coral grows at a place, 0 to 1: nothing on sand, too shallow or too deep. Where that would not be
 * enough whatever the ground is, it is 0 and the ground is not asked after: most places tried are such.
 */
function thicknessAt(
  random: Random,
  { x, z }: Point,
  pattern: number,
  floor: number,
  isLagoon: boolean,
  { reefHighGround }: ReefZones,
  isEnough: (thickness: number) => boolean,
): number {
  if (floor > shallowest || floor < deepest) return 0;
  const inDepth =
    smoothstep(shallowest, shallowest - 0.8, floor) * smoothstep(deepest, deepest + 5, floor);
  const rich = pattern * inDepth;
  // (In the lagoon it stands in patches of its own on the sand, which take rock with them.)
  if (isLagoon) return rich;
  if (rich <= GROWS_FROM) return 0;
  // (and out over the edge of the high ground, here further and there less)
  const edgeWanders = 0.3 * (random() - 0.5);
  if (!isEnough(rich)) return 0;
  return (
    rich * smoothstep(cover.rockFrom[0], cover.rockFrom[1], reefHighGround(x, z) + edgeWanders)
  );
}

type SizesOfKinds = Partial<Record<GreatCoralKind, Range>>;

/** A coral of one of these kinds for a place: any may grow anywhere, but where a kind does well it leads. */
function pickKind(
  random: Random,
  { x, z }: Point,
  floor: number,
  exposure: number,
  sizes: SizesOfKinds,
): GreatCoralKind {
  const { kindsPatch, kindsLead } = cover;
  const shares = sharesBySwell.map(([kind, inLee, inSwell], index) => {
    if (sizes[kind] === undefined) return [kind, 0] as const;
    // (tables and staghorn want water over them: on the shallow flat they are few)
    const suits =
      kind === 'table' || kind === 'stag'
        ? smoothstep(TALL_KINDS_IN.from, TALL_KINDS_IN.to, floor)
        : 1;
    const doesWell = patches(x, z, kindsPatch, 11 + index) - 0.5;
    return [kind, suits * mix(inLee, inSwell, exposure) * Math.exp(kindsLead * doesWell)] as const;
  });
  return pickByShare(random, shares);
}

/** Which of a kind's tints a coral has: mostly the one that leads there. */
function pickTint(random: Random, { x, z }: Point, seed: number): number {
  const leads = Math.floor(patches(x, z, cover.kindsPatch * 0.8, 20 + seed) * 12);
  return random() < cover.tintLeads ? leads : Math.floor(random() * 1000);
}

/** One kind of coral goes by one model over a patch of ground this wide: each model is a draw of its own. */
const ONE_MODEL_OVER = 24;
const modelAt = ({ x, z }: Point): number =>
  Math.abs(Math.floor(x / ONE_MODEL_OVER) * 7 + Math.floor(z / ONE_MODEL_OVER) * 13);

/** What has been laid so far: how wide each coral is, to ask for room beside it. */
interface Laid extends Point {
  radius: number;
}
/** Wider than any two of them reach towards one another (m). */
const ROOM_ASKED_IN_SQUARES_OF = 3;

/** A coral of the cover, before it is put on the floor. */
interface CoverCoral {
  floor: number;
  size: number;
  tint: number;
  raised?: number;
}

/** Lays the reef's cover: the great colonies first, then the middling, then the small between and beyond them. */
export function layCover(placer: CoralPlacer, zones: ReefZones): CoverPattern {
  const { random, groundHeight } = placer;
  const squares = findSquares(placer, zones);
  const laid = createKeptBySquare<Laid>(ROOM_ASKED_IN_SQUARES_OF);

  function lay(
    triesInASquareMetre: number,
    /** The share kept of those tried where coral grows so thickly: the more, the thicker. */
    kept: (thickness: number) => number,
    layOne: (place: Point, floor: number, exposure: number) => void,
  ): void {
    tryPlacesIn(squares, cover.square, triesInASquareMetre, random, (place, square) => {
      const { isLagoon, exposure } = square;
      const wanted = random();
      const isEnough = (thickness: number) => wanted < kept(thickness);
      // (the pattern first: where it says nothing grows, the floor's height need not be worked out. On the ocean's
      // reef a place draws one more number if its floor is of the right depth, and so the floor must be known.)
      const pattern = richness(place.x, place.z, isLagoon);
      if (isLagoon ? !isEnough(pattern) : pattern <= GROWS_FROM) return;
      const floor = groundHeight(place.x, place.z);
      if (isEnough(thicknessAt(random, place, pattern, floor, isLagoon, zones, isEnough))) {
        layOne(place, floor, exposure);
      }
    });
  }

  function put(kind: CoralKind, place: Point, coral: CoverCoral): void {
    const { x, z } = place;
    const { floor, size, tint, raised = 0 } = coral;
    const radius = size * 0.5;
    const isCrowdedBy = (other: Laid) =>
      lengthOfSides(x - other.x, z - other.z) < (radius + other.radius) * cover.crowding;
    if (laid.someNear(x, z, isCrowdedBy)) return;
    laid.add(x, z, { x, z, radius });

    const bearing = random() * FULL_TURN;
    const { highestTop, flattest } = cover;
    // (where the water is shallow a coral grows out and not up, as low as it must be)
    const mostSquash = (highestTop - floor - raised) / (coralKinds[kind].tall * size);
    const squash = Math.max(flattest, Math.min(within(random, cover.squash), mostSquash));
    const y = floor - 0.04 + raised;
    placer.put(
      kind,
      { x, y, z, raised, size, bearing, squash, tint, highestTop },
      placer.floor,
      modelAt(place),
    );
  }

  for (const { tries, sizes } of cover.layers) {
    lay(
      tries,
      (thickness) => thickness,
      (place, floor, exposure) => {
        const kind = pickKind(random, place, floor, exposure, sizes);
        const range = (sizes as SizesOfKinds)[kind];
        if (range === undefined) return;
        // (more small than great, of any kind)
        const size = mix(range[0], range[1], random() * random());
        const raised = kind === 'table' ? cover.tablesRaised * random() * random() : 0;
        const which = sharesBySwell.findIndex(([each]) => each === kind);
        put(kind, place, { floor, size, tint: pickTint(random, place, which), raised });
      },
    );
  }

  // The small ones grow between the others, and thinly out beyond them over the bare rock.
  const { small } = cover;
  lay(
    small.tries,
    (thickness) => clamp(thickness * 0.8 + small.beyond * Math.min(1, thickness * 12), 0, 1),
    (place, floor) => {
      const pick = random();
      const kind = pick < small.clams ? 'clam' : pick < 0.62 ? 'smallKnob' : 'smallBrain';
      const size = mix(small.sizes[0], small.sizes[1], random() * random());
      put(kind, place, { floor, size, tint: pickTint(random, place, 7) });
    },
  );

  return {
    squares,
    side: cover.square,
    thickness: richness,
    tone: (x, z) => patches(x, z, cover.kindsPatch * 0.6, 40),
  };
}
