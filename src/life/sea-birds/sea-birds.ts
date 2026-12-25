import {
  Euler,
  InstancedBufferAttribute,
  Quaternion,
  type InstancedMesh,
  type IUniform,
  type Scene,
} from 'three';
import type { Triple } from '../../core/maths';
import { within, type Random } from '../../core/random';
import { addInstances, createInstancePlacer } from '../../world/instances';
import { staysOnLand } from '../../sea/under-water-picture';
import type { Point } from '../../world/landmarks';
import type { DrawnGround } from '../../world/touch-shades/cut-from-ground';
import {
  createAttitude,
  createFlight,
  createMatesFlight,
  type Flight,
  type FlightRoom,
} from './sea-bird-flight';
import { findBird, followTheLight, settle, type Whereabouts } from './sea-bird-homing';
import { seaBirdsConfig as config } from './sea-birds-config';
import { createSeaBirdShadows } from './sea-bird-shadows';
import { BLACK_NODDY, WHITE_TERN, type SeaBirdKind } from './sea-bird-kinds';
import { createRoost, type Roost } from './sea-bird-roost';
import { createSeaBirdShape } from './sea-bird-shape';
import { createSeaBirdMaterial } from './sea-bird-wings';

export interface SeaBirdsDependencies extends FlightRoom {
  scene: Scene;
  random: Random;
  /** Their roosts' own, so that their flights stand as they did. */
  roostRandom: Random;
  /** The ground's triangles, which their shadows lie on. */
  drawnGround: DrawnGround;
  /** The middle of the home islet. */
  home: Point;
  /** Where each palm's fronds spring from: the birds spend the night there. */
  palmHearts: readonly Triple[];
  uniforms: Record<string, IUniform>;
}

export interface SeaBirds {
  /** `daylight` is 0 at night and 1 in full day: they go home by it. */
  update(time: number, daylight: number): void;
}

interface SeaBird {
  flight: Flight;
  roost: Roost;
  whereabouts: Whereabouts;
  size: number;
}

interface Flock {
  mesh: InstancedMesh;
  beats: InstancedBufferAttribute;
  birds: readonly SeaBird[];
}

/** The day never goes by so fast that its light changes this much in a frame, unless a test has put it at another time. */
const A_JUMP_OF_DAYLIGHT = 0.15;

/** White terns, which go in pairs, and black noddies, over the home islet and the water by it. */
export function createSeaBirds(dependencies: SeaBirdsDependencies): SeaBirds {
  const { scene, random, roostRandom, home, palmHearts } = dependencies;

  let birdsSoFar = 0;
  let freePalms = palmHearts;
  function addFlock(
    name: string,
    kind: SeaBirdKind,
    flights: readonly Flight[],
    isInPairs: boolean,
  ): Flock {
    const shape = createSeaBirdShape(kind);
    const beats = new InstancedBufferAttribute(new Float32Array(flights.length * 4), 4);
    shape.setAttribute('aBeat', beats);
    const mesh = addInstances(
      scene,
      shape,
      createSeaBirdMaterial(name, kind.hinges, dependencies.uniforms.uNight),
      flights.length,
    );
    mesh.name = name;
    staysOnLand(mesh);
    const birds: SeaBird[] = [];
    for (const flight of flights) {
      // (the second of a pair roosts by the first)
      const mate = isInPairs && birds.length % 2 === 1 ? birds[birds.length - 1] : null;
      const palms = mate === null ? freePalms : [mate.roost.heart];
      const roost = createRoost(birdsSoFar++, flight, palms, dependencies, roostRandom);
      freePalms = freePalms.filter((heart) => heart !== roost.heart);
      birds.push({
        flight,
        size: within(random, config.size),
        roost,
        whereabouts: { isHome: false, setsOutAt: -Infinity },
      });
    }
    return { mesh, beats, birds };
  }

  const pairs = Array.from({ length: config.pairsOfTerns }, () => {
    const flight = createFlight(random, home, dependencies);
    return [flight, createMatesFlight(flight, random)];
  });
  const noddies = Array.from({ length: config.noddies }, () =>
    createFlight(random, home, dependencies),
  );
  const flocks = [
    addFlock('white terns', WHITE_TERN, pairs.flat(), true),
    addFlock('black noddies', BLACK_NODDY, noddies, false),
  ];
  const shadows = createSeaBirdShadows({
    scene,
    count: pairs.length * 2 + noddies.length,
    drawnGround: dependencies.drawnGround,
    uniforms: dependencies.uniforms,
  });

  const attitude = createAttitude();
  const tilt = new Euler();
  const facing = new Quaternion();
  const placeInstance = createInstancePlacer();

  let daylightBefore = -Infinity;

  return {
    update(time, daylight) {
      const wasJumpedTo = Math.abs(daylight - daylightBefore) > A_JUMP_OF_DAYLIGHT;
      daylightBefore = daylight;
      shadows.begin();
      for (const { mesh, beats, birds } of flocks) {
        for (let i = 0; i < birds.length; i++) {
          const { flight, roost, whereabouts, size } = birds[i];
          if (wasJumpedTo) settle(whereabouts, roost, daylight);
          followTheLight(whereabouts, flight, roost, time, daylight);
          findBird(whereabouts, flight, roost, time, attitude);
          const { x, y, z, yaw, pitch, bank, arm, hand, sweep, folded } = attitude;
          facing.setFromEuler(tilt.set(bank, yaw, pitch, 'YZX'));
          placeInstance(mesh, i, x, y, z, facing, size, size, size);
          beats.setXYZW(i, arm, hand, sweep, folded);
          // (by its perch its shadow is lost in the palm's)
          if (folded === 0) shadows.throwFrom(attitude);
        }
        mesh.instanceMatrix.needsUpdate = true;
        beats.needsUpdate = true;
      }
      shadows.end();
    },
  };
}
