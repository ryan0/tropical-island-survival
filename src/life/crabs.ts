import {
  Color,
  Euler,
  InstancedBufferAttribute,
  MeshLambertMaterial,
  Quaternion,
  type BufferGeometry,
  type InstancedMesh,
  type Scene,
} from 'three';
import { FULL_TURN } from '../core/maths';
import { within, type Random } from '../core/random';
import { staysOnLand } from '../sea/under-water-picture';
import { addInstances, coloursAreSet, createInstancePlacer } from '../world/instances';
import type { GroundHeight, Point } from '../world/landmarks';
import { ANY_DIRECTION, mustFindPlace, squareAround } from '../world/placing';
import { createCrabShape, createCrabShapeFromAfar } from './crab-shape';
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
  colour: Color;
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
  const material = new MeshLambertMaterial({ vertexColors: true });
  function addCrabs(name: string, shape: BufferGeometry): InstancedMesh {
    const mesh = addInstances(scene, shape, material, config.count);
    mesh.name = name;
    // (room for every crab's colour: three.js would make it for as many as are drawn as the first is set)
    mesh.instanceColor = new InstancedBufferAttribute(new Float32Array(config.count * 3), 3);
    staysOnLand(mesh);
    return mesh;
  }
  // Each frame a crab is put in the one or the other, by how far off it is.
  const near = addCrabs('crabs', createCrabShape());
  const far = addCrabs('crabs from afar', createCrabShapeFromAfar());
  const [lowestStart, highestStart] = config.startingGround;
  const [lowestWalkable, highestWalkable] = config.walkableGround;
  const fleeWithinSquared = config.fleeWithin * config.fleeWithin;

  const crabs: Crab[] = [];
  for (let i = 0; i < config.count; i++) {
    const place = mustFindPlace(
      'a crab',
      random,
      groundHeight,
      squareAround(home, config.reachFromHome),
      config.startingTries,
      (height) => height > lowestStart && height < highestStart,
    );
    const secondsToChange = within(random, config.firstRestSeconds);
    crabs.push({
      colour: new Color().setHSL(
        within(random, config.hue),
        within(random, config.saturation),
        within(random, config.lightness),
      ),
      x: place.x,
      z: place.z,
      goingX: 1,
      goingZ: 0,
      isScuttling: false,
      secondsToChange,
    });
  }

  const placeInstance = createInstancePlacer();
  const heading = new Euler();
  const facing = new Quaternion();

  return {
    update(time, dt, player) {
      near.count = 0;
      far.count = 0;
      for (let i = 0; i < crabs.length; i++) {
        const crab = crabs[i];
        const fromPlayerX = crab.x - player.x;
        const fromPlayerZ = crab.z - player.z;
        const distanceSquared = fromPlayerX * fromPlayerX + fromPlayerZ * fromPlayerZ;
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

        if (distanceSquared > config.seenWithin * config.seenWithin) continue;
        const mesh = distanceSquared < config.finelyWithin * config.finelyWithin ? near : far;
        const bob = speed > 0 ? config.bob * Math.sin(time * 40 + i) : 0;
        const y = groundHeight(crab.x, crab.z) + bob;
        heading.set(0, Math.atan2(crab.goingX, crab.goingZ), 0);
        facing.setFromEuler(heading);
        placeInstance(mesh, mesh.count, crab.x, y, crab.z, facing, 1, 1, 1);
        mesh.setColorAt(mesh.count, crab.colour);
        mesh.count++;
      }
      for (const mesh of [near, far]) {
        mesh.visible = mesh.count > 0;
        mesh.instanceMatrix.needsUpdate = true;
        coloursAreSet(mesh);
      }
    },
  };
}
