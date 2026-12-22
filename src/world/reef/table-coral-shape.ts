import type { BufferGeometry } from 'three';
import { FULL_TURN, mix, smoothstep, type Triple } from '../../core/maths';
import type { Random } from '../../core/random';
import { createMouldedMesh, times, type MouldedMesh } from '../moulded-mesh';
import { finishedCoral, type Surface } from './coral-mesh';
import { lumpyField, type LumpyField } from './painted-shapes';

// Table corals (Acropora hyacinthus and its kin): a stalk that flares out, like the foot of a
// goblet, into a wide thin plate, a little dished, with a ragged growing rim that is near white.
// Older ones grow in tiers. (reference-photos/coral: table-acropora-field-fagatele-bay,
// table-acropora-hyacinthus-surface. As a squashed ball on a post it was "a disc on a post".)

/** How finely a table is laid: corners round its rim, and whether its upper side is more than its rim and middle. */
export interface TableDetail {
  around: number;
  isDished: boolean;
}
export const TABLE_NEAR: TableDetail = { around: 24, isDished: true };
export const TABLE_FROM_AFAR: TableDetail = { around: 12, isDished: false };
/** A stalk goes on down so far below the foot: a table stands level on ground that is not. */
const STALK_GOES_DOWN = 0.28;
/** The plate's underside and stalk, from the foot up: how far out, as a share of the plate, and how high. */
const UNDERSIDE: readonly (readonly [out: number, up: number])[] = [
  [0.18, 0],
  [0.15, 0.3],
  [0.27, 0.64],
  [0.66, 0.88],
];
/** Its upper side, from the rim in to the middle. */
const UPPER_SIDE: readonly (readonly [out: number, up: number])[] = [
  [1, 1.0],
  [0.93, 1.04],
  [0.8, 1.0],
  [0.45, 0.95],
];
/** The branchlets at the rim stick out unevenly, by so much of the plate's width. */
const RAGGED = 0.05;
/** From this far out the plate is growing, and pale. */
const PALE_FROM = 0.9;
const RIM: Triple = [1.38, 1.32, 1.32];
const TOP: Triple = [0.98, 0.96, 0.92];

interface Plate {
  radius: number;
  height: number;
  middle: readonly [x: number, z: number];
  /** Which way, and how much, it tilts: up for each metre across. */
  tilt: readonly [x: number, z: number];
}

function addPlate(
  mesh: MouldedMesh,
  random: Random,
  lumps: LumpyField,
  plate: Plate,
  { around, isDished }: TableDetail,
): void {
  const { radius, height, middle, tilt } = plate;
  const phase = random() * FULL_TURN;
  const rim = Array.from({ length: around }, (_, i) => {
    const angle = (i * FULL_TURN) / around;
    // (broad lobes, with a notch or two where two parts of it have grown side by side)
    const lobes = 0.09 * Math.sin(angle * 3 + phase) + 0.06 * Math.sin(angle * 5 + phase * 2.3);
    const notch = 0.2 * smoothstep(0.86, 1, Math.sin(angle * 1.5 + phase * 1.7));
    return { angle, reach: 0.95 + lobes - notch + RAGGED * (random() * 2 - 1) };
  });
  const rings = [...UNDERSIDE, ...(isDished ? UPPER_SIDE : UPPER_SIDE.slice(0, 2))];
  const firstCorner = mesh.places.length / 3;
  rings.forEach(([out, up], ring) => {
    const isUpper = ring >= UNDERSIDE.length;
    for (const { angle, reach } of rim) {
      // The outline is the rim's: further in it is rounder.
      const across = radius * out * mix(1, reach, smoothstep(0.15, 1, out));
      const x = Math.cos(angle) * across;
      const z = Math.sin(angle) * across;
      const wave = out * 0.05 * lumps(x * 3, 1, z * 3);
      mesh.places.push(
        middle[0] + x,
        ring === 0
          ? -STALK_GOES_DOWN
          : height * up + wave + (up > 0.5 ? x * tilt[0] + z * tilt[1] : 0),
        middle[1] + z,
      );
      const isRim = isUpper && out > PALE_FROM;
      const mottle = 0.9 + 0.22 * lumps(x * 9, 2, z * 9);
      const paint = isRim
        ? RIM
        : isUpper
          ? times(TOP, mottle * mix(0.86, 1.12, smoothstep(0.3, 0.95, out)))
          : times([1, 0.95, 0.88], mix(0.42, 0.62, out));
      mesh.paint.push(...paint);
    }
  });
  const summit = mesh.places.length / 3;
  mesh.places.push(middle[0], height * 0.92, middle[1]);
  mesh.paint.push(...times(TOP, 0.8));
  for (let side = 0; side < around; side++) {
    const next = (side + 1) % around;
    for (let ring = 0; ring < rings.length - 1; ring++) {
      const a = firstCorner + ring * around;
      const b = a + around;
      mesh.triangles.push(a + side, b + side, a + next, a + next, b + side, b + next);
    }
    const last = firstCorner + (rings.length - 1) * around;
    mesh.triangles.push(last + side, summit, last + next);
  }
}

/** A table coral of so many plates: the first is the wide one, any others smaller, above it and to a side. */
export function tableCoral(
  random: Random,
  plates: number,
  surface: Surface,
  detail: TableDetail,
): BufferGeometry {
  const mesh = createMouldedMesh();
  const lumps = lumpyField(random, 2);
  const tilting = () => (random() - 0.5) * 0.24;
  const lay = (plate: Plate) => {
    addPlate(mesh, random, lumps, plate, detail);
  };
  lay({ radius: 0.54, height: 0.3, middle: [0, 0], tilt: [tilting(), tilting()] });
  for (let above = 1; above < plates; above++) {
    const angle = random() * FULL_TURN;
    lay({
      radius: 0.4 - 0.07 * above,
      height: 0.3 + 0.15 * above,
      middle: [Math.cos(angle) * 0.2, Math.sin(angle) * 0.2],
      tilt: [tilting(), tilting()],
    });
  }
  return finishedCoral(mesh, surface);
}
