import type { Moment } from '../core/moment';
import { createDayCycle, type DayCycle } from './day-cycle';
import { createSkyLight, type LightOfDay, type SkyLightUniforms } from './sky-light';

export interface Day {
  /** How the day runs, and what hurries it or holds it. */
  readonly cycle: DayCycle;
  /** The light it gives, as of the last update, and the same for the shaders. */
  readonly light: LightOfDay;
  readonly uniforms: SkyLightUniforms;
  /** Takes the day on by a frame, and tells the moment of its light. */
  update(
    moment: Pick<Moment, 'dt' | 'realSeconds' | 'isClockStopped'> &
      Pick<LightOfDay, 'daylight' | 'night' | 'sunElevation'>,
  ): void;
}

/** The day as it runs, and the light of each time of it. `nameplate` names the time. */
export function createDay(nameplate: HTMLElement): Day {
  const cycle = createDayCycle();
  const skyLight = createSkyLight();
  const { light } = skyLight;

  return {
    cycle,
    light,
    uniforms: skyLight.uniforms,

    update(moment) {
      cycle.update(moment.dt, moment.realSeconds, moment.isClockStopped);
      skyLight.update(
        cycle.sunHeight(),
        cycle.isMorning(),
        cycle.moonHeight(),
        cycle.moonAlongArc(),
      );
      moment.daylight = light.daylight;
      moment.night = light.night;
      moment.sunElevation = light.sunElevation;
      nameplate.textContent = light.timeOfDay;
    },
  };
}
