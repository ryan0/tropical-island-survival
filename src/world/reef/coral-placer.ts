import { mix, smoothstep } from '../../core/maths';
import type { Random } from '../../core/random';
import type { HeightOverTriangles } from '../height-over-triangles';
import type { GroundHeight } from '../landmarks';
import type { IsInRock } from '../rocks/rocks';
import { bottomOfHead, HEAD_ROCK_HEIGHT, type CoralHead } from './coral-heads';
import { coralKinds, ofEachKind, type CoralKind } from './coral-kinds';
import { reefConfig } from './reef-config';
import { standCoral, type Foot, type StandingHeight } from './reef-footing';

// What the steps of reef-layout.ts put corals down with. It keeps those that fit under the surface
// and clear of the rocks, and stands each on what is under it (reef-footing.ts).

/** The three parts the reef is laid in. Each has streams of chance of its own, so that none moves another. */
export type ReefPart = 'offHome' | 'inBasins' | 'cover';

/** Where one coral, head or lump of rubble goes. */
export interface PlacedCoral {
  part: ReefPart;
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

/** For each kind, the corals of each of its models: `corals[kind][model]`. */
export type PlacedCorals = Record<CoralKind, PlacedCoral[][]>;

export const noCorals = (): PlacedCorals =>
  ofEachKind((kind) => Array.from({ length: coralKinds[kind].shapes }, () => []));

/** A coral as it is offered a place, before it is stood there. */
export interface OfferedCoral {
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
  /** The most its top may reach, where that is lower than anything there may reach. */
  highestTop?: number;
  tint?: number;
}

export interface CoralPlacerDependencies {
  random: Random;
  /** The part of the reef it lays. */
  part: ReefPart;
  /** What it adds to. */
  corals: PlacedCorals;
  groundHeight: GroundHeight;
  /** The height of the ground as it is drawn, where that is: what corals on the floor stand on. */
  groundAsDrawn: HeightOverTriangles;
  /** The same of each of the heads' models at size 1, and the foot of each model of every other kind. */
  headSkins: readonly HeightOverTriangles[];
  feet: Record<CoralKind, readonly Foot[]>;
  isInRock: IsInRock;
  /** How far along the reef's zones a spot lies, from the ocean beach outwards (metres). */
  alongTheReef: (x: number, z: number) => number;
}

export interface CoralPlacer {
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
}

/** Every coral kept is this far clear of the rocks. */
const CLEAR_OF_ROCKS = 0.2;

export function createCoralPlacer({
  random,
  part,
  corals,
  groundHeight,
  groundAsDrawn,
  headSkins,
  feet,
  isInRock,
  alongTheReef,
}: CoralPlacerDependencies): CoralPlacer {
  const { smallestSize } = reefConfig;
  const { behindCrest, amongWaves, wavesFrom } = reefConfig.highestTop;
  const highestTopAt = (x: number, z: number) =>
    mix(behindCrest, amongWaves, smoothstep(wavesFrom[0], wavesFrom[1], alongTheReef(x, z)));
  // (kept here and not with the heads, which the reef fish hold on to: with them they would hold
  // on to every triangle of the ground)
  const skins = new Map<CoralHead, StandingHeight>();

  function put(kind: CoralKind, coral: OfferedCoral, on: StandingHeight, modelRoll?: number): void {
    const { shapes, tall, leansTo } = coralKinds[kind];
    const { x, y, z, bearing, squash, raised = 0, tint } = coral;
    const highestTop = Math.min(highestTopAt(x, z), coral.highestTop ?? 0);
    let size = coral.size;
    if (y + tall * size * squash > highestTop) size = (highestTop - y) / (tall * squash);
    if (size < smallestSize || isInRock(x, z, CLEAR_OF_ROCKS)) return;
    const model = modelRoll === undefined ? Math.floor(random() * shapes) : modelRoll % shapes;
    const foot = feet[kind][model];
    const stance = standCoral(
      { x, z, size, squash, raised, bearing, foot, tall, leansTo, highestTop },
      on,
    );
    if (stance !== null) corals[kind][model].push({ part, ...stance, squash, tint });
  }

  function putHead(head: CoralHead, bearing: number): void {
    const { x, z, radius } = head;
    const y = bottomOfHead(head);
    const rockHeight = head.height * HEAD_ROCK_HEIGHT;
    const model = Math.floor(random() * headSkins.length);
    const squash = rockHeight / radius;
    corals.head[model].push({ part, x, y, z, size: radius, tilt: 0, bearing, squash });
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

  return { random, groundHeight, isInRock, floor, put, putHead, skinOf };
}
