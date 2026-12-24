import { Color, Euler, InstancedMesh, Quaternion, type BufferGeometry } from 'three';
import { within, type Random, type RandomStreams, type Range } from '../../core/random';
import type { InstanceCells } from '../instance-cells';
import { createInstancePlacer, whiteMaterial } from '../instances';
import type { GroundHeight, Point } from '../landmarks';
import { ANY_DIRECTION, findPlace, squareAround } from '../placing';
import type { IsInRock } from '../rocks/rocks';
import { beachFindsConfig as config } from './beach-finds-config';
import { createCockle, createPebble, createSeaStar, createSpiredShell } from './beach-find-shapes';

export interface BeachFindsDependencies {
  /** Draws them square by square, and only near the eye. */
  instanceCells: InstanceCells;
  /** Each kind of find is scattered from a stream of its own. */
  randomStream: RandomStreams;
  groundHeight: GroundHeight;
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
  size: Range;
  /** How far its middle sits above the sand, for a find of size one. */
  lift: number;
  liesFlat: boolean;
  chooseColour(colour: Color, random: Random): void;
}

const TILT: Range = [-0.3, 0.3];
const STRETCH: Range = [0.8, 1.2];
/** Starfish, shells and pebbles lying on the sand round home. They never move. */
export function createBeachFinds(dependencies: BeachFindsDependencies): void {
  const { instanceCells, randomStream, groundHeight, isInRock, home } = dependencies;
  const { starfish, shells, pebbles } = config;
  const [lowestGround, highestGround] = config.ground;
  const placeInstance = createInstancePlacer();
  const tilt = new Euler();
  const turn = new Quaternion();
  const colour = new Color();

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
    for (let i = 0; i < find.count; i++) {
      const place = findPlace(
        random,
        groundHeight,
        squareAround(home, config.reachFromHome),
        config.triesEach,
        (height, x, z) =>
          height > lowestGround && height < highestGround && !isInRock(x, z, config.clearOfRocks),
      );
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
    const { reach, shownWithin, cellSize } = config;
    instanceCells.split(mesh, { kind: 'rocks', reach, shownWithin, cellSize });
  }

  scatter({
    name: 'starfish',
    random: randomStream('starfish'),
    shape: createSeaStar(randomStream('a starfish’s shape')),
    count: starfish.count,
    size: starfish.size,
    lift: 0.002,
    liesFlat: true,
    chooseColour(colour, random) {
      const hue = within(random, starfish.hue);
      colour.setHSL(hue, within(random, starfish.saturation), within(random, starfish.lightness));
    },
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
      size: kind.size,
      lift: kind.lift,
      liesFlat: false,
      chooseColour(colour, random) {
        const hue = within(random, kind.hue);
        const saturation = within(random, kind.saturation);
        colour.setHSL(hue, saturation, within(random, kind.lightness));
      },
    });
  }
  scatter({
    name: 'pebbles',
    random: randomStream('pebbles'),
    shape: createPebble(randomStream('a pebble’s shape')),
    count: pebbles.count,
    size: pebbles.size,
    lift: 0,
    liesFlat: false,
    chooseColour(colour, random) {
      const brightness = within(random, pebbles.brightness);
      colour.setRGB(brightness, brightness * 0.97, brightness * 0.92);
    },
  });
}
