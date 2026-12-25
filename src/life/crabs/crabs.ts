import {
  Color,
  InstancedBufferAttribute,
  Quaternion,
  Vector3,
  type BufferGeometry,
  type InstancedMesh,
  type IUniform,
  type Scene,
} from 'three';
import { FULL_TURN } from '../../core/maths';
import { within, type Random } from '../../core/random';
import { staysOnLand } from '../../sea/under-water-picture';
import { addInstances, coloursAreSet, createInstancePlacer } from '../../world/instances';
import type { GroundHeight, Point } from '../../world/landmarks';
import { ANY_DIRECTION, mustFindPlace, squareAround } from '../../world/placing';
import type { DrawnGround, LieOfGround } from '../../world/touch-shades/cut-from-ground';
import { crabsConfig as config } from './crabs-config';
import { createCrabMaterial } from './crab-steps';
import { createCrabShape, createCrabShapeFromAfar } from './crab-shape';
import { createShadesOfMoving } from '../shades-of-moving';

export interface CrabsDependencies {
  scene: Scene;
  random: Random;
  groundHeight: GroundHeight;
  /** The ground's triangles, which they stand on. */
  drawnGround: DrawnGround;
  /** The middle of the home islet. */
  home: Point;
  /** The uniforms every shader shares: their shades read the light's. */
  uniforms: Record<string, IUniform>;
}

export interface Crabs {
  update(dt: number, player: Point): void;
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
  /** How fast it goes now (m/s), and where it is in its step (radians). */
  speed: number;
  inStep: number;
  /** The direction it is turned to run in, by either of its sides (radians). */
  turnedTo: number;
}

// A crab that cannot go the way it means to tries a little to each side, then further round.
const TURNS_TRIED = [0, 0.8, -0.8, 1.6, -1.6, 2.4, -2.4, FULL_TURN / 2];

const UP = new Vector3(0, 1, 0);

/** Their picture, and what their shader steps their legs by. */
interface CrabsDrawn {
  mesh: InstancedMesh;
  strides: InstancedBufferAttribute;
}

/** The same direction or the one opposite, whichever is the less to turn to: a crab runs by either side. */
function nearerWay(direction: number, from: number): number {
  const halfTurn = FULL_TURN / 2;
  return direction - Math.round((direction - from) / halfTurn) * halfTurn;
}

export function createCrabs(dependencies: CrabsDependencies): Crabs {
  const { scene, random, groundHeight, drawnGround, home, uniforms } = dependencies;
  const material = createCrabMaterial(uniforms.uNight);
  function addCrabs(name: string, shape: BufferGeometry): CrabsDrawn {
    const strides = new InstancedBufferAttribute(new Float32Array(config.count * 2), 2);
    shape.setAttribute('aStride', strides);
    const mesh = addInstances(scene, shape, material, config.count);
    mesh.name = name;
    // (room for every crab's colour: three.js would make it for as many as are drawn as the first is set)
    mesh.instanceColor = new InstancedBufferAttribute(new Float32Array(config.count * 3), 3);
    staysOnLand(mesh);
    return { mesh, strides };
  }
  // Each frame a crab is put in the one or the other, by how far off it is.
  const nearShape = createCrabShape();
  const near = addCrabs('crabs', nearShape);
  const far = addCrabs('crabs from afar', createCrabShapeFromAfar());
  const shades = createShadesOfMoving(nearShape, config.count, uniforms);
  shades.name = "crabs' shades";
  scene.add(shades);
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
      speed: 0,
      inStep: 0,
      turnedTo: 0,
    });
  }

  const placeInstance = createInstancePlacer();
  const lie: LieOfGround = { height: 0, risesX: 0, risesZ: 0 };
  const groundsUp = new Vector3();
  const facing = new Quaternion();
  const lean = new Quaternion();

  return {
    update(dt, player) {
      near.mesh.count = 0;
      far.mesh.count = 0;
      shades.count = 0;
      for (const crab of crabs) {
        const fromPlayerX = crab.x - player.x;
        const fromPlayerZ = crab.z - player.z;
        const distanceSquared = fromPlayerX * fromPlayerX + fromPlayerZ * fromPlayerZ;
        const isFleeing = distanceSquared < fleeWithinSquared;
        let meansToGo = 0;
        let direction = Math.atan2(crab.goingZ, crab.goingX);

        if (isFleeing) {
          const distance = Math.sqrt(distanceSquared) + 1e-4;
          direction = Math.atan2(fromPlayerZ / distance, fromPlayerX / distance);
          meansToGo = config.fleeSpeed;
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
          if (crab.isScuttling) meansToGo = config.scuttleSpeed;
        }

        crab.speed += (meansToGo - crab.speed) * Math.min(1, dt * config.quickens);
        const { speed } = crab;
        if (meansToGo > 0) {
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
        const { mesh, strides } =
          distanceSquared < config.finelyWithin * config.finelyWithin ? near : far;
        // (its sides lie along its own z)
        const way = nearerWay(Math.atan2(crab.goingX, crab.goingZ), crab.turnedTo);
        crab.turnedTo += (way - crab.turnedTo) * Math.min(1, dt * config.turns);
        crab.inStep += dt * FULL_TURN * (config.step.rate + config.step.ratePerSpeed * speed);
        crab.inStep %= FULL_TURN;
        strides.setXY(mesh.count, crab.inStep, Math.min(1, speed / config.scuttleSpeed));
        if (!drawnGround.lieAt(crab.x, crab.z, lie)) {
          lie.height = groundHeight(crab.x, crab.z);
          lie.risesX = lie.risesZ = 0;
        }
        groundsUp.set(-lie.risesX, 1, -lie.risesZ).normalize();
        facing
          .setFromAxisAngle(UP, crab.turnedTo)
          .premultiply(lean.setFromUnitVectors(UP, groundsUp));
        placeInstance(mesh, mesh.count, crab.x, lie.height, crab.z, facing, 1, 1, 1);
        mesh.setColorAt(mesh.count, crab.colour);
        mesh.count++;
        placeInstance(shades, shades.count, crab.x, lie.height, crab.z, facing, 1, 1, 1);
        shades.count++;
      }
      shades.visible = shades.count > 0;
      shades.instanceMatrix.needsUpdate = true;
      for (const { mesh, strides } of [near, far]) {
        mesh.visible = mesh.count > 0;
        mesh.instanceMatrix.needsUpdate = true;
        strides.needsUpdate = true;
        coloursAreSet(mesh);
      }
    },
  };
}
