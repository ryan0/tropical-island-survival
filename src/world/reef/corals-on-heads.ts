import { FULL_TURN, mix } from '../../core/maths';
import { within, type Random } from '../../core/random';
import type { Point } from '../landmarks';
import { pickByShare } from '../placing';
import { bottomOfHead, headProfile, type CoralHead } from './coral-heads';
import type { CoralKind, GreatCoralKind } from './coral-kinds';
import type { CoralPlacer } from './coral-placer';
import { reefConfig } from './reef-config';
import type { StandingHeight } from './reef-footing';

// What grows on a coral head and about it. Its top is packed with great corals and carpeted with
// small ones between them, a few giant clams are set into it, broken rock lies round its foot, and
// smaller corals stand on the sand about it.

const { sizes, sharesOnTop, sharesOnSides, sharesBySwell } = reefConfig.onHeads;

/** How far out from a head's middle, in radii, its flat top gives way to its sides. */
const SIDES_FROM = 0.8;
/** Corals grow on the sand about a head only where it is at least this deep. */
const SAND_CORALS_SHALLOWEST = -1;
/** A head is no true circle: a place that misses its rock is moved in by so many radii at a time until it does not. */
const MOVED_IN_BY = 0.03;

/** Picks a kind for a place on a head, so many radii out from its middle. */
export type PickGreatCoral = (random: Random, radiiOut: number) => GreatCoralKind;

/** Off home: bushes, tables and lobed mounds on top; mounds and knobs down the sides. */
export const pickOffHome: PickGreatCoral = (random, radiiOut) =>
  pickByShare<GreatCoralKind>(random, radiiOut < SIDES_FROM ? sharesOnTop : sharesOnSides);

/** Elsewhere, by how hard the sea beats there (0 to 1). */
export function pickByExposure(exposure: number): PickGreatCoral {
  const shares = sharesBySwell.map(
    ([kind, inLee, inSwell]) => [kind, mix(inLee, inSwell, exposure)] as const,
  );
  return (random) => pickByShare<GreatCoralKind>(random, shares);
}

/** The height of a head's top so many radii from its middle. */
function topOfHead(head: CoralHead, radiiOut: number): number {
  return bottomOfHead(head) + 1.03 * head.height * headProfile(radiiOut);
}

/** A point so many radii from a head's middle, in a direction. */
function aroundHead(head: CoralHead, towards: number, radiiOut: number): Point {
  return {
    x: head.x + Math.cos(towards) * radiiOut * head.radius,
    z: head.z + Math.sin(towards) * radiiOut * head.radius,
  };
}

interface CoralOnHead {
  /** Where it stands on the head: in which direction from its middle, and how many radii out. */
  towards: number;
  radiiOut: number;
  size: number;
  /** How deep its foot is set into the rock (m). */
  setIn: number;
}
type PutOnHead = (kind: CoralKind, coral: CoralOnHead) => void;

/** Puts corals on a head's rock, or on the floor where they reach out over its foot. */
function puttingOnHead(placer: CoralPlacer, head: CoralHead): PutOnHead {
  const skin = placer.skinOf(head);
  const rockOrFloor: StandingHeight = (x, z) => Math.max(placer.floor(x, z), skin(x, z));

  /** The place on the rock, or as far out towards there as the rock goes. */
  function placeOnRock(towards: number, radiiOut: number): Point {
    let place = aroundHead(head, towards, radiiOut);
    for (let out = radiiOut; out > 0 && skin(place.x, place.z) < head.floor; out -= MOVED_IN_BY) {
      place = aroundHead(head, towards, out);
    }
    return place;
  }

  return (kind, { towards, radiiOut, size, setIn }) => {
    const y = topOfHead(head, radiiOut) - setIn;
    const place = placeOnRock(towards, radiiOut);
    placer.put(kind, { ...place, y, size, bearing: towards, squash: 1 }, rockOrFloor);
  };
}

function layGreatCorals(
  random: Random,
  head: CoralHead,
  count: number,
  pick: PickGreatCoral,
  put: PutOnHead,
): void {
  // Small heads carry smaller corals.
  const scale = Math.min(1, 0.5 + head.radius * 0.2);
  for (let i = 0; i < count; i++) {
    const towards = random() * FULL_TURN;
    const radiiOut = Math.sqrt(random()) * 1.04;
    const kind = pick(random, radiiOut);
    const size = within(random, sizes[kind]) * scale;
    put(kind, { towards, radiiOut, size, setIn: 0.06 });
  }
}

/** Between the great corals a carpet of small ones, so that little bare rock shows. */
function layCarpet(random: Random, head: CoralHead, share: number, put: PutOnHead): void {
  const count = head.radius * head.radius * 2.6 * share;
  for (let i = 0; i < count; i++) {
    const towards = random() * FULL_TURN;
    const radiiOut = Math.sqrt(random());
    const kind = random() < 0.5 ? 'smallKnob' : random() < 0.7 ? 'smallBrain' : 'bush';
    const size = 0.3 + random() * 0.35;
    put(kind, { towards, radiiOut, size, setIn: 0.05 });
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
function layClams(random: Random, head: CoralHead, put: PutOnHead): void {
  const count = 1 + head.radius * 0.5;
  for (let i = 0; i < count; i++) {
    const towards = random() * FULL_TURN;
    const radiiOut = Math.sqrt(random()) * 0.75;
    const size = 0.3 + random() * 0.3;
    put('clam', { towards, radiiOut, size, setIn: 0.12 });
  }
}

/** How many great corals a head has room for. */
const greatCoralsOn = ({ radius }: CoralHead) => 6 + radius * radius * 4.4;

/** Packs a head with coral, or with this share of what it has room for, and lays rubble round it. */
export function coverHead(
  placer: CoralPlacer,
  head: CoralHead,
  pick: PickGreatCoral,
  share = 1,
): void {
  const { random } = placer;
  const put = puttingOnHead(placer, head);
  layGreatCorals(random, head, Math.round(greatCoralsOn(head) * share), pick, put);
  layCarpet(random, head, share, put);
  layRubble(placer, head);
  layClams(random, head, put);
}

/** Smaller corals on the sand about a head, about a third as many as on its top. */
export function layCoralsAboutHead(placer: CoralPlacer, head: CoralHead): void {
  const { random, groundHeight } = placer;
  const count = Math.round(greatCoralsOn(head)) * 0.3;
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
