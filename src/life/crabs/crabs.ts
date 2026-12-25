import {
  Color,
  InstancedBufferAttribute,
  type BufferGeometry,
  type InstancedMesh,
  type IUniform,
  type Scene,
} from 'three';
import { FULL_TURN, lengthOfSides } from '../../core/maths';
import { within, type Random } from '../../core/random';
import { staysOnLand } from '../../sea/under-water-picture';
import { addInstances, coloursAreSet, createInstancePlacer } from '../../world/instances';
import type { GroundHeight, Point } from '../../world/landmarks';
import { mustFindPlace, squareAround } from '../../world/placing';
import type { DrawnGround, LieOfGround } from '../../world/touch-shades/cut-from-ground';
import { createTurnOnGround } from '../on-the-ground';
import { addShadesOfMoving } from '../shades-of-moving';
import { createCrabMaterial } from './crab-steps';
import { createCrabShape, createCrabShapeFromAfar } from './crab-shape';
import { walkOn, type WalkingCrab } from './crab-walking';
import { crabsConfig as config } from './crabs-config';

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

interface Crab extends WalkingCrab {
  colour: Color;
  /** Where it is in its step (radians). */
  inStep: number;
  /** The direction it is turned to run in, by either of its sides (radians). */
  turnedTo: number;
}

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
  const shades = addShadesOfMoving(scene, "crabs' shades", nearShape, config.count, uniforms);
  const [lowestStart, highestStart] = config.startingGround;
  const crabs = Array.from({ length: config.count }, (): Crab => {
    const { x, z } = mustFindPlace(
      'a crab',
      random,
      groundHeight,
      squareAround(home, config.reachFromHome),
      config.startingTries,
      (height) => height > lowestStart && height < highestStart,
    );
    return {
      x,
      z,
      goingX: 1,
      goingZ: 0,
      isScuttling: false,
      secondsToChange: within(random, config.firstRestSeconds),
      speed: 0,
      colour: new Color().setHSL(
        within(random, config.hue),
        within(random, config.saturation),
        within(random, config.lightness),
      ),
      inStep: 0,
      turnedTo: 0,
    };
  });

  const placeInstance = createInstancePlacer();
  const turnOnGround = createTurnOnGround();
  const lie: LieOfGround = { height: 0, risesX: 0, risesZ: 0 };

  function draw(crab: Crab, { mesh, strides }: CrabsDrawn, dt: number): void {
    const { x, z, speed } = crab;
    // (its sides lie along its own z)
    const way = nearerWay(Math.atan2(crab.goingX, crab.goingZ), crab.turnedTo);
    crab.turnedTo += (way - crab.turnedTo) * Math.min(1, dt * config.turns);
    crab.inStep += dt * FULL_TURN * (config.step.rate + config.step.ratePerSpeed * speed);
    crab.inStep %= FULL_TURN;
    strides.setXY(mesh.count, crab.inStep, Math.min(1, speed / config.scuttleSpeed));
    if (!drawnGround.lieAt(x, z, lie)) {
      lie.height = groundHeight(x, z);
      lie.risesX = lie.risesZ = 0;
    }
    const turn = turnOnGround(lie, crab.turnedTo);
    mesh.setColorAt(mesh.count, crab.colour);
    placeInstance(mesh, mesh.count++, x, lie.height, z, turn, 1, 1, 1);
    placeInstance(shades, shades.count++, x, lie.height, z, turn, 1, 1, 1);
  }

  return {
    update(dt, player) {
      near.mesh.count = 0;
      far.mesh.count = 0;
      shades.count = 0;
      for (const crab of crabs) {
        const fromPlayer = lengthOfSides(crab.x - player.x, crab.z - player.z);
        walkOn(crab, player, dt, groundHeight, random);
        if (fromPlayer > config.seenWithin) continue;
        draw(crab, fromPlayer < config.finelyWithin ? near : far, dt);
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
