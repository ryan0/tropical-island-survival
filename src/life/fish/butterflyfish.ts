import { mix, mixedColours, smoothstep, type Rgb } from '../../core/maths';
import { times } from '../../world/triples';
import type { FishKind, Station } from './fish-kind';
import { BLACK, spot, upTheSide, withEye } from './fish-marks';

// Threadfin butterflyfish (Chaetodon auriga): a white disc with a snout, lined in chevrons, its stern yellow.

const BODY: readonly Station[] = [
  [0.5, -0.052, -0.066, 0.004],
  [0.44, -0.022, -0.088, 0.018],
  [0.385, 0.03, -0.105, 0.03],
  [0.32, 0.115, -0.145, 0.042],
  [0.24, 0.185, -0.185, 0.052],
  [0.13, 0.232, -0.212, 0.056],
  [0, 0.24, -0.218, 0.052],
  [-0.12, 0.21, -0.2, 0.042],
  [-0.22, 0.15, -0.155, 0.03],
  [-0.3, 0.078, -0.085, 0.019],
  [-0.35, 0.05, -0.055, 0.011],
];
const SNOW: Rgb = [0.72, 0.75, 0.77];
const SNOUT: Rgb = [0.6, 0.62, 0.64];
const STERN_YELLOW: Rgb = [0.84, 0.64, 0.09];
const CHEVRON: Rgb = [0.17, 0.15, 0.24];

function paintButterflyfish(x: number, y: number): Rgb {
  // The lines lean back on the shoulder, and behind a slanting border run down and back to the belly.
  const behindTheBorder = smoothstep(-0.006, 0.006, 0.06 - 0.6 * y - x);
  const shoulderLines = Math.sin((1.2 * x - 0.55 * y) * 118);
  const flankLines = Math.sin((0.62 * x - y) * 150);
  const lines = mix(shoulderLines, flankLines, behindTheBorder);
  const lined =
    smoothstep(0.35, 0.95, lines) * smoothstep(0.33, 0.25, x) * smoothstep(-0.2, -0.13, y);
  let colour = mixedColours(SNOW, CHEVRON, 0.72 * lined);

  // The stern is yellow behind a line from the back to the tail's root, with the dark smoked up to it.
  const beforeStern = x + 0.27 - 0.86 * Math.max(y, -0.04);
  const smoked = smoothstep(0.15, 0, beforeStern) * smoothstep(0.02, 0.12, y);
  colour = mixedColours(colour, times(CHEVRON, 0.7), 0.72 * smoked);
  colour = mixedColours(colour, STERN_YELLOW, smoothstep(0.012, -0.012, beforeStern));
  // (and the fin under it, by its rim)
  const lowFin = smoothstep(0.02, -0.03, upTheSide(BODY, x, y)) * smoothstep(0.06, 0, x);
  colour = mixedColours(colour, STERN_YELLOW, lowFin);
  colour = mixedColours(colour, BLACK, spot(x, y, [-0.205, 0.255], 0.036, 0.62));
  colour = mixedColours(
    colour,
    times(STERN_YELLOW, 0.3),
    smoothstep(0.008, 0, Math.abs(x + 0.465)) * 0.8,
  );

  // The black bar through the eye, narrow above it and broad under it.
  const barMiddle = 0.345 + 0.16 * y;
  const barHalf = mix(0.045, 0.017, smoothstep(-0.05, 0.08, y));
  colour = mixedColours(colour, SNOUT, smoothstep(0.36, 0.4, x));
  colour = mixedColours(
    colour,
    BLACK,
    smoothstep(barHalf + 0.008, barHalf - 0.008, Math.abs(x - barMiddle)),
  );
  return withEye(colour, x, y, [0.352, 0.022], 0.02, [0.2, 0.2, 0.22]);
}

export const BUTTERFLYFISH: FishKind = {
  body: BODY,
  fins: [
    [
      [0.22, 0.18, 0.2, 0.215],
      [0.12, 0.22, 0.1, 0.272],
      [0, 0.23, -0.02, 0.296],
      [-0.1, 0.2, -0.13, 0.303],
      [-0.18, 0.16, -0.23, 0.295],
      [-0.24, 0.12, -0.285, 0.255],
      [-0.3, 0.06, -0.325, 0.12],
    ],
    // (the thread the kind is named for)
    [
      [-0.24, 0.285, -0.23, 0.297],
      [-0.4, 0.318, -0.4, 0.32],
    ],
    [
      [0.02, -0.2, 0.0, -0.226],
      [-0.08, -0.2, -0.1, -0.266],
      [-0.17, -0.17, -0.21, -0.272],
      [-0.24, -0.12, -0.285, -0.23],
      [-0.3, -0.07, -0.33, -0.12],
    ],
    [
      [-0.33, -0.05, -0.48, -0.13],
      [-0.33, -0.02, -0.492, -0.055],
      [-0.33, 0.02, -0.492, 0.055],
      [-0.33, 0.05, -0.48, 0.13],
    ],
  ],
  sideFin: {
    stations: [
      [0.22, -0.05, 0.12, 0.0],
      [0.215, -0.075, 0.1, -0.045],
      [0.21, -0.1, 0.12, -0.105],
    ],
    standsOut: 0.05,
  },
  paint: paintButterflyfish,
};
