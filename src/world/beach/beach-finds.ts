import {
  Color,
  Euler,
  InstancedMesh,
  Matrix4,
  Quaternion,
  Vector3,
  type BufferGeometry,
} from 'three';
import { lengthOfSides } from '../../core/maths';
import { within, type Random, type RandomStreams, type Range } from '../../core/random';
import { heightOverTriangles } from '../height-over-triangles';
import type { InstanceCells } from '../instance-cells';
import { createInstancePlacer, whiteMaterial } from '../instances';
import type { GroundHeight, Point } from '../landmarks';
import { ANY_DIRECTION, findPlace, squareAround, type Place } from '../placing';
import type { IsInRock } from '../rocks/rocks';
import type { TouchingThing } from '../touch-shades/touch-shades';
import { worldConfig } from '../world-config';
import { beachFindsConfig as config } from './beach-finds-config';
import { createCockle, createPebble, createSeaStar, createSpiredShell } from './beach-find-shapes';

export interface BeachFindsDependencies {
  /** Draws them square by square, and only near the eye. */
  instanceCells: InstanceCells;
  /** Each kind of find is scattered from a stream of its own. */
  randomStream: RandomStreams;
  groundHeight: GroundHeight;
  /** The ground's own triangles, which the finds are laid on. */
  groundAsDrawn: BufferGeometry;
  /** Whether a point is inside a rock or within `margin` of one. */
  isInRock: IsInRock;
  /** The middle of the home islet. */
  home: Point;
}

interface Find {
  name: string;
  random: Random;
  shape: BufferGeometry;
  count: number;
  /** So many find a spot of their own; the rest lie within so many metres of one of those, as the sea sorts what it carries. */
  gathers: { readonly groups: number; readonly within: number };
  size: Range;
  /** How far its middle sits above the sand, for a find of size one. */
  lift: number;
  liesFlat: boolean;
  chooseColour(colour: Color, random: Random): void;
}

/** Colours a find by chance: its hue, how strong it is and how light. */
const ofHues =
  ({ hue, saturation, lightness }: Record<'hue' | 'saturation' | 'lightness', Range>) =>
  (colour: Color, random: Random): void => {
    const [h, s] = [within(random, hue), within(random, saturation)];
    colour.setHSL(h, s, within(random, lightness));
  };

const TILT: Range = [-0.3, 0.3];
const STRETCH: Range = [0.8, 1.2];
/** The sand's slope under a find is taken between places this far to either side of it (m). */
const SLOPE_ACROSS = 0.05;
const UP = new Vector3(0, 1, 0);

export interface BeachFinds {
  /** Each of them, for the faint shade it has on the sand (touch-shades/). */
  touching: readonly TouchingThing[];
}

/** Starfish, shells and pebbles lying on the sand round home. They never move. */
export function createBeachFinds(dependencies: BeachFindsDependencies): BeachFinds {
  const { instanceCells, randomStream, groundHeight, isInRock, home } = dependencies;
  const { starfish, shells, pebbles } = config;
  const placeInstance = createInstancePlacer();
  const tilt = new Euler();
  const turn = new Quaternion();
  const colour = new Color();
  const touching: TouchingThing[] = [];
  const sandAt = heightOverTriangles(dependencies.groundAsDrawn, worldConfig.terrain.squares);
  const sandFaces = new Vector3();
  const lean = new Matrix4();

  /**
   * Lays a placed find on the sand as it is drawn, and leaning as the sand does. (Set at the height
   * of the ground's formula, which its triangles pass above and below, a starfish had two arms
   * under the sand and a shell showed as a chip.)
   */
  function layOnTheSand(matrix: Matrix4, lift: number): void {
    const { elements } = matrix;
    const [x, z] = [elements[12], elements[14]];
    const size = lengthOfSides(elements[0], elements[1], elements[2]);
    sandFaces
      .set(
        sandAt(x - SLOPE_ACROSS, z) - sandAt(x + SLOPE_ACROSS, z),
        2 * SLOPE_ACROSS,
        sandAt(x, z - SLOPE_ACROSS) - sandAt(x, z + SLOPE_ACROSS),
      )
      .normalize();
    lean.makeRotationFromQuaternion(turn.setFromUnitVectors(UP, sandFaces));
    matrix.premultiply(lean).setPosition(x, sandAt(x, z) + lift * size, z);
  }

  /** A place on the sand for one more: its own, or beside one of those that began a group. Null if every try misses. */
  function placeFor({ random, gathers }: Find, firstOfEach: Point[]): Place | null {
    const isFirst = firstOfEach.length < gathers.groups;
    const [lowestGround, highestGround] =
      isFirst && random() < config.onTheTidesLine ? worldConfig.tidesLine : config.ground;
    const area = isFirst
      ? squareAround(home, config.reachFromHome)
      : squareAround(firstOfEach[Math.floor(random() * firstOfEach.length)], gathers.within);
    const place = findPlace(
      random,
      groundHeight,
      area,
      config.triesEach,
      (height, x, z) =>
        height > lowestGround && height < highestGround && !isInRock(x, z, config.clearOfRocks),
    );
    if (isFirst && place !== null) firstOfEach.push(place);
    return place;
  }

  // As many as find a place: one whose every try lands off the sand, or by a rock, is left out.
  function scatter(find: Find): void {
    const { random } = find;
    const material = whiteMaterial();
    material.vertexColors = find.shape.hasAttribute('color');
    const mesh = new InstancedMesh(find.shape, material, find.count);
    mesh.name = find.name;
    // (in a palm's shade and lit as if in the sun, a pebble paler than the sand was a white light)
    mesh.receiveShadow = true;
    let placedCount = 0;
    const firstOfEach: Point[] = [];
    for (let i = 0; i < find.count; i++) {
      const place = placeFor(find, firstOfEach);
      if (place === null) continue;

      tilt.set(
        find.liesFlat ? 0 : within(random, TILT),
        within(random, ANY_DIRECTION),
        find.liesFlat ? 0 : within(random, TILT),
      );
      turn.setFromEuler(tilt);
      const size = within(random, find.size);
      placeInstance(
        mesh,
        placedCount,
        place.x,
        place.height + find.lift * size,
        place.z,
        turn,
        size,
        size * within(random, STRETCH),
        size * within(random, STRETCH),
      );
      find.chooseColour(colour, random);
      mesh.setColorAt(placedCount, colour);
      placedCount++;
    }
    mesh.count = placedCount;
    for (let i = 0; i < placedCount; i++) {
      const matrix = new Matrix4();
      mesh.getMatrixAt(i, matrix);
      layOnTheSand(matrix, find.lift);
      mesh.setMatrixAt(i, matrix);
      const { shareOfShade } = config;
      touching.push({ shape: find.shape, matrix, groundAt: -find.lift, shareOfShade });
    }
    const { reach, shownWithin, cellSize } = config;
    instanceCells.split(mesh, { kind: 'rocks', reach, shownWithin, cellSize });
  }

  scatter({
    name: 'starfish',
    random: randomStream('starfish'),
    shape: createSeaStar(randomStream('a starfish’s shape')),
    count: starfish.count,
    gathers: starfish.gathers,
    size: starfish.size,
    lift: 0.002,
    liesFlat: true,
    chooseColour: ofHues(starfish),
  });
  // (each kind of shell from a stream of its own)
  for (const [name, shape, kind] of [
    ['cockles', createCockle(), shells.cockles],
    ['spired shells', createSpiredShell(), shells.spired],
  ] as const) {
    scatter({
      name,
      random: randomStream(name),
      shape,
      count: kind.count,
      gathers: kind.gathers,
      size: kind.size,
      lift: kind.lift,
      liesFlat: false,
      chooseColour: ofHues(kind),
    });
  }
  scatter({
    name: 'pebbles',
    random: randomStream('pebbles'),
    shape: createPebble(randomStream('a pebble’s shape')),
    count: pebbles.count,
    gathers: pebbles.gathers,
    size: pebbles.size,
    lift: 0,
    liesFlat: false,
    chooseColour(colour, random) {
      const brightness = within(random, pebbles.brightness);
      colour.setRGB(brightness, brightness * 0.97, brightness * 0.92);
    },
  });

  return { touching };
}
