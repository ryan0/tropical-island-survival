import { cloudsConfig as config } from './clouds-config';
import { skyConfig } from './sky-config';

/** Where the cloud field has got to at one moment. */
export interface CloudMoment {
  /** How cloudy it is: 0 is a clear sky, 1 the full field of cumulus and towers. */
  cloudCover: number;
  /**
   * The field's two clocks, in seconds at the usual breeze: how far it has drifted with the wind,
   * and how far its clouds have boiled (changed shape).
   */
  drift: number;
  boil: number;
}

/** How fast the drift clock runs in a wind of this strength. */
export function driftSpeed(wind: number): number {
  return config.driftSpeed * Math.pow(wind / skyConfig.wind.usualBreeze, 1.3);
}

/** How fast the boil clock runs. */
export function boilSpeed(wind: number): number {
  return (
    config.boilSpeedInCalm +
    config.boilSpeedFromWind * Math.pow(wind / skyConfig.wind.usualBreeze, 1.6)
  );
}
