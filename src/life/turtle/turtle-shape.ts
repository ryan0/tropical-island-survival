import { BufferGeometry, Float32BufferAttribute } from 'three';
import { FULL_TURN, mix, smoothstep, type Triple } from '../../core/maths';
import { halfWidthOfShell, onTurtlePicture, SHELL_LENGTH } from './turtle-picture';

// A green turtle's model, its head towards +x: the shell, the head on its neck, the tail and four limbs, in one
// mesh. Each corner of a limb carries which limb it is of and how far out along it, by which the turtle's shader
// has it row (turtle.ts).

/** Where each pair of limbs turns, on the right side (+z). */
export const SHOULDER: Triple = [0.29, -0.05, 0.25];
export const HIP: Triple = [-0.36, -0.06, 0.2];

/** From the shell's front to its tail in even steps: how high the back stands, and how deep the belly hangs. */
const BACK_HEIGHTS = [0.04, 0.12, 0.175, 0.205, 0.215, 0.21, 0.19, 0.16, 0.12, 0.08, 0.045, 0.01];
const BELLY_DEPTHS = [0.03, 0.09, 0.115, 0.125, 0.125, 0.12, 0.115, 0.1, 0.08, 0.05, 0.025, 0.005];
const SHELL_ROWS = 20;
const SHELL_COLUMNS = 16;
const FRONT_OF_SHELL = 0.5;
/** Where the rim lies, under the middle of the body. */
const RIM_HEIGHT = -0.035;

/** The neck and head, from inside the shell to the beak: how far forward, how high its middle, and half its height and width. */
const HEAD_STATIONS: readonly (readonly [x: number, y: number, tall: number, wide: number])[] = [
  [0.42, 0.0, 0.075, 0.095],
  [0.5, 0.012, 0.07, 0.082],
  [0.56, 0.025, 0.07, 0.074],
  [0.61, 0.035, 0.078, 0.08],
  [0.66, 0.04, 0.083, 0.084],
  [0.71, 0.037, 0.078, 0.076],
  [0.75, 0.028, 0.064, 0.058],
  [0.775, 0.016, 0.044, 0.036],
  [0.785, 0.006, 0.02, 0.015],
];
const ROUND_THE_HEAD = 12;

/** A limb from root to tip: how far out, how far forward its middle, and half its breadth and its thickness. */
type LimbStation = readonly [out: number, forward: number, broad: number, thick: number];
const FORE_LIMB: readonly LimbStation[] = [
  [-0.06, 0.0, 0.07, 0.03],
  [0.05, 0.014, 0.08, 0.028],
  [0.15, 0.028, 0.088, 0.023],
  [0.25, 0.026, 0.084, 0.018],
  [0.35, 0.0, 0.074, 0.014],
  [0.45, -0.046, 0.06, 0.011],
  [0.54, -0.108, 0.044, 0.008],
  [0.61, -0.17, 0.026, 0.006],
  [0.64, -0.202, 0.008, 0.003],
];
const HIND_LIMB: readonly LimbStation[] = [
  [-0.05, 0.02, 0.05, 0.022],
  [0.03, -0.01, 0.055, 0.02],
  [0.1, -0.055, 0.066, 0.015],
  [0.16, -0.105, 0.072, 0.011],
  [0.21, -0.155, 0.062, 0.008],
  [0.24, -0.19, 0.03, 0.004],
];
const ROUND_A_LIMB = 8;
/** The underside of a limb is paler than its back by this much. */
const PALE_BELOW = 1.45;

function alongList(list: readonly number[], share: number): number {
  const at = Math.min(0.9999, Math.max(0, share)) * (list.length - 1);
  const before = Math.floor(at);
  return mix(list[before], list[before + 1], at - before);
}

interface Corner {
  place: Triple;
  onPicture: [number, number];
  shade?: number;
}

export function createTurtleShape(): BufferGeometry {
  const places: number[] = [];
  const onPicture: number[] = [];
  const shades: number[] = [];
  const limbs: number[] = [];
  const triangles: number[] = [];

  /**
   * Lays a sheet of rows and columns of corners; a closed one joins its last column to its first. Its front is
   * the side from which the columns run on to the left of the rows' way, or the other with `isTurned`. `limb`:
   * which side the limb is on (1 right, -1 left, 0 none) and whether it is a fore one.
   */
  function laySheet(
    [rows, columns]: readonly [number, number],
    at: (row: number, column: number) => Corner,
    { isClosed = false, isTurned = false, side = 0, isFore = 0 } = {},
  ): void {
    const first = places.length / 3;
    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++) {
        const { place, onPicture: picture, shade = 1 } = at(row, column);
        places.push(...place);
        onPicture.push(...picture);
        shades.push(shade, shade, shade);
        limbs.push(side, side === 0 ? 0 : row / (rows - 1), isFore);
        if (row === 0 || (column === 0 && !isClosed)) continue;
        const here = first + row * columns + column;
        const beside = column === 0 ? here + columns - 1 : here - 1;
        const [a, b] = isTurned ? [here, beside] : [beside, here];
        triangles.push(a - columns, a, b - columns, a, b, b - columns);
      }
    }
  }

  /** Both halves of the shell, over and under: across it from the left rim to the right. */
  const shellCorner = (row: number, column: number, isBack: boolean): Corner => {
    const along = row / (SHELL_ROWS - 1);
    // (closer together towards the rim, where it curves most)
    const across = Math.sin(((column / SHELL_COLUMNS - 0.5) * FULL_TURN) / 2);
    const out = Math.abs(across);
    const height = isBack
      ? alongList(BACK_HEIGHTS, along) * Math.pow(1 - Math.pow(out, 2.3), 0.72)
      : -alongList(BELLY_DEPTHS, along) * (1 - Math.pow(out, 5));
    const x = FRONT_OF_SHELL - along * SHELL_LENGTH;
    // (the rim turns up a little over the neck and the tail)
    const rim = RIM_HEIGHT + 0.03 * smoothstep(0.75, 1, along) + 0.02 * smoothstep(0.15, 0, along);
    return {
      place: [x, rim + height, across * halfWidthOfShell(along)],
      onPicture: isBack
        ? onTurtlePicture('shell', along, out)
        : onTurtlePicture('head', 0.1 + 0.25 * out, 0.06),
      shade: isBack ? 1 : mix(0.95, 0.75, smoothstep(0.6, 1, out)),
    };
  };
  laySheet([SHELL_ROWS, SHELL_COLUMNS + 1], (row, column) => shellCorner(row, column, true));
  laySheet([SHELL_ROWS, SHELL_COLUMNS + 1], (row, column) => shellCorner(row, column, false), {
    isTurned: true,
  });

  laySheet(
    [HEAD_STATIONS.length, ROUND_THE_HEAD],
    (row, column) => {
      const [x, y, tall, wide] = HEAD_STATIONS[row];
      const [from, to] = [HEAD_STATIONS[0][0], HEAD_STATIONS[HEAD_STATIONS.length - 1][0]];
      const angle = (column / ROUND_THE_HEAD) * FULL_TURN;
      return {
        place: [x, y + tall * Math.sin(angle), wide * Math.cos(angle)],
        // (by the angle from throat to crown, and not by height, which draws the crown's scales out into bars)
        onPicture: onTurtlePicture(
          'head',
          (x - from) / (to - from),
          0.5 + Math.asin(Math.sin(angle)) / (FULL_TURN / 2),
        ),
      };
    },
    { isClosed: true },
  );
  // The tail, from well inside the body, which is thin where it leaves the shell.
  laySheet(
    [2, 6],
    (row, column) => {
      const angle = (column / 6) * FULL_TURN;
      const reach = row === 0 ? 0.04 : 0.002;
      return {
        place: [
          -0.36 - 0.28 * row,
          -0.035 - 0.015 * row + reach * Math.sin(angle),
          reach * Math.cos(angle),
        ],
        onPicture: onTurtlePicture('head', 0.2, 0.7),
      };
    },
    { isClosed: true, isTurned: true },
  );

  for (const side of [1, -1]) {
    for (const [stations, root, isFore] of [
      [FORE_LIMB, SHOULDER, 1],
      [HIND_LIMB, HIP, 0],
    ] as const) {
      laySheet(
        [stations.length, ROUND_A_LIMB],
        (row, column) => {
          const [out, forward, broad, thick] = stations[row];
          const angle = (column / ROUND_A_LIMB) * FULL_TURN;
          // (thickest towards its leading edge, as a wing is)
          const across = Math.cos(angle);
          const thickHere = thick * Math.sin(angle) * (1 + 0.35 * across);
          return {
            place: [
              root[0] + forward + broad * across,
              root[1] + thickHere,
              side * (root[2] + out),
            ],
            onPicture: onTurtlePicture('limb', row / (stations.length - 1), 0.5 - 0.5 * across),
            shade: Math.sin(angle) < -0.1 ? PALE_BELOW : 1,
          };
        },
        { isClosed: true, isTurned: side === 1, side, isFore },
      );
    }
  }

  const shape = new BufferGeometry();
  shape.setAttribute('position', new Float32BufferAttribute(places, 3));
  shape.setAttribute('uv', new Float32BufferAttribute(onPicture, 2));
  shape.setAttribute('color', new Float32BufferAttribute(shades, 3));
  shape.setAttribute('limb', new Float32BufferAttribute(limbs, 3));
  shape.setIndex(triangles);
  shape.computeVertexNormals();
  return shape;
}
