import { Color, Euler, MeshLambertMaterial, Quaternion, type Scene } from 'three';
import { FULL_TURN } from '../core/maths';
import { within, type Random } from '../core/random';
import { addInstances, coloursAreSet, createInstancePlacer } from '../world/instances';
import type { GroundHeight, Point } from '../world/landmarks';
import { ANY_DIRECTION, mustFindPlace, squareAround } from '../world/placing';
import { createCrabShape } from './crab-shape';
import { lifeConfig } from './life-config';

export interface CrabsDependencies {
  scene: Scene;
  random: Random;
  groundHeight: GroundHeight;
  /** The middle of the home islet. */
  home: Point;
}

export interface Crabs {
  update(time: number, dt: number, player: Point): void;
}

interface Crab {
  x: number;
  z: number;
  /** The direction it last went, as a step of length one. */
  goingX: number;
  goingZ: number;
  isScuttling: boolean;
  /** Seconds until it next stops or starts. */
  secondsToChange: number;
}

const config = lifeConfig.crabs;
// A crab that cannot go the way it means to tries a little to each side, then further round.
const TURNS_TRIED = [0, 0.8, -0.8, 1.6, -1.6, 2.4, -2.4, FULL_TURN / 2];

export function createCrabs({ scene, random, groundHeight, home }: CrabsDependencies): Crabs {
  const mesh = addInstances(
    scene,
    createCrabShape(),
    new MeshLambertMaterial({ vertexColors: true }),
    config.count,
  );
  mesh.name = 'crabs';
  const [lowestStart, highestStart] = config.startingGround;
  const [lowestWalkable, highestWalkable] = config.walkableGround;
  const fleeWithinSquared = config.fleeWithin * config.fleeWithin;

  const crabs: Crab[] = [];
  const colour = new Color();
  for (let i = 0; i < config.count; i++) {
    const place = mustFindPlace(
      'a crab',
      random,
      groundHeight,
      squareAround(home, config.reachFromHome),
      config.startingTries,
      (height) => height > lowestStart && height < highestStart,
    );
    crabs.push({
      x: place.x,
      z: place.z,
      goingX: 1,
      goingZ: 0,
      isScuttling: false,
      secondsToChange: within(random, config.firstRestSeconds),
    });
    colour.setHSL(
      within(random, config.hue),
      within(random, config.saturation),
      within(random, config.lightness),
    );
    mesh.setColorAt(i, colour);
  }
  coloursAreSet(mesh);

  const placeInstance = createInstancePlacer();
  const heading = new Euler();
  const facing = new Quaternion();

  return {
    update(time, dt, player) {
      let nearestSquared = Infinity;
      for (let i = 0; i < crabs.length; i++) {
        const crab = crabs[i];
        const fromPlayerX = crab.x - player.x;
        const fromPlayerZ = crab.z - player.z;
        const distanceSquared = fromPlayerX * fromPlayerX + fromPlayerZ * fromPlayerZ;
        nearestSquared = Math.min(nearestSquared, distanceSquared);
        const isFleeing = distanceSquared < fleeWithinSquared;
        let speed = 0;
        let direction = Math.atan2(crab.goingZ, crab.goingX);

        if (isFleeing) {
          const distance = Math.sqrt(distanceSquared) + 1e-4;
          direction = Math.atan2(fromPlayerZ / distance, fromPlayerX / distance);
          speed = config.fleeSpeed;
          crab.isScuttling = true;
        } else {
          crab.secondsToChange -= dt;
          if (crab.secondsToChange < 0) {
            crab.isScuttling = !crab.isScuttling;
            crab.secondsToChange = crab.isScuttling
              ? within(random, config.scuttleSeconds)
              : within(random, config.restSeconds);
            if (crab.isScuttling) direction = within(random, ANY_DIRECTION);
          }
          if (crab.isScuttling) speed = config.scuttleSpeed;
        }

        if (speed > 0) {
          for (let k = 0; k < TURNS_TRIED.length; k++) {
            const tried = direction + TURNS_TRIED[k];
            const x = crab.x + Math.cos(tried) * speed * dt;
            const z = crab.z + Math.sin(tried) * speed * dt;
            const ground = groundHeight(x, z);
            if (ground > lowestWalkable && ground < highestWalkable) {
              crab.x = x;
              crab.z = z;
              crab.goingX = Math.cos(tried);
              crab.goingZ = Math.sin(tried);
              break;
            }
            // Only a crab running from the player looks for a way round.
            if (k === 0 && !isFleeing) {
              crab.secondsToChange = within(random, config.restWhenBlockedSeconds);
              crab.isScuttling = false;
              break;
            }
          }
        }

        const bob = speed > 0 ? config.bob * Math.sin(time * 40 + i) : 0;
        const y = groundHeight(crab.x, crab.z) + bob;
        heading.set(0, Math.atan2(crab.goingX, crab.goingZ), 0);
        facing.setFromEuler(heading);
        placeInstance(mesh, i, crab.x, y, crab.z, facing, 1, 1, 1);
      }
      mesh.instanceMatrix.needsUpdate = true;
      mesh.visible = nearestSquared < config.seenWithin * config.seenWithin;
    },
  };
}
