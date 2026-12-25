import type { Texture } from 'three';
import { clamp, lengthOfSides, mix, mixedColours, type Rgb, smoothstep } from '../../core/maths';
import type { Random } from '../../core/random';
import { times } from '../../world/triples';
import { createSkinPicture } from '../skin-picture';

// The markings of a green turtle, painted from photographs of living ones, which are not shipped: a shell of
// plates, five down the back, four to each side of them and a ring of small ones round the rim, each streaked
// with amber from the corner it grows from; and dark scales edged with cream on its head and limbs. One picture
// holds them all, in three bands: the shell, of which one side is painted and both wear it; a limb, from its
// root to its tip and from its leading edge to its trailing one; and the head with its neck, from the neck to
// the beak and from the throat up to the crown.

// (the turtle goes round a swimmer: from as near as it comes, a dot of this is about a dot of the screen)
const PICTURE_SIZE = 384;
/** Where each band lies in the picture, from its foot to its top. */
const TURTLE_BANDS = {
  shell: [0, 0.5],
  limb: [0.5, 0.75],
  head: [0.75, 1],
} as const;
export type TurtleBand = keyof typeof TURTLE_BANDS;

/** Half the shell's width (m), from its front to its tail in even steps. */
const HALF_WIDTHS = [0.13, 0.27, 0.36, 0.41, 0.435, 0.44, 0.425, 0.39, 0.33, 0.25, 0.15, 0.04];
export const SHELL_LENGTH = 1.05;

/** What a list of values taken in even steps comes to, a share of the way along it. */
export function valueAlong(list: readonly number[], share: number): number {
  const at = clamp(share, 0, 1) * (list.length - 1);
  const before = Math.min(list.length - 2, Math.floor(at));
  return mix(list[before], list[before + 1], at - before);
}

export function halfWidthOfShell(along: number): number {
  return valueAlong(HALF_WIDTHS, along);
}

/** The small plates round the rim begin this far out, and there are so many down each side. */
const RIM = { from: 0.87, plates: 11 };
/** The plates down the back: how many, and half their width (m) at their ends and at their middles. */
const BACK = { plates: 5, halfWidths: [0.1, 0.165] } as const;
/** The seams between the plates beside them lean to the tail by so much for each metre out. */
const SEAMS_LEAN = 0.16;
const SEAM_WIDTH = 0.0036;
const STREAKS = { across: 8.5, length: 0.2 };

const SHELL = {
  dark: [0.17, 0.1, 0.055] as Rgb,
  amber: [0.46, 0.27, 0.12] as Rgb,
  olive: [0.33, 0.31, 0.17] as Rgb,
  seam: [0.5, 0.42, 0.27] as Rgb,
};
const SCALES = {
  dark: [0.17, 0.115, 0.07] as Rgb,
  warm: [0.36, 0.22, 0.11] as Rgb,
  edge: [0.82, 0.75, 0.54] as Rgb,
  cream: [0.86, 0.8, 0.6] as Rgb,
  skin: [0.36, 0.33, 0.24] as Rgb,
  eye: [0.03, 0.03, 0.03] as Rgb,
};

/** Chance that is the same each time it is asked for the same numbers. */
function chanceAt(x: number, y: number): number {
  const large = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return large - Math.floor(large);
}

/** Smooth chance along a line, from 0 to 1; each `which` is a line of its own. */
function chanceAlong(at: number, which: number): number {
  const before = Math.floor(at);
  return mix(chanceAt(before, which), chanceAt(before + 1, which), smoothstep(0, 1, at - before));
}

/** A plate of the shell, as a place on it sees it. */
interface Plate {
  /** A number of its own, for what differs from plate to plate. */
  number: number;
  /** How far the place is from the plate's nearest seam (m). */
  fromSeam: number;
  /** The corner the plate grew from: how far from the shell's front, and how far out from the middle of the back (m). */
  grownFrom: readonly [x: number, z: number];
}

const PLATE_LONG = SHELL_LENGTH / BACK.plates;

/** The plate a place lies in that is not of the rim: so far (m) from the shell's front, and out from its middle. */
function plateAt(x: number, z: number, fromRim: number): Plate {
  const place = x / PLATE_LONG;
  const backPlate = Math.floor(place);
  const alongPlate = place - backPlate;
  // (the plates down the back are six-sided: widest at the middle, where the seams beside them end)
  const pointed = 1 - Math.abs(2 * alongPlate - 1);
  const backHalfWidth = mix(BACK.halfWidths[0], BACK.halfWidths[1], pointed);
  if (z < backHalfWidth) {
    const fromEnds = Math.min(alongPlate, 1 - alongPlate) * PLATE_LONG;
    return {
      number: backPlate,
      fromSeam: Math.min((backHalfWidth - z) * 0.85, fromEnds),
      grownFrom: [(backPlate + 0.86) * PLATE_LONG, 0],
    };
  }
  const sideAt = clamp((x - SEAMS_LEAN * z) / PLATE_LONG - 0.5, 0, BACK.plates - 1.001);
  const sidePlate = Math.floor(sideAt);
  const toSeams = Math.min(
    sidePlate === 0 ? 1 : sideAt - sidePlate,
    sidePlate === BACK.plates - 2 ? 1 : sidePlate + 1 - sideAt,
  );
  return {
    number: 20 + sidePlate,
    fromSeam: Math.min((z - backHalfWidth) * 0.85, fromRim, toSeams * PLATE_LONG),
    grownFrom: [(sidePlate + 1.3) * PLATE_LONG, BACK.halfWidths[1] * 0.75],
  };
}

/** One of the small plates round the rim. */
function rimAt(along: number, out: number, fromRim: number): Rgb {
  const place = along * RIM.plates;
  const plate = Math.floor(place);
  const fromEnds = (Math.min(place - plate, plate + 1 - place) / RIM.plates) * SHELL_LENGTH;
  const streak = chanceAlong(place * 9, plate + 70);
  const own = mixedColours(SHELL.dark, SHELL.olive, 0.35 + 0.5 * streak);
  const rimmed = mixedColours(own, SHELL.seam, 0.7 * smoothstep(0.965, 1, out));
  const fromSeam = Math.min(fromEnds, fromRim);
  return mixedColours(SHELL.seam, rimmed, smoothstep(0.3, 1.2, fromSeam / SEAM_WIDTH));
}

/** The shell at a place: how far along it, from its front to its tail, and how far out to its rim, 0 to 1. */
function shellAt(along: number, out: number): Rgb {
  const x = along * SHELL_LENGTH;
  const halfWidth = halfWidthOfShell(along);
  if (out > RIM.from) return rimAt(along, out, (out - RIM.from) * halfWidth);

  const z = out * halfWidth;
  const { number, fromSeam, grownFrom } = plateAt(x, z, (RIM.from - out) * halfWidth);
  // Its streaks fan out from the corner it grows from, broken here and there, and die away to its edge.
  const [fromX, fromZ] = [x - grownFrom[0], z - grownFrom[1]];
  const away = lengthOfSides(fromX, fromZ);
  const turned = Math.atan2(fromZ, fromX) * STREAKS.across;
  const broken = chanceAlong(away * 26 + 7 * chanceAlong(turned * 1.7, number + 90), number + 40);
  const fan = 0.55 * chanceAlong(turned, number) + 0.45 * chanceAlong(turned * 2.7, number + 200);
  const streaked = smoothstep(0.4, 0.72, fan + 0.42 * (broken - 0.5));
  const lit = streaked * mix(1, 0.5, smoothstep(0.3, 1.1, away / STREAKS.length));
  const ground = mixedColours(SHELL.dark, SHELL.olive, 0.45 * chanceAlong(x * 11 + z * 6, 300));
  const own = mixedColours(ground, SHELL.amber, lit);
  return mixedColours(SHELL.seam, own, smoothstep(0.25, 1.1, fromSeam / SEAM_WIDTH));
}

/** Scales of uneven shape: how near a place is to the edge of its own (0 on it), and a number of that scale's own. */
function scaleAt(across: number, up: number): { fromEdge: number; own: number } {
  let nearest = Infinity;
  let next = Infinity;
  let own = 0;
  for (let i = -1; i <= 1; i++) {
    for (let j = -1; j <= 1; j++) {
      const [column, row] = [Math.floor(across) + i, Math.floor(up) + j];
      const away = lengthOfSides(
        column +
          0.5 +
          0.62 * (chanceAt(column, row) - 0.5) +
          (row % 2 === 0 ? 0.25 : -0.25) -
          across,
        row + 0.5 + 0.5 * (chanceAt(row, column + 50) - 0.5) - up,
      );
      if (away < nearest) {
        next = nearest;
        nearest = away;
        own = chanceAt(column + 9, row + 5);
      } else if (away < next) next = away;
    }
  }
  return { fromEdge: next - nearest, own };
}

function scaled(across: number, up: number, edge: number): Rgb {
  const { fromEdge, own } = scaleAt(across, up);
  return mixedColours(
    SCALES.edge,
    mixedColours(SCALES.dark, SCALES.warm, own * own),
    smoothstep(edge * 0.55, edge * 1.5, fromEdge),
  );
}

/** A limb: how far along it from its root, and across it from its leading edge, 0 to 1. */
function limbAt(along: number, across: number): Rgb {
  // (large scales down the leading edge and out to the tip, small ones where it bends)
  const crowded = mix(1.5, 1, smoothstep(0.05, 0.4, along));
  const own = scaled(along * 15, across * 4.2 * crowded, 0.13);
  const edge = Math.min(across, 1 - across);
  return mixedColours(SCALES.edge, own, smoothstep(0.02, 0.1, edge));
}

/** Where its eye is, in the head's band, and how large. */
const EYE = { along: 0.8, up: 0.56, reach: 0.03 };
/** The head's band is this many times as long as it is high. */
const HEAD_LONGER = 2.6;

/** The head and neck: how far along from the shell, and how far up from the throat, 0 to 1. */
function headAt(along: number, up: number): Rgb {
  const isHead = smoothstep(0.46, 0.56, along);
  // (its neck is soft skin, grey over the top, in small scales)
  const skin = mixedColours(SCALES.skin, scaled(along * 38, up * 11, 0.16), 0.55);
  const neck = mixedColours(SCALES.cream, skin, smoothstep(0.3, 0.62, up));
  const crown = scaled(along * 15 + 0.3, up * 6.5, 0.12);
  const jaw = 0.4 + 0.05 * Math.sin(along * 40);
  const head = mixedColours(SCALES.cream, crown, smoothstep(jaw - 0.05, jaw + 0.05, up));
  const beaked = mixedColours(
    head,
    SCALES.warm,
    0.5 * smoothstep(0.95, 1, along) * smoothstep(0.3, 0.5, up),
  );
  const fromEye = lengthOfSides((along - EYE.along) * HEAD_LONGER, up - EYE.up) / EYE.reach;
  const colour = mixedColours(neck, beaked, isHead);
  const ringed = mixedColours(colour, SCALES.edge, smoothstep(3, 2.3, fromEye));
  return mixedColours(ringed, SCALES.eye, smoothstep(2.2, 1.7, fromEye));
}

const PAINTED: Record<TurtleBand, (across: number, up: number) => Rgb> = {
  shell: shellAt,
  limb: limbAt,
  head: headAt,
};

export function createTurtlePicture(random: Random, sharpness: number): Texture {
  const bands = Object.keys(TURTLE_BANDS) as TurtleBand[];
  // (worked out once a row: for every dot it cost the start a fifth more of this picture's time)
  const rows = Array.from({ length: PICTURE_SIZE }, (_, row) => {
    const share = (row + 0.5) / PICTURE_SIZE;
    const band = bands.find((each) => share < TURTLE_BANDS[each][1]) ?? 'head';
    const [from, to] = TURTLE_BANDS[band];
    return {
      paint: PAINTED[band],
      up: (row + 0.5 - from * PICTURE_SIZE) / ((to - from) * PICTURE_SIZE),
    };
  });
  return createSkinPicture(
    PICTURE_SIZE,
    PICTURE_SIZE,
    (column, row) => {
      const { paint, up } = rows[row];
      return times(paint((column + 0.5) / PICTURE_SIZE, up), 0.93 + 0.14 * random());
    },
    sharpness,
  );
}

/** The place in the picture of a point of a band. (Kept off the band's edges, or the next one shows there.) */
export function onTurtlePicture(band: TurtleBand, across: number, up: number): [number, number] {
  const [from, to] = TURTLE_BANDS[band];
  return [clamp(across, 0.004, 0.996), mix(from, to, clamp(up, 0.012, 0.988))];
}
