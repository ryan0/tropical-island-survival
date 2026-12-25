import { lengthOfSides, mixedColours, smoothstep, type Rgb } from '../../core/maths';
import { times } from '../../world/triples';
import type { FishKind, Station } from './fish-kind';
import { onAFin, scaleRim, upTheSide, withEye } from './fish-marks';

// Blue-green chromis (Chromis viridis): small, pale green, forked, a cloud of them over every head.

const BODY: readonly Station[] = [
  [0.5, -0.012, -0.026, 0.006],
  [0.455, 0.036, -0.058, 0.03],
  [0.39, 0.078, -0.086, 0.048],
  [0.29, 0.116, -0.114, 0.062],
  [0.16, 0.135, -0.13, 0.066],
  [0.03, 0.127, -0.126, 0.058],
  [-0.1, 0.095, -0.1, 0.042],
  [-0.2, 0.058, -0.062, 0.026],
  [-0.29, 0.038, -0.04, 0.014],
];
const BACK: Rgb = [0.19, 0.48, 0.4];
const SIDE: Rgb = [0.36, 0.64, 0.54];
const BELLY: Rgb = [0.6, 0.76, 0.7];
const FIN: Rgb = [0.24, 0.52, 0.56];

function paintChromis(x: number, y: number): Rgb {
  const up = upTheSide(BODY, x, y);
  let colour = mixedColours(BELLY, SIDE, smoothstep(0.05, 0.4, up));
  colour = mixedColours(colour, BACK, smoothstep(0.55, 1, up));
  colour = times(colour, 1 - 0.26 * scaleRim(x, y, 0.036) * smoothstep(0.36, 0.28, x));
  // (the gill's edge)
  const fromGill = Math.abs(lengthOfSides(x - 0.42, y + 0.01) - 0.17);
  colour = times(colour, 1 - 0.3 * smoothstep(0.012, 0, fromGill) * smoothstep(0.3, 0.24, x));
  const onFin = onAFin(up, x, [-0.28, -0.33]);
  const rays = 0.84 + 0.16 * Math.sin((y - 0.35 * x) * 260);
  colour = mixedColours(colour, times(FIN, rays), onFin);
  // (a line of blue from the eye to the lip)
  const toLip = Math.abs(y - 0.02 - 0.42 * (0.39 - x));
  colour = mixedColours(
    colour,
    [0.2, 0.55, 0.8],
    smoothstep(0.007, 0, toLip) * smoothstep(0.4, 0.42, x),
  );
  return withEye(colour, x, y, [0.385, 0.018], 0.036, [0.5, 0.66, 0.66]);
}

export const CHROMIS: FishKind = {
  body: BODY,
  fins: [
    [
      [0.22, 0.12, 0.2, 0.14],
      [0.06, 0.12, 0.04, 0.166],
      [-0.06, 0.1, -0.09, 0.158],
      [-0.13, 0.07, -0.185, 0.148],
      [-0.18, 0.05, -0.19, 0.075],
    ],
    [
      [-0.02, -0.11, -0.04, -0.14],
      [-0.09, -0.09, -0.14, -0.158],
      [-0.16, -0.06, -0.19, -0.095],
    ],
    [
      [-0.27, -0.036, -0.5, -0.135],
      [-0.28, -0.015, -0.4, -0.045],
      [-0.28, 0.0, -0.37, 0.0],
      [-0.28, 0.015, -0.4, 0.045],
      [-0.27, 0.036, -0.5, 0.135],
    ],
  ],
  sideFin: {
    stations: [
      [0.225, 0.0, 0.09, 0.02],
      [0.22, -0.02, 0.075, -0.02],
      [0.215, -0.045, 0.11, -0.06],
    ],
    standsOut: 0.06,
  },
  paint: paintChromis,
};
