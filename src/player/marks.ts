import type { Camera } from 'three';
import type { Moment } from '../core/moment';
import type { SharedUniforms } from '../core/shared-uniforms';
import { createWake, type Wake } from '../sea/wake';
import { createBody, type Body } from './body';
import { createFootprints, type FootprintsDependencies } from './footprints';
import type { Player } from './player';

export interface MarksDependencies extends FootprintsDependencies {
  uniforms: FootprintsDependencies['uniforms'] & SharedUniforms;
  player: Player;
  camera: Camera;
}

export interface Marks {
  readonly wake: Wake;
  readonly body: Body;
  /** Once a frame, when the player stands where he will be in it. */
  update(moment: Pick<Moment, 'sinceStart' | 'dt'>): void;
}

/** What the world shows of the player: his prints in the sand, his wake in the water, and his shadow. */
export function createMarks(dependencies: MarksDependencies): Marks {
  const { uniforms, player, camera } = dependencies;
  const footprints = createFootprints(dependencies);
  const wake = createWake({ uniforms, player });
  const body = createBody({ uniforms, player, camera });

  return {
    wake,
    body,

    update({ sinceStart, dt }) {
      footprints.update();
      wake.update(sinceStart, dt);
      body.update();
    },
  };
}
