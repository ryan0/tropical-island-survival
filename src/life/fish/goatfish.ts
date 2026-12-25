import { mixedColours, smoothstep, type Rgb } from '../../core/maths';
import { times } from '../../world/triples';
import type { FishKind, Station } from './fish-kind';
import { BLACK, onAFin, scaleRim, spot, upTheSide, withEye } from './fish-marks';

// Yellowstripe goatfish (Mulloidichthys flavolineatus): long and silver, the school over a lagoon's sand.

const BODY: readonly Station[] = [
  [0.5, -0.026, -0.04, 0.008],
  [0.46, 0.012, -0.062, 0.03],
  [0.4, 0.045, -0.074, 0.043],
  [0.31, 0.073, -0.08, 0.054],
  [0.17, 0.085, -0.08, 0.058],
  [0.02, 0.078, -0.075, 0.053],
  [-0.13, 0.057, -0.057, 0.04],
  [-0.25, 0.034, -0.034, 0.024],
  [-0.33, 0.026, -0.026, 0.012],
];
const BACK: Rgb = [0.3, 0.35, 0.3];
const SIDE: Rgb = [0.6, 0.65, 0.63];
const BELLY: Rgb = [0.78, 0.8, 0.79];
const STRIPE: Rgb = [0.72, 0.56, 0.14];

function paintGoatfish(x: number, y: number): Rgb {
  const up = upTheSide(BODY, x, y);
  let colour = mixedColours(BELLY, SIDE, smoothstep(0.15, 0.5, up));
  colour = mixedColours(colour, BACK, smoothstep(0.6, 0.95, up));
  colour = times(colour, 1 - 0.13 * scaleRim(x, y, 0.03) * smoothstep(0.34, 0.27, x));
  const fromStripe = Math.abs(y - 0.016) / 0.012;
  const stripe =
    smoothstep(1.5, 0.3, fromStripe) * smoothstep(0.36, 0.3, x) * smoothstep(-0.4, -0.25, x);
  colour = mixedColours(colour, STRIPE, 0.75 * stripe);
  colour = mixedColours(colour, BLACK, 0.8 * spot(x, y, [0.1, 0.014], 0.026, 0.5));
  const onFin = onAFin(up, x, [-0.32, -0.36]);
  const rays = 0.92 + 0.08 * Math.sin((y - 0.5 * x) * 300);
  colour = mixedColours(colour, times([0.47, 0.5, 0.48], rays), onFin);
  return withEye(colour, x, y, [0.385, 0.012], 0.024, [0.66, 0.62, 0.5]);
}

export const GOATFISH: FishKind = {
  body: BODY,
  fins: [
    [
      [0.21, 0.07, 0.19, 0.09],
      [0.17, 0.07, 0.125, 0.155],
      [0.05, 0.065, 0.045, 0.085],
    ],
    [
      [-0.08, 0.055, -0.1, 0.118],
      [-0.14, 0.045, -0.17, 0.07],
      [-0.19, 0.035, -0.21, 0.045],
    ],
    [
      [-0.08, -0.055, -0.11, -0.108],
      [-0.14, -0.045, -0.17, -0.068],
      [-0.19, -0.035, -0.21, -0.045],
    ],
    [
      [-0.31, -0.024, -0.5, -0.105],
      [-0.32, -0.01, -0.42, -0.034],
      [-0.32, 0.0, -0.385, 0.0],
      [-0.32, 0.01, -0.42, 0.034],
      [-0.31, 0.024, -0.5, 0.105],
    ],
  ],
  sideFin: {
    stations: [
      [0.26, -0.03, 0.16, -0.012],
      [0.255, -0.04, 0.13, -0.05],
      [0.25, -0.055, 0.16, -0.085],
    ],
    standsOut: 0.05,
  },
  paint: paintGoatfish,
};
