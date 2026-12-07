import {
  Color,
  CylinderGeometry,
  DoubleSide,
  Euler,
  MeshLambertMaterial,
  Quaternion,
  type Scene,
} from 'three';
import { mix } from '../../core/maths';
import { within, type Random, type Range } from '../../core/random';
import { addInstances, coloursAreSet, createInstancePlacer, whiteMaterial } from '../instances';
import type { IsletZones } from '../islet-zones';
import type { StandingRoom } from '../standing-room';
import type { GroundHeight, Landmarks } from '../landmarks';
import { ANY_DIRECTION, findPlace, squareAround } from '../placing';
import type { IsInRock } from '../rocks/rocks';
import { placed, star } from '../simple-shapes';
import { flowersConfig as config } from './flowers-config';
import { plantsConfig } from './plants-config';

export interface FlowersDependencies {
  /** What stands where: no flower grows inside a shrub or a trunk. */
  standingRoom: StandingRoom;
  scene: Scene;
  /** The flowers' own stream. */
  random: Random;
  groundHeight: GroundHeight;
  /** Whether a point is inside a rock or within `margin` of one. */
  isInRock: IsInRock;
  landmarks: Landmarks;
  /** Where a spot lies on the ring of land: each belt of plants has its own flowers. */
  isletZones: IsletZones;
}

const TILT: Range = [-0.3, 0.3];

/** A belt's flowers: their colours, and the share of the spots tried there that are taken. */
interface BeltFlowers {
  blooms: readonly number[];
  taken: number;
  /** How much of a stem's full height its flowers stand on. */
  stemShare: number;
}

/**
 * Small flowers round home: a stem and a bloom each, of the colours of the belt they stand in
 * (plants.ts has the belts). They never move.
 */
export function createFlowers(dependencies: FlowersDependencies): void {
  const { scene, random, groundHeight, isInRock, landmarks, isletZones } = dependencies;
  const { home } = landmarks;
  const { belts } = plantsConfig;
  /** The flowers of the belt a spot lies in. */
  const flowersAt = (x: number, z: number): BeltFlowers => {
    const exposure = isletZones.exposure(x, z);
    const behindOcean = isletZones.behindOceanBeach(x, z);
    const hedgeBegins = mix(belts.hedgeBegins[0], belts.hedgeBegins[1], exposure);
    if (behindOcean < hedgeBegins + 1.5) return config.amongCreepers;
    const hedgeEnds = hedgeBegins + mix(belts.hedgeDeep[0], belts.hedgeDeep[1], exposure);
    return behindOcean < hedgeEnds + config.underScrubFor ? config.underScrub : config.inTheMiddle;
  };
  const stemShape = placed(new CylinderGeometry(0.004, 0.006, config.stemHeight, 3), [
    0,
    config.stemHeight / 2,
    0,
  ]);
  const stems = addInstances(
    scene,
    stemShape,
    new MeshLambertMaterial({ color: config.stem }),
    config.count,
  );
  const blooms = addInstances(
    scene,
    star(0.05, 0.02, 0.015),
    whiteMaterial(DoubleSide),
    config.count,
  );
  const reachSquared = config.reachFromHome * config.reachFromHome;
  const placeInstance = createInstancePlacer();
  const tilt = new Euler();
  const turn = new Quaternion();
  const colour = new Color();

  // As many as find a place: one whose every try lands off the high ground, by a rock or on a
  // path is left out.
  let grown = 0;
  for (let i = 0; i < config.count; i++) {
    const place = findPlace(
      random,
      groundHeight,
      squareAround(home, config.reachFromHome),
      config.triesEach,
      (height, x, z) =>
        height > config.lowestGround &&
        (x - home.x) * (x - home.x) + (z - home.z) * (z - home.z) < reachSquared &&
        !isInRock(x, z, config.clearOfRocks) &&
        landmarks.pathDistance(x, z) > config.clearOfPaths &&
        isletZones.grove(x, z) < 0.5 &&
        !dependencies.standingRoom.isTakenAt(x, z) &&
        random() < flowersAt(x, z).taken,
    );
    if (place === null) continue;

    const size = within(random, config.size);
    const { blooms: colours, stemShare } = flowersAt(place.x, place.z);
    turn.setFromEuler(tilt.set(0, within(random, ANY_DIRECTION), 0));
    placeInstance(stems, grown, place.x, place.height, place.z, turn, size, size * stemShare, size);

    tilt.set(within(random, TILT), within(random, ANY_DIRECTION), within(random, TILT));
    turn.setFromEuler(tilt);
    const top = place.height + config.stemHeight * size * stemShare;
    placeInstance(blooms, grown, place.x, top, place.z, turn, size, size, size);
    colour.setHex(colours[Math.floor(random() * colours.length)]);
    blooms.setColorAt(grown, colour);
    grown++;
  }
  stems.count = grown;
  blooms.count = grown;
  stems.instanceMatrix.needsUpdate = true;
  blooms.instanceMatrix.needsUpdate = true;
  coloursAreSet(blooms);
}
