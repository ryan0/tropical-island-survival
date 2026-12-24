import {
  Color,
  Euler,
  InstancedMesh,
  Quaternion,
  SphereGeometry,
  type BufferGeometry,
} from 'three';
import { within, type Random, type RandomStreams, type Range } from '../../core/random';
import type { InstanceCells } from '../instance-cells';
import { createInstancePlacer, whiteMaterial } from '../instances';
import type { GroundHeight, Point } from '../landmarks';
import { ANY_DIRECTION, findPlace, squareAround } from '../placing';
import type { IsInRock } from '../rocks/rocks';
import { placed, star } from '../simple-shapes';
import { beachFindsConfig as config } from './beach-finds-config';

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
// How far each corner of a pebble's ball is pushed in or out, as a share of its distance from the
// middle: a worn lump of coral, where a ball of seven sides was "a faceted white block".
const LUMPY: Range = [0.72, 1.18];

/** A ball with its corners pushed in and out: no two outlines of it the same, and none a wheel's. */
function lump(radius: number, random: Random): BufferGeometry {
  const ball = new SphereGeometry(radius, 7, 5);
  const corners = ball.getAttribute('position');
  // (a ball's seam and its poles have several corners at one place, which must move as one)
  const pushedAt = new Map<string, number>();
  for (let corner = 0; corner < corners.count; corner++) {
    const [x, y, z] = [corners.getX(corner), corners.getY(corner), corners.getZ(corner)];
    const place = `${x.toFixed(4)} ${y.toFixed(4)} ${z.toFixed(4)}`;
    const pushed = pushedAt.get(place) ?? within(random, LUMPY);
    pushedAt.set(place, pushed);
    corners.setXYZ(corner, x * pushed, y * pushed, z * pushed);
  }
  return ball;
}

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
    const mesh = new InstancedMesh(find.shape, whiteMaterial(), find.count);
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
    shape: star(0.09, 0.03, 0.018),
    count: starfish.count,
    size: starfish.size,
    lift: 0.002,
    liesFlat: true,
    chooseColour(colour, random) {
      const hue = within(random, starfish.hue);
      colour.setHSL(hue, starfish.saturation, within(random, starfish.lightness));
    },
  });
  scatter({
    name: 'shells',
    random: randomStream('shells'),
    shape: placed(new SphereGeometry(0.04, 7, 4), [0, 0, 0], [1.1, 0.45, 0.8]),
    count: shells.count,
    size: shells.size,
    lift: 0.006,
    liesFlat: false,
    chooseColour(colour, random) {
      const hue = within(random, shells.hue);
      const saturation = within(random, shells.saturation);
      colour.setHSL(hue, saturation, within(random, shells.lightness));
    },
  });
  scatter({
    name: 'pebbles',
    random: randomStream('pebbles'),
    // (of seven sides and half in the sand: of five and lying on it, a pebble at the feet was
    // "a flat-shaded pentagon" that floated)
    shape: placed(lump(0.05, randomStream('a pebble’s shape')), [0, 0, 0], [1, 0.5, 0.8]),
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
