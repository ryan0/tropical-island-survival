import { Group, Vector3, type InstancedBufferAttribute, type InstancedMesh } from 'three';
import { mix, smoothstep } from '../core/maths';
import { createStillGroup, listThoseShown, type GroupOfShown } from '../core/still-group';
import { DISSOLVES_OVER, setGoes } from './dissolving';
import { drawnInTurn, staysInTurnFor } from './nearest-first';

// Which shape of each square of instances (instance-cells.ts) is drawn, by how far the eye stands
// from it, and how far gone each shape is where one gives way to another.
//
// There are some ten thousand squares, and most are nowhere near a distance at which anything of
// them changes. So each is told, as it is looked at, how far the eye may go before it need be
// looked at again; and a block of them, the least of its squares'. An eye that stands still has
// none of them looked at. (Looked at afresh in every frame, they were a tenth of the program's
// own time: 25 December 2026.)

/** The shapes of a square that changes them by time, the finest first. */
const CLOSE_UP = 0;
const FULL = 1;
const SIMPLER = 2;

export interface Turning {
  /** Seconds a change takes. */
  takes: number;
  standsAs: number;
  turnsInto: number;
  /** How much of the change is done, 0 to 1. */
  done: number;
  goesOfCloseUp: InstancedBufferAttribute | null;
}

export const createTurning = (
  takes: number,
  goesOfCloseUp: InstancedBufferAttribute | null,
): Turning => ({ takes, standsAs: FULL, turnsInto: FULL, done: 0, goesOfCloseUp });

/** Where a square lies, and how far off it is shown. */
export interface SquarePlaced {
  middle: Vector3;
  radius: number;
  /** The square by which it comes and goes: itself, or a wider one it shares with others. */
  goesBy: { middle: Vector3; radius: number };
  /** 0: however far. */
  shownWithin: number;
  shareFromAboveSea: number;
}

/** One square: its shapes, and the distances each is for. */
export interface Square extends SquarePlaced {
  full: InstancedMesh;
  simpler: InstancedMesh | null;
  closeUp: InstancedMesh | null;
  farther: InstancedMesh | null;
  /** How far gone the full shape, the simpler one and the furthest are drawn (dissolving.ts). */
  goes: {
    full: InstancedBufferAttribute;
    simpler: InstancedBufferAttribute | null;
    farther: InstancedBufferAttribute | null;
  };
  closeUpWithin: number;
  /** For a square whose shapes change places by time: which it stands in, and which it is turning into. */
  turning: Turning | null;
  simplerBeyond: number;
  fartherBeyond: number;
  shownBeyond: number;
  /**
   * For a square whose simpler shape casts its shadows: whether that shape is there for the
   * shadows alone, and draws nothing on the screen (the full shape is on it).
   */
  simplerOnlyCasts: { now: boolean } | null;
}

/** A square as it was last looked at. */
interface Watched extends Square {
  /** Whether it was in sight, for one whose shapes change places by time. */
  isInSight: boolean;
  /** How far the eye will have gone (`gone`, below) when it is to be looked at again. */
  staysUntil: number;
}

/** A square whose meshes are not made yet: the eye has not been near enough to see it. */
interface NotYetMade extends SquarePlaced {
  make: () => Square;
  staysUntil: number;
}

/**
 * The squares of one stretch of ground that are shown to one distance, whatever their kinds. A block
 * none of whose squares is near enough to be shown is passed over as one, by three.js as by us.
 */
interface Block {
  group: GroupOfShown;
  middle: Vector3;
  /** Further from its middle than this, none of its squares is shown. */
  reach: number;
  squares: Watched[];
  notYetMade: NotYetMade[];
  staysUntil: number;
}

export interface SquaresShown {
  /** What a square's meshes are to be children of: `middle` is the square's own, and it is shown so far off (0: however far). */
  groupFor(middle: Vector3, shownWithin: number): Group;
  /** Has a square, whose meshes are in the group for it, shown by the eye's distance from now on. */
  add(square: Square): void;
  /** The same for one whose meshes are made, by `make`, only when the eye first comes near enough to see it. */
  addLater(placed: SquarePlaced, make: () => Square): void;
  /**
   * Once a frame. `areShadowsDue`: whether the frame draws the shadows, for which what casts them
   * with its simpler shape has that brought out. `seconds`: since the frame before.
   */
  update(eye: Vector3, areShadowsDue: boolean, seconds: number): void;
}

const BLOCK_SIZE = 64;
// `shareFromAboveSea` comes in between these heights of the eye (m above the still sea).
const WELL_ABOVE_SEA = { from: 0.4, to: 3 };
/** The most that `smoothstep` rises by over a metre of that. */
const SHARE_COMES_IN_AT_MOST = 1.5 / (WELL_ABOVE_SEA.to - WELL_ABOVE_SEA.from);
// A square that changes its shape by time takes its nearer one again only this much nearer (m), or an eye
// that the swell rocks would have it change to and fro; and at once if the eye has leapt further than this
// since the frame before, for then nobody saw it as it was.
const HOLDS_ON_FOR = 0.3;
const A_LEAP = 1;
// (an eye this high above the still sea, m, until it is this low again, has its nearer shapes only this near)
const OVER_THE_SEA = { from: 1, to: 0.6 };
const NEAR_OVER_THE_SEA = 3;
/** A square is looked at again this much before it need be (m): sums of small steps are not exact. */
const TO_SPARE = 1e-6;
const AT_EVERY_FRAME = -Infinity;

/** How far on its way out, or in, something is at this distance that is all the way at `from`: 0 to 1. */
const goneAt = (from: number, distance: number) =>
  Math.min(1, Math.max(0, 1 + (distance - from) / DISSOLVES_OVER));

/** How far the distance may change before `goneAt` does. */
function staysGoneFor(from: number, distance: number): number {
  return Math.max(0, distance - from, from - DISSOLVES_OVER - distance);
}

/** `squares`: the group they are all in. */
export function createSquaresShown(squares: Group): SquaresShown {
  const blocks = new Map<string, Block>();
  const groupOfBlocks = createStillGroup();
  squares.add(groupOfBlocks);
  let areOtherBlocksShown = true;
  /** Where the eye was at the last update, how far it has gone in all, and whether it has leapt since. */
  const eyeBefore = new Vector3(Infinity, 0, 0);
  let gone = 0;
  let hasLeapt = false;
  let isOverTheSea = false;
  let wereShadowsDue = false;
  /** How many times a shape has been brought out or put away. */
  let changesOfShown = 0;

  function show(mesh: InstancedMesh, isShown: boolean): void {
    if (mesh.visible === isShown) return;
    mesh.visible = isShown;
    changesOfShown++;
  }

  function blockAt(middle: Vector3, shownWithin: number): Block {
    const [across, down] = [Math.floor(middle.x / BLOCK_SIZE), Math.floor(middle.z / BLOCK_SIZE)];
    const key = `${shownWithin} ${across} ${down}`;
    const existing = blocks.get(key);
    if (existing !== undefined) return existing;
    const block: Block = {
      group: new Group(),
      middle: new Vector3((across + 0.5) * BLOCK_SIZE, 0, (down + 0.5) * BLOCK_SIZE),
      reach: 0,
      squares: [],
      notYetMade: [],
      staysUntil: AT_EVERY_FRAME,
    };
    blocks.set(key, block);
    groupOfBlocks.add(block.group);
    return block;
  }

  function putInTurn(square: Square, distance: number): void {
    const turn = drawnInTurn(distance);
    square.full.renderOrder = turn;
    if (square.simpler !== null) square.simpler.renderOrder = turn;
    if (square.farther !== null) square.farther.renderOrder = turn;
    if (square.closeUp !== null) square.closeUp.renderOrder = turn;
  }

  // Each of what follows shows a square as it should be, and gives how far the distance may change
  // before any of that does.

  /** For one that is drawn only from a distance on, where another shape gives way to it. */
  function showFar(square: Square, distance: number, shownBeyond: number): number {
    const cameIn = goneAt(shownBeyond, distance);
    const isGone = goneAt(square.shownWithin, distance);
    show(square.full, cameIn > 0 && isGone < 1);
    if (isGone > 0) setGoes(square.goes.full, isGone, false);
    else setGoes(square.goes.full, 1 - cameIn, true);
    return Math.min(
      staysGoneFor(shownBeyond, distance),
      staysGoneFor(square.shownWithin, distance),
    );
  }

  function hide(square: Watched): void {
    square.isInSight = false;
    show(square.full, false);
    if (square.simpler !== null) show(square.simpler, false);
    if (square.closeUp !== null) show(square.closeUp, false);
    if (square.farther !== null) show(square.farther, false);
  }

  /** For one whose shapes change places by time: one of them, or two while it turns from one into the other. */
  function showTurning(
    square: Watched,
    turning: Turning,
    distance: number,
    goneFromSight: number,
    seconds: number,
  ): number {
    const stoodAs = turning.standsAs;
    const holdsOnTo = (shape: number) => (stoodAs === shape ? HOLDS_ON_FOR : 0);
    const reach = (within: number) => (isOverTheSea ? Math.min(within, NEAR_OVER_THE_SEA) : within);
    const closeWithin = reach(square.closeUpWithin) + holdsOnTo(CLOSE_UP);
    const farBeyond = reach(square.simplerBeyond) - holdsOnTo(SIMPLER);
    const isClose = square.closeUp !== null && distance < closeWithin;
    const isFar = square.simpler !== null && distance > farBeyond;
    const wanted = isClose ? CLOSE_UP : isFar ? SIMPLER : FULL;
    // (what was out of sight is as it should be at once)
    const isUnseen = hasLeapt || !square.isInSight;
    square.isInSight = true;
    if (isUnseen) turning.standsAs = turning.turnsInto = wanted;
    if (turning.turnsInto === turning.standsAs && wanted !== turning.standsAs) {
      turning.turnsInto = wanted;
      turning.done = 0;
    }
    const isTurning = turning.turnsInto !== turning.standsAs;
    if (isTurning) {
      // (back again, if the eye has turned back)
      turning.done += ((wanted === turning.standsAs ? -1 : 1) * seconds) / turning.takes;
      if (turning.done >= 1) turning.standsAs = turning.turnsInto;
      else if (turning.done <= 0) turning.turnsInto = turning.standsAs;
    }
    showAsItTurns(square.closeUp, turning.goesOfCloseUp, CLOSE_UP, turning, goneFromSight);
    showAsItTurns(square.full, square.goes.full, FULL, turning, goneFromSight);
    showAsItTurns(square.simpler, square.goes.simpler, SIMPLER, turning, goneFromSight);
    if (isTurning || turning.standsAs !== stoodAs) return AT_EVERY_FRAME;
    return Math.min(Math.abs(distance - closeWithin), Math.abs(distance - farBeyond));
  }

  function showAsItTurns(
    mesh: InstancedMesh | null,
    goes: InstancedBufferAttribute | null,
    shape: number,
    { standsAs, turnsInto, done }: Turning,
    goneFromSight: number,
  ): void {
    if (mesh === null || goes === null) return;

    show(mesh, shape === standsAs || shape === turnsInto);
    if (!mesh.visible) return;
    if (standsAs === turnsInto || goneFromSight > 0) setGoes(goes, goneFromSight, false);
    else if (shape === standsAs) setGoes(goes, done, false);
    else setGoes(goes, 1 - done, true);
  }

  /** For any other. */
  function showByDistance(
    square: Square,
    distance: number,
    goneFromSight: number,
    areShadowsDue: boolean,
  ): number {
    const { full, simpler, closeUp, farther, goes } = square;
    const fullGone = simpler === null ? 0 : goneAt(square.simplerBeyond, distance);
    const isCloseUp = closeUp !== null && distance < square.closeUpWithin;
    show(full, fullGone < 1 && !isCloseUp);
    if (closeUp !== null) show(closeUp, isCloseUp);
    const staysClose = closeUp === null ? Infinity : Math.abs(distance - square.closeUpWithin);
    if (simpler === null || goes.simpler === null) {
      setGoes(goes.full, goneFromSight, false);
      return staysClose;
    }
    setGoes(goes.full, fullGone, false);
    // (the simpler shape takes the dots the full one leaves; and it is the one that goes
    // from sight, far beyond where the two change places)
    // (and where there is a third shape, it is that one, and the simpler one gives way to it
    // as the full one did to the simpler)
    const simplerGone = farther === null ? 0 : goneAt(square.fartherBeyond, distance);
    if (farther !== null && goes.farther !== null) {
      show(farther, simplerGone > 0);
      if (goneFromSight > 0) setGoes(goes.farther, goneFromSight, false);
      else setGoes(goes.farther, 1 - simplerGone, true);
    }
    if (simplerGone > 0) setGoes(goes.simpler, simplerGone, false);
    else if (goneFromSight > 0) setGoes(goes.simpler, goneFromSight, false);
    else setGoes(goes.simpler, 1 - fullGone, true);

    const isOnScreen = fullGone > 0 && simplerGone < 1;
    const casts = areShadowsDue && square.simplerOnlyCasts !== null;
    show(simpler, isOnScreen || casts);
    if (square.simplerOnlyCasts !== null) square.simplerOnlyCasts.now = !isOnScreen;
    return Math.min(
      staysClose,
      staysGoneFor(square.simplerBeyond, distance),
      farther === null ? Infinity : staysGoneFor(square.fartherBeyond, distance),
    );
  }

  /** Shows the shape of one square that belongs at the eye's distance from it; gives how far the eye may go before that changes. */
  function lookAt(square: Watched, eye: Vector3, areShadowsDue: boolean, seconds: number): number {
    const distance = eye.distanceTo(square.middle) - square.radius;
    const goesByDistance =
      square.goesBy.middle === square.middle
        ? distance
        : eye.distanceTo(square.goesBy.middle) - square.goesBy.radius;
    const { shownWithin, shownBeyond, shareFromAboveSea } = square;
    const share =
      shareFromAboveSea === 1
        ? 1
        : mix(1, shareFromAboveSea, smoothstep(WELL_ABOVE_SEA.from, WELL_ABOVE_SEA.to, eye.y));
    // (What is a share of so many metres for an eye above the sea changes as the eye rises, besides
    // what the eye's way itself changes.)
    const nearsBy =
      1 + Math.max(shownBeyond, shownWithin) * (1 - shareFromAboveSea) * SHARE_COMES_IN_AT_MOST;

    if (shownBeyond > 0) {
      putInTurn(square, distance);
      const stays = showFar(square, goesByDistance, shownBeyond * share) / nearsBy;
      return square.full.visible ? Math.min(stays, staysInTurnFor(distance)) : stays;
    }
    // How far it has gone from sight altogether, over the last of the way to where it is
    // shown no more; and how far its full shape has given way to its simpler one.
    const goneFromSight = shownWithin === 0 ? 0 : goneAt(shownWithin * share, goesByDistance);
    const staysInSight =
      shownWithin === 0 ? Infinity : staysGoneFor(shownWithin * share, goesByDistance) / nearsBy;
    if (goneFromSight === 1) {
      hide(square);
      return staysInSight;
    }
    putInTurn(square, distance);
    const stays =
      square.turning === null
        ? showByDistance(square, distance, goneFromSight, areShadowsDue)
        : showTurning(square, square.turning, distance, goneFromSight, seconds);
    return Math.min(staysInSight, staysInTurnFor(distance), stays);
  }

  /** Makes those of a block's squares that the eye has come near enough to see; gives how far it may go before there may be more. */
  function makeThoseNear(block: Block, eye: Vector3): number {
    let staysUntil = Infinity;
    for (let i = block.notYetMade.length - 1; i >= 0; i--) {
      const square = block.notYetMade[i];
      if (gone > square.staysUntil) {
        const { goesBy, shownWithin } = square;
        const beyondSight = eye.distanceTo(goesBy.middle) - goesBy.radius - shownWithin;
        if (beyondSight < 0) {
          block.squares.push(asYetUnseen(square.make()));
          // (their order is nothing: the last takes its place)
          block.notYetMade[i] = block.notYetMade[block.notYetMade.length - 1];
          block.notYetMade.pop();
          continue;
        }
        square.staysUntil = gone + beyondSight - TO_SPARE;
      }
      staysUntil = Math.min(staysUntil, square.staysUntil);
    }
    return staysUntil;
  }

  function updateBlock(block: Block, eye: Vector3, areShadowsDue: boolean, seconds: number): void {
    const fromReach = eye.distanceTo(block.middle) - block.reach;
    const isNear = fromReach < 0;
    if (block.group.visible !== isNear) {
      block.group.visible = isNear;
      areOtherBlocksShown = true;
    }
    block.staysUntil = gone + Math.abs(fromReach) - TO_SPARE;
    if (!isNear) return;

    const changesBefore = changesOfShown;
    block.staysUntil = Math.min(block.staysUntil, makeThoseNear(block, eye));
    for (const square of block.squares) {
      if (gone > square.staysUntil) {
        const stays = lookAt(square, eye, areShadowsDue, seconds);
        square.staysUntil =
          stays === AT_EVERY_FRAME ? AT_EVERY_FRAME : gone + Math.max(0, stays - TO_SPARE);
      }
      block.staysUntil = Math.min(block.staysUntil, square.staysUntil);
    }
    const isListed = block.group.childrenShown !== undefined;
    if (changesOfShown !== changesBefore || !isListed) listThoseShown(block.group);
  }

  /** Has the squares looked at again, however little the eye has gone: all, or those that cast a shadow with another shape than is on the screen. */
  function lookAgain(isDue: (square: Watched) => boolean): void {
    for (const block of blocks.values()) {
      for (const square of block.squares) {
        if (!isDue(square)) continue;
        square.staysUntil = AT_EVERY_FRAME;
        block.staysUntil = AT_EVERY_FRAME;
      }
    }
  }
  const castsWithSimpler = ({ simplerOnlyCasts }: Watched) => simplerOnlyCasts !== null;
  const changesByTime = ({ turning }: Watched) => turning !== null;

  function asYetUnseen(square: Square): Watched {
    // (a new mesh is shown until it is told otherwise)
    square.full.visible = false;
    return { ...square, isInSight: false, staysUntil: AT_EVERY_FRAME };
  }

  /** The block a square belongs to, which reaches from now on as far as the square is shown. */
  function blockReaching({ middle, goesBy, shownWithin }: SquarePlaced): Block {
    const block = blockAt(middle, shownWithin);
    const shownTo = shownWithin === 0 ? Infinity : shownWithin;
    block.reach = Math.max(
      block.reach,
      block.middle.distanceTo(goesBy.middle) + goesBy.radius + shownTo,
    );
    return block;
  }

  return {
    groupFor: (middle, shownWithin) => blockAt(middle, shownWithin).group,

    add(square) {
      blockReaching(square).squares.push(asYetUnseen(square));
    },

    addLater(placed, make) {
      blockReaching(placed).notYetMade.push({ ...placed, make, staysUntil: AT_EVERY_FRAME });
    },

    update(eye, areShadowsDue, seconds) {
      const went = eye.distanceTo(eyeBefore);
      hasLeapt = !(went < A_LEAP);
      if (Number.isFinite(went)) gone += went;
      eyeBefore.copy(eye);
      const wasOverTheSea = isOverTheSea;
      isOverTheSea = eye.y > (wasOverTheSea && !hasLeapt ? OVER_THE_SEA.to : OVER_THE_SEA.from);
      if (isOverTheSea !== wasOverTheSea) lookAgain(changesByTime);
      if (areShadowsDue || wereShadowsDue) lookAgain(castsWithSimpler);
      wereShadowsDue = areShadowsDue;
      for (const block of blocks.values()) {
        if (gone > block.staysUntil) updateBlock(block, eye, areShadowsDue, seconds);
      }
      if (areOtherBlocksShown) listThoseShown(groupOfBlocks);
      areOtherBlocksShown = false;
    },
  };
}
