import type { Scene } from 'three';
import { clamp, lengthOfSides } from '../../core/maths';
import { partRoundTheEye, type Eye } from '../part-round-the-eye';
import { yawAlong } from '../yaw-along';
import { fishConfig } from './fish-config';
import { createFishInSight } from './fish-in-sight';
import { GOATFISH } from './goatfish';
import {
  createGoatfishSchools,
  type Goatfish,
  type GoatfishSchoolsDependencies,
  type School,
} from './goatfish-schools';

// The goatfish over the lagoon's sand: each circles the middle of its school (goatfish-schools.ts), between the
// ground and the surface.

export interface SwimmingGoatfish {
  /** Only the fish within `seenWithin` of the eye are drawn. */
  update(time: number, eye: Eye, seenWithin: number, isEyeAboveSea: boolean): void;
}

const config = fishConfig.goatfish;
// A fish is drawn pointing at where it will be this much later.
const SECONDS_AHEAD = 0.2;
// How much of its distance from the school's spot a fish keeps when it has strayed out of its
// depth, and the ground it is then taken to swim over if even that is too shallow.
const KEPT_WHEN_OUT_OF_DEPTH = 0.25;
const GROUND_IF_STILL_TOO_SHALLOW = -0.9;

/** Where a goatfish swims at a time, by the way of its school and its own round it. */
function findSpot(one: Goatfish, time: number, spot: { x: number; z: number }): void {
  const { school } = one;
  const angle = one.pace * time * one.paceVariation + one.phase;
  const middleX = school.x + school.reachX * Math.sin(school.paceX * time + school.phaseX);
  const middleZ = school.z + school.reachZ * Math.cos(school.paceZ * time + school.phaseZ);
  spot.x = middleX + one.circle * Math.cos(angle) + 0.8 * Math.sin(2.3 * angle + one.phase);
  spot.z = middleZ + one.circle * Math.sin(angle * 0.8 + one.phase);
}

/** Brings a fish that has strayed out of its depth back towards its school's spot. */
function drawTowards(school: School, spot: { x: number; z: number }): void {
  spot.x = school.x + (spot.x - school.x) * KEPT_WHEN_OUT_OF_DEPTH;
  spot.z = school.z + (spot.z - school.z) * KEPT_WHEN_OUT_OF_DEPTH;
}

export function createSwimmingGoatfish({
  scene,
  ...dependencies
}: GoatfishSchoolsDependencies & { scene: Scene }): SwimmingGoatfish {
  const { groundHeight } = dependencies;
  const fish = createGoatfishSchools(dependencies);
  const inSight = createFishInSight(scene, 'goatfish', GOATFISH, fish.length);
  const place = { x: 0, y: 0, z: 0 };
  const ahead = { x: 0, z: 0 };

  return {
    update(time, eye, seenWithin, isEyeAboveSea) {
      inSight.begin(time, isEyeAboveSea);
      const drawnWithin = Math.min(config.shownWithin, seenWithin);
      for (const one of fish) {
        const { school, phase } = one;
        findSpot(one, time, place);
        if (lengthOfSides(place.x - eye.x, place.z - eye.z) > drawnWithin) continue;
        findSpot(one, time + SECONDS_AHEAD, ahead);

        let ground = groundHeight(place.x, place.z);
        if (ground > config.shallowestGround || ground < school.deepestGround) {
          drawTowards(school, place);
          drawTowards(school, ahead);
          ground = groundHeight(place.x, place.z);
          if (ground > config.shallowestGround) ground = GROUND_IF_STILL_TOO_SHALLOW;
        }

        const lowest = ground + config.clearOfGround;
        const room = Math.max(0, config.belowSurface - lowest);
        place.y = lowest + room * (0.5 + 0.4 * Math.sin(time * 0.7 + phase * 3));
        const wiggle = 0.05 * Math.sin(time * 9 + phase);
        const yaw = yawAlong(ahead.x - place.x, ahead.z - place.z) + wiggle;
        partRoundTheEye(eye, place, config.partsRound);
        place.y = clamp(place.y, lowest, Math.max(lowest, config.belowSurface));
        inSight.put(place, yaw, 0, one.length);
      }
      inSight.end();
    },
  };
}
