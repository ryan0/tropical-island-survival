import type { IUniform, Scene } from 'three';
import type { Triple } from '../core/maths';
import type { Moment } from '../core/moment';
import type { RandomStreams } from '../core/random';
import type { GroundHeight, IslandRadius, Landmarks, Point } from '../world/landmarks';
import type { CoralHead } from '../world/reef/coral-heads';
import type { StandingRoom } from '../world/standing-room';
import type { DrawnGround } from '../world/touch-shades/cut-from-ground';
import { seaConfig } from '../sea/sea-config';
import type { WaveModel } from '../sea/wave-model';
import { createButterflies } from './butterflies/butterflies';
import { createCrabs } from './crabs/crabs';
import { createDolphins } from './dolphins';
import { createFireflies } from './fireflies';
import { createButterflyfish } from './fish/butterflyfish-round-corals';
import { createSwimmingChromis } from './fish/chromis-swimming';
import { fishConfig } from './fish/fish-config';
import { createSwimmingGoatfish } from './fish/goatfish-swimming';
import { lifeConfig } from './life-config';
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
  waves: Pick<WaveModel, 'heightAt'>;
  maxAnisotropy: number;
}

export interface Life {
  update(
    moment: Pick<Moment, 'sinceStart' | 'time' | 'dt' | 'daylight' | 'night' | 'cameraPosition'>,
  ): void;
}

/** The animals: in the air, in the water and on the home islet. */
export function createLife(dependencies: LifeDependencies): Life {
  const { scene, randomStream, groundHeight, drawnGround, standingRoom, uniforms } = dependencies;
  const { islandRadius, home, hut, pier, coralHeads, coralThickets, maxAnisotropy } = dependencies;
  const { waves } = dependencies;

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

  // The turtle and the dolphins break the surface at the height the sea has off the pier's end.
  const waterLevelX = pier.x + 2.3;
  const waterLevelZ = pier.z0 + pier.length - 3;

  return {
    update({ sinceStart, time, dt, daylight, night, cameraPosition }) {
      const waterLevel = waves.heightAt(waterLevelX, waterLevelZ, time);
      seaBirds.update(sinceStart, daylight);
      const { within, furtherForEachMetreUp } = fishConfig.seenFromAbove;
      const eyeOverSea = cameraPosition.y - seaConfig.level;
      const isAboveSea = eyeOverSea > 0;
      const fishSeenWithin = isAboveSea ? within + furtherForEachMetreUp * eyeOverSea : Infinity;
      goatfish.update(sinceStart, cameraPosition, fishSeenWithin, isAboveSea);
      // By the waves' clock, so that they hold still with the waves while a picture is taken.
      butterflyfish.update(time, cameraPosition, fishSeenWithin, isAboveSea);
      chromis.update(time, cameraPosition, isAboveSea);
      crabs.update(dt, cameraPosition);
      turtle.update(sinceStart, waterLevel, cameraPosition);
      butterflies.update(sinceStart, daylight);
      fireflies.update(sinceStart, night);
      dolphins?.update(sinceStart, waterLevel);
    },
  };
}
