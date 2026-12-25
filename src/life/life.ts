import type { IUniform, Scene } from 'three';
import type { Triple } from '../core/maths';
import type { RandomStreams } from '../core/random';
import type { GroundHeight, IslandRadius, Landmarks, Point } from '../world/landmarks';
import type { CoralHead } from '../world/reef/coral-heads';
import type { StandingRoom } from '../world/standing-room';
import type { DrawnGround } from '../world/touch-shades/cut-from-ground';
import { seaConfig } from '../sea/sea-config';
import { createButterflies } from './butterflies/butterflies';
import { createCrabs } from './crabs/crabs';
import { createDolphins } from './dolphins';
import { createFireflies } from './fireflies';
import { createButterflyfish } from './fish/butterflyfish-round-corals';
import { createSwimmingChromis } from './fish/chromis-swimming';
import { fishConfig } from './fish/fish-config';
import { createSwimmingGoatfish } from './fish/goatfish-swimming';
import { lifeConfig } from './life-config';
import type { Eye } from './part-round-the-eye';
import { createSeaBirds } from './sea-birds/sea-birds';
import { createTurtle } from './turtle/turtle';

export interface LifeDependencies {
  scene: Scene;
  /** Each kind of animal draws from a stream of its own, named for it. */
  randomStream: RandomStreams;
  groundHeight: GroundHeight;
  /** The ground's triangles, for what stands on them. */
  drawnGround: DrawnGround;
  /** What stands where, for what flies over it. */
  standingRoom: StandingRoom;
  /** Where each palm's fronds spring from (x, y, z): the birds roost there. */
  palmHearts: readonly Triple[];
  /** The uniforms every shader shares. */
  uniforms: Record<string, IUniform>;
  islandRadius: IslandRadius;
  /** The middle of the home islet. */
  home: Point;
  hut: Point;
  pier: Landmarks['pier'];
  /** The reef fish school round them. */
  coralHeads: readonly CoralHead[];
  coralThickets: readonly CoralHead[];
  maxAnisotropy: number;
}

export interface LifeFrame {
  /** Seconds on the scene's clock. */
  time: number;
  /** Seconds on the clock the waves run by, which stands still while the tests take a picture. */
  waveTime: number;
  dt: number;
  /** 0 at night to 1 in full day, and the other way about. */
  daylight: number;
  night: number;
  /** Height of the sea's surface where the turtle and the dolphins break it. */
  waterLevel: number;
  player: Eye;
}

export interface Life {
  update(frame: LifeFrame): void;
}

/** The animals: in the air, in the water and on the home islet. */
export function createLife(dependencies: LifeDependencies): Life {
  const { scene, randomStream, groundHeight, drawnGround, standingRoom, uniforms } = dependencies;
  const { islandRadius, home, hut, pier, coralHeads, coralThickets, maxAnisotropy } = dependencies;

  const seaBirds = createSeaBirds({
    scene,
    random: randomStream('sea birds'),
    roostRandom: randomStream("sea birds' roosts"),
    groundHeight,
    drawnGround,
    standingRoom,
    home,
    palmHearts: dependencies.palmHearts,
    uniforms,
  });
  const goatfish = createSwimmingGoatfish({
    scene,
    random: randomStream('fish'),
    groundHeight,
    home,
    pier,
  });
  const butterflyfish = createButterflyfish({
    scene,
    random: randomStream('reef fish'),
    heads: coralHeads,
  });
  const chromis = createSwimmingChromis({
    scene,
    random: randomStream('chromis'),
    groundHeight,
    heads: coralHeads,
    thickets: coralThickets,
  });
  const turtle = createTurtle({
    scene,
    random: randomStream('turtle'),
    groundHeight,
    sharpness: maxAnisotropy,
  });
  const crabs = createCrabs({
    scene,
    random: randomStream('crabs'),
    groundHeight,
    drawnGround,
    home,
    uniforms,
  });
  const butterflies = createButterflies({
    scene,
    random: randomStream('butterflies'),
    groundHeight,
    standingRoom,
    home,
  });
  const fireflies = createFireflies({
    scene,
    random: randomStream('fireflies'),
    groundHeight,
    home,
    hut,
  });
  const dolphins = lifeConfig.dolphins.areOut ? createDolphins({ scene, islandRadius }) : null;

  return {
    update({ time, waveTime, dt, daylight, night, waterLevel, player }) {
      seaBirds.update(time, daylight);
      const { within, furtherForEachMetreUp } = fishConfig.seenFromAbove;
      const eyeOverSea = player.y - seaConfig.level;
      const isAboveSea = eyeOverSea > 0;
      const fishSeenWithin = isAboveSea ? within + furtherForEachMetreUp * eyeOverSea : Infinity;
      goatfish.update(time, player, fishSeenWithin, isAboveSea);
      // By the waves' clock, so that they hold still with the waves while a picture is taken.
      butterflyfish.update(waveTime, player, fishSeenWithin, isAboveSea);
      chromis.update(waveTime, player, isAboveSea);
      crabs.update(dt, player);
      turtle.update(time, waterLevel, player);
      butterflies.update(time, daylight);
      fireflies.update(time, night);
      dolphins?.update(time, waterLevel);
    },
  };
}
