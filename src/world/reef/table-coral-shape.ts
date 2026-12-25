import type { BufferGeometry } from 'three';
import { FULL_TURN, lengthOfSides, mix, smoothstep, type Triple } from '../../core/maths';
import { within, type Random, type Range } from '../../core/random';
import { createMouldedMesh, times, type MouldedMesh } from '../moulded-mesh';
import { finishedCoral, type Surface } from './coral-mesh';
import { lumpyField, type LumpyField } from './lumpy-field';

// Table corals (Acropora hyacinthus and its kin): a stalk that flares out, like the foot of a
// goblet, into a wide thin plate, a little dished, with a ragged growing rim that is near white.
// Older ones grow in tiers. (reference-photos/coral: table-acropora-field-fagatele-bay,
// table-acropora-hyacinthus-surface. As a squashed ball on a post it was "a disc on a post".)
// Its top is packed with short branchlets that stand up, and lie outwards at the rim: one near the eye has
// them, where from further off the coral's own picture shows them (coral-colour.glsl).

/** Corners round a plate's rim. */
const AROUND = 30;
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
  [0.93, 1.015],
  [0.8, 1.0],
  [0.45, 0.95],
];
/** The branchlets at the rim stick out unevenly, by so much of the plate's width. */
const RAGGED = 0.022;
/** The branchlets of one near the eye: how many on a plate a metre across and round its rim, and their sizes. */
const BRANCHLETS = {
  onTop: 1250,
  atRim: 150,
  tall: [0.011, 0.02] as Range,
  /** Those at the rim reach out past it by this much, the least and the most. */
  outBy: [0.008, 0.024] as Range,
  /** They are blunt: so thick at the foot, and this share of it at the tip. */
  thick: 0.0145,
  blunt: 0.62,
  sides: 3,
  foot: [0.7, 0.68, 0.64] as Triple,
  tip: [1.08, 1.05, 0.99] as Triple,
  tipAtRim: [1.24, 1.19, 1.16] as Triple,
  /**
   * They are lit this much as the plate they stand on is: under water the light comes from all round, and lit
   * and dark by turns, a stub to a few dots, they glittered as an eye swam over them.
   */
  litAsPlate: 0.75,
};
/** From this far out the plate is growing, and pale. */
const PALE_FROM = 0.96;
const RIM: Triple = [1.24, 1.19, 1.18];
const TOP: Triple = [0.98, 0.96, 0.92];

/** Their surface: faint warts, and lit so much as the plate (reef-material.ts). */
const ON_BRANCHLETS: Surface = [0, -BRANCHLETS.litAsPlate, 0.35];

/** The corners of a model from one up to another. */
interface CornerRange {
  from: number;
  to: number;
}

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
  randomOfBranchlets: Random | null,
  branchlets: CornerRange[],
): void {
  const { radius, height, middle, tilt } = plate;
  const phase = random() * FULL_TURN;
  const rim = Array.from({ length: AROUND }, (_, i) => {
    const angle = (i * FULL_TURN) / AROUND;
    // (broad lobes, with a notch or two where two parts of it have grown side by side)
    const lobes = 0.075 * Math.sin(angle * 2 + phase) + 0.035 * Math.sin(angle * 5 + phase * 2.3);
    const notch = 0.22 * smoothstep(0.93, 1, Math.sin(angle + phase * 1.7));
    return { angle, reach: 0.95 + lobes - notch + RAGGED * (random() * 2 - 1) };
  });
  const rings = [...UNDERSIDE, ...UPPER_SIDE];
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
  for (let side = 0; side < AROUND; side++) {
    const next = (side + 1) % AROUND;
    for (let ring = 0; ring < rings.length - 1; ring++) {
      const a = firstCorner + ring * AROUND;
      const b = a + AROUND;
      mesh.triangles.push(a + side, b + side, a + next, a + next, b + side, b + next);
    }
    const last = firstCorner + (rings.length - 1) * AROUND;
    mesh.triangles.push(last + side, summit, last + next);
  }
  if (randomOfBranchlets === null) return;

  const heightAt = (x: number, z: number): number => {
    const out = lengthOfSides(x, z) / radius;
    const up = mix(0.94, 1.02, smoothstep(0.3, 0.9, out));
    return height * up + out * 0.05 * lumps(x * 3, 1, z * 3) + x * tilt[0] + z * tilt[1];
  };
  const from = mesh.places.length / 3;
  addBranchlets(mesh, randomOfBranchlets, plate, rim, heightAt);
  branchlets.push({ from, to: mesh.places.length / 3 });
}

/** Packs a plate's upper side with branchlets that stand up and, towards its rim, lie outwards. */
function addBranchlets(
  mesh: MouldedMesh,
  random: Random,
  { radius, middle }: Plate,
  rim: readonly { angle: number; reach: number }[],
  heightAt: (x: number, z: number) => number,
): void {
  const { onTop, atRim, tall, outBy, thick, blunt, sides, foot, tip, tipAtRim } = BRANCHLETS;
  const reachAt = (angle: number): number => {
    const at = ((angle / FULL_TURN) * AROUND) % AROUND;
    const before = Math.floor(at);
    return mix(rim[before].reach, rim[(before + 1) % AROUND].reach, at - before);
  };
  /** A stub: its foot in the plate, its tip so far up and so far outwards. */
  const stand = (angle: number, out: number, up: number, outwards: number, tips: Triple): void => {
    const across = radius * out * mix(1, reachAt(angle), smoothstep(0.15, 1, out));
    const [outX, outZ] = [Math.cos(angle), Math.sin(angle)];
    const [x, z] = [outX * across, outZ * across];
    const y = heightAt(x, z);
    const shade = 0.88 + 0.24 * random();
    const wide = thick * (0.85 + 0.4 * random());
    const turned = random() * FULL_TURN;
    const first = mesh.places.length / 3;
    for (let side = 0; side < sides; side++) {
      const round = turned + (side * FULL_TURN) / sides;
      const next = (side + 1) % sides;
      const [wayX, wayZ] = [Math.cos(round) * wide, Math.sin(round) * wide];
      mesh.places.push(middle[0] + x + wayX, y - 0.008, middle[1] + z + wayZ);
      mesh.places.push(
        middle[0] + x + outX * outwards + wayX * blunt,
        y + up,
        middle[1] + z + outZ * outwards + wayZ * blunt,
      );
      mesh.paint.push(...times(foot, shade), ...times(tips, shade));
      const [low, high, nextLow, nextHigh] = [2 * side, 2 * side + 1, 2 * next, 2 * next + 1];
      mesh.triangles.push(first + low, first + high, first + nextLow);
      mesh.triangles.push(first + nextLow, first + high, first + nextHigh);
    }
    for (let side = 2; side < sides; side++) {
      mesh.triangles.push(first + 1, first + 2 * side + 1, first + 2 * side - 1);
    }
  };
  const onThisPlate = Math.round(onTop * 4 * radius * radius);
  for (let i = 0; i < onThisPlate; i++) {
    const out = 0.96 * Math.sqrt((i + 0.5 + 0.6 * random()) / onThisPlate);
    const angle = (i * FULL_TURN * 0.381966 + 0.25 * random()) % FULL_TURN;
    const lies = smoothstep(0.55, 1, out);
    const up = within(random, tall);
    stand(angle, out, up * mix(1, 0.6, lies), lies * 0.7 * up, out > 0.9 ? tipAtRim : tip);
  }
  const roundThisPlate = Math.round(atRim * 2 * radius);
  for (let i = 0; i < roundThisPlate; i++) {
    const angle = (((i + 0.7 * random()) / roundThisPlate) * FULL_TURN) % FULL_TURN;
    stand(angle, 0.985, 0.012 * random(), within(random, outBy), tipAtRim);
  }
}

/**
 * A table coral of so many plates: the first is the wide one, any others smaller, above it and to a side. Given
 * a stream of chance for its branchlets, it has them.
 */
export function tableCoral(
  random: Random,
  plates: number,
  surface: Surface,
  randomOfBranchlets: Random | null = null,
): BufferGeometry {
  const mesh = createMouldedMesh();
  const lumps = lumpyField(random, 2);
  const branchlets: CornerRange[] = [];
  const tilting = () => (random() - 0.5) * 0.24;
  const lay = (plate: Plate) => {
    addPlate(mesh, random, lumps, plate, randomOfBranchlets, branchlets);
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
  const isBranchlet = (corner: number) =>
    branchlets.some(({ from, to }) => corner >= from && corner < to);
  return finishedCoral(mesh, (_x, _y, _z, corner) =>
    isBranchlet(corner) ? ON_BRANCHLETS : surface,
  );
}
