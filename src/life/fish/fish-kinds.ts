import { clamp, lengthOfSides, mix, mixedColours, type Rgb, smoothstep } from '../../core/maths';

// The three kinds of fish, each as seen from its side: its outline, its fins and how it is marked. All is
// in lengths of the fish, nose towards +x at 0.5 and the ends of its tail at -0.5, belly down; taken from
// photographs of the real kinds, which are not shipped.

/** The body at one place along it: how high its back is, how low its belly, and half its width. */
export type Station = readonly [x: number, back: number, belly: number, halfWidth: number];

/** A fin at one place along its foot: the foot, and the outer edge over it. */
export type FinStation = readonly [footX: number, footY: number, edgeX: number, edgeY: number];

export interface FishKind {
  /** From the nose to the root of the tail. */
  body: readonly Station[];
  /** The fins in the fish's middle plane, its tail the last of them. */
  fins: readonly (readonly FinStation[])[];
  /** The fin on each side behind the gill, folded out from the body by this much at its edge. */
  sideFin: { stations: readonly FinStation[]; standsOut: number };
  /** The colour of its side at a point. */
  paint: (x: number, y: number) => Rgb;
}

const darkened = ([red, green, blue]: Rgb, by: number): Rgb => [red * by, green * by, blue * by];

/** 1 inside an ellipse round a point and 0 outside, over a soft edge. */
function spot(x: number, y: number, middle: readonly [number, number], reach: number, tall = 1) {
  return smoothstep(1.15, 0.85, lengthOfSides(x - middle[0], (y - middle[1]) / tall) / reach);
}

/** How far up the side a point is: 0 at the belly's line and 1 at the back's; beyond them it is on a fin. */
function upTheSide(body: readonly Station[], x: number, y: number): number {
  let next = body.findIndex(([at]) => at <= x);
  if (next === -1) next = body.length - 1;
  if (next === 0) next = 1;
  const [fromX, fromBack, fromBelly] = body[next - 1];
  const [toX, toBack, toBelly] = body[next];
  const share = clamp((x - fromX) / (toX - fromX), 0, 1);
  const back = mix(fromBack, toBack, share);
  const belly = mix(fromBelly, toBelly, share);
  return (y - belly) / (back - belly);
}

/** Rows of scales, each row half a scale on from the next: 0 in the middle of one, 1 at its rim. */
function scaleRim(x: number, y: number, size: number): number {
  const row = Math.floor(y / (0.8 * size));
  const alongRow = x / size + (row % 2 === 0 ? 0 : 0.5);
  const across = alongRow - Math.floor(alongRow) - 0.5;
  const down = y / (0.8 * size) - row - 0.5;
  return smoothstep(0.32, 0.56, lengthOfSides(across, down));
}

const BLACK: Rgb = [0.03, 0.03, 0.04];

/** An eye: a black pupil in a ring. */
function withEye(
  colour: Rgb,
  x: number,
  y: number,
  at: readonly [number, number],
  reach: number,
  ring: Rgb,
): Rgb {
  const ringed = mixedColours(colour, ring, spot(x, y, at, reach));
  return mixedColours(ringed, BLACK, spot(x, y, at, 0.58 * reach));
}

// ---- threadfin butterflyfish (Chaetodon auriga): a white disc with a snout, lined in chevrons, its stern yellow ----

const BUTTERFLYFISH_BODY: readonly Station[] = [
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
  colour = mixedColours(colour, darkened(CHEVRON, 0.7), 0.72 * smoked);
  colour = mixedColours(colour, STERN_YELLOW, smoothstep(0.012, -0.012, beforeStern));
  // (and the fin under it, by its rim)
  const lowFin =
    smoothstep(0.02, -0.03, upTheSide(BUTTERFLYFISH_BODY, x, y)) * smoothstep(0.06, 0, x);
  colour = mixedColours(colour, STERN_YELLOW, lowFin);
  colour = mixedColours(colour, BLACK, spot(x, y, [-0.205, 0.255], 0.036, 0.62));
  colour = mixedColours(
    colour,
    darkened(STERN_YELLOW, 0.3),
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

const BUTTERFLYFISH: FishKind = {
  body: BUTTERFLYFISH_BODY,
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

// ---- blue-green chromis (Chromis viridis): small, pale green, forked, a cloud of them over every head ----

const CHROMIS_BODY: readonly Station[] = [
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
const CHROMIS_BACK: Rgb = [0.19, 0.48, 0.4];
const CHROMIS_SIDE: Rgb = [0.36, 0.64, 0.54];
const CHROMIS_BELLY: Rgb = [0.6, 0.76, 0.7];
const CHROMIS_FIN: Rgb = [0.24, 0.52, 0.56];

function paintChromis(x: number, y: number): Rgb {
  const up = upTheSide(CHROMIS_BODY, x, y);
  let colour = mixedColours(CHROMIS_BELLY, CHROMIS_SIDE, smoothstep(0.05, 0.4, up));
  colour = mixedColours(colour, CHROMIS_BACK, smoothstep(0.55, 1, up));
  colour = darkened(colour, 1 - 0.26 * scaleRim(x, y, 0.036) * smoothstep(0.36, 0.28, x));
  // (the gill's edge)
  const fromGill = Math.abs(lengthOfSides(x - 0.42, y + 0.01) - 0.17);
  colour = darkened(colour, 1 - 0.3 * smoothstep(0.012, 0, fromGill) * smoothstep(0.3, 0.24, x));
  const onFin = Math.max(
    smoothstep(1, 1.12, up),
    smoothstep(0, -0.12, up),
    smoothstep(-0.28, -0.33, x),
  );
  const rays = 0.84 + 0.16 * Math.sin((y - 0.35 * x) * 260);
  colour = mixedColours(colour, darkened(CHROMIS_FIN, rays), onFin);
  // (a line of blue from the eye to the lip)
  const toLip = Math.abs(y - 0.02 - 0.42 * (0.39 - x));
  colour = mixedColours(
    colour,
    [0.2, 0.55, 0.8],
    smoothstep(0.007, 0, toLip) * smoothstep(0.4, 0.42, x),
  );
  return withEye(colour, x, y, [0.385, 0.018], 0.036, [0.5, 0.66, 0.66]);
}

const CHROMIS: FishKind = {
  body: CHROMIS_BODY,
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

// ---- yellowstripe goatfish (Mulloidichthys flavolineatus): long and silver, the school over a lagoon's sand ----

const GOATFISH_BODY: readonly Station[] = [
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
const GOATFISH_BACK: Rgb = [0.3, 0.35, 0.3];
const GOATFISH_SIDE: Rgb = [0.6, 0.65, 0.63];
const GOATFISH_BELLY: Rgb = [0.78, 0.8, 0.79];
const GOATFISH_STRIPE: Rgb = [0.72, 0.56, 0.14];

function paintGoatfish(x: number, y: number): Rgb {
  const up = upTheSide(GOATFISH_BODY, x, y);
  let colour = mixedColours(GOATFISH_BELLY, GOATFISH_SIDE, smoothstep(0.15, 0.5, up));
  colour = mixedColours(colour, GOATFISH_BACK, smoothstep(0.6, 0.95, up));
  colour = darkened(colour, 1 - 0.13 * scaleRim(x, y, 0.03) * smoothstep(0.34, 0.27, x));
  const fromStripe = Math.abs(y - 0.016) / 0.012;
  const stripe =
    smoothstep(1.5, 0.3, fromStripe) * smoothstep(0.36, 0.3, x) * smoothstep(-0.4, -0.25, x);
  colour = mixedColours(colour, GOATFISH_STRIPE, 0.75 * stripe);
  colour = mixedColours(colour, BLACK, 0.8 * spot(x, y, [0.1, 0.014], 0.026, 0.5));
  const onFin = Math.max(
    smoothstep(1, 1.12, up),
    smoothstep(0, -0.12, up),
    smoothstep(-0.32, -0.36, x),
  );
  const rays = 0.92 + 0.08 * Math.sin((y - 0.5 * x) * 300);
  colour = mixedColours(colour, darkened([0.47, 0.5, 0.48], rays), onFin);
  return withEye(colour, x, y, [0.385, 0.012], 0.024, [0.66, 0.62, 0.5]);
}

const GOATFISH: FishKind = {
  body: GOATFISH_BODY,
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

export const fishKinds = {
  butterflyfish: BUTTERFLYFISH,
  chromis: CHROMIS,
  goatfish: GOATFISH,
} satisfies Record<string, FishKind>;
