import type { IUniform } from 'three';
import { clamp, lengthOfSides, mix } from '../core/maths';
import { within } from '../core/random';
import type { WaveModel } from '../sea/wave-model';
import type { GroundHeight } from '../world/landmarks';
import { footprintsConfig as config } from './footprints-config';
import type { Player } from './player';
import { createPrintsInSand, type PrintsInSandDependencies } from './prints-in-sand';

export interface FootprintsDependencies extends PrintsInSandDependencies {
  groundHeight: GroundHeight;
  waves: WaveModel;
  uniforms: Record<string, IUniform> & { uTime: { value: number }; uWind: { value: number } };
  player: Pick<Player, 'position' | 'groundHeight' | 'isIntroRunning' | 'isFlying'>;
}

export interface Footprints {
  update(): void;
}

const [lowestSand, highestSand] = config.sandyGround;

/** The prints of the player's bare feet in the sand, a stride apart, left and right; the swash takes them. */
export function createFootprints(dependencies: FootprintsDependencies): Footprints {
  const { random, groundHeight, waves, player, uniforms } = dependencies;
  const { position } = player;
  const prints = createPrintsInSand(dependencies);

  // For each print: where it lies, how high, and whether the water has been over it.
  const placesXZ = new Float32Array(config.count * 2);
  const heights = new Float32Array(config.count);
  const isGone = new Uint8Array(config.count).fill(1);
  const lastStride = { x: position.x, z: position.z };
  let printsLeft = 0;
  let side = 1;
  let newestPicture = 0;
  let lookedAt = 0;

  function leavePrint(stepX: number, stepZ: number, stepLength: number): void {
    side = -side;
    const turn = side * (config.toesOut + within(random, [-config.toesStray, config.toesStray]));
    const goesX = stepX / stepLength;
    const goesZ = stepZ / stepLength;
    // (the way the toes point, and the way to the foot's right: the walker's own, turned out)
    const headingX = goesX * Math.cos(turn) - goesZ * Math.sin(turn);
    const headingZ = goesZ * Math.cos(turn) + goesX * Math.sin(turn);
    const aside = side * config.footFromMiddle + within(random, [-config.strays, config.strays]);
    const x = position.x - goesZ * aside;
    const z = position.z + goesX * aside;
    const height = groundHeight(x, z);
    // (never the same picture twice running)
    const { dry } = config.picture;
    newestPicture = (newestPicture + 1 + Math.floor(random() * (dry - 1))) % dry;

    const print = printsLeft % config.count;
    prints.lay({
      x,
      height,
      z,
      headingX,
      headingZ,
      size: within(random, config.size),
      picture: newestPicture,
      side,
      number: printsLeft,
    });
    placesXZ[print * 2] = x;
    placesXZ[print * 2 + 1] = z;
    heights[print] = height;
    isGone[print] = 0;
    printsLeft++;
  }

  function isWaterOver(print: number): boolean {
    const height = heights[print];
    if (height < mix(...config.waterLapsTo, clamp(uniforms.uWind.value, 0, 1))) return true;
    waves.heightAt(placesXZ[print * 2], placesXZ[print * 2 + 1], uniforms.uTime.value);
    return waves.spot.runUp > height;
  }

  return {
    update() {
      const stepX = position.x - lastStride.x;
      const stepZ = position.z - lastStride.z;
      const stepLength = lengthOfSides(stepX, stepZ);
      if (stepLength > config.stride) {
        lastStride.x = position.x;
        lastStride.z = position.z;
        const ground = groundHeight(position.x, position.z);
        const isSand = ground > lowestSand && ground < highestSand;
        // Not where the player stands on something built over the ground.
        const isStandingOnIt = player.groundHeight === ground;
        if (!player.isIntroRunning && !player.isFlying && isSand && isStandingOnIt) {
          leavePrint(stepX, stepZ, stepLength);
        }
      }
      prints.stepsTaken.value = printsLeft - 1 + Math.min(1, stepLength / config.stride);

      for (let look = 0; look < config.lookedAtEachFrame; look++) {
        lookedAt = (lookedAt + 1) % config.count;
        const print = lookedAt;
        if (isGone[print] === 1 || !isWaterOver(print)) continue;

        isGone[print] = 1;
        prints.wash(print, uniforms.uTime.value);
      }
    },
  };
}
