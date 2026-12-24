// Carves the shore's stones and cuts them down to what the page ships:
//
//   node tools/rocks/carve-stones.ts [--only slab-3,slab-29] [--to <folder>]
//
// Each stone (stone-recipes.ts) is worked out as a solid on a fine grid, its surface found as some
// tens of thousands of triangles, how much of the sky reaches each corner measured by looking out
// from it, and the whole cut down by meshoptimizer, which moves the corners it keeps to where they
// follow the stone best. What is written (src/world/rocks/shapes/) is laid out by
// src/world/rocks/packed-stone.ts. Nothing here is anybody else's: no credit is owed.

import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { MeshoptSimplifier } from 'meshoptimizer';
import { packStone } from '../../src/world/rocks/packed-stone.ts';
import { clamp, smoothstep, type Solid } from './solid.ts';
import { stoneRecipes, type StoneRecipe } from './stone-recipes.ts';

const { values } = parseArgs({
  options: {
    only: { type: 'string' },
    to: {
      type: 'string',
      default: path.resolve(import.meta.dirname, '../../src/world/rocks/shapes'),
    },
  },
});
const wanted = values.only?.split(',');

/** The solid on a grid, read smoothly between its corners. */
interface Grid {
  size: readonly [number, number, number];
  from: readonly [number, number, number];
  step: number;
  values: Float32Array;
  at(x: number, y: number, z: number): number;
}

function gridOf(solid: Solid, { reaches, grain }: StoneRecipe): Grid {
  const { across, down, up } = reaches;
  const from = [-across, down - 2 * grain, -across] as const;
  const wide = Math.ceil((2 * across) / grain) + 1;
  const tall = Math.ceil((up - down) / grain) + 4;
  const values = new Float32Array(wide * tall * wide);
  let i = 0;
  for (let iz = 0; iz < wide; iz++) {
    for (let iy = 0; iy < tall; iy++) {
      for (let ix = 0; ix < wide; ix++) {
        const y = from[1] + iy * grain;
        values[i++] = Math.max(solid(from[0] + ix * grain, y, from[2] + iz * grain), down - y);
      }
    }
  }
  const read = (ix: number, iy: number, iz: number) => values[(iz * tall + iy) * wide + ix];
  return {
    size: [wide, tall, wide],
    from,
    step: grain,
    values,
    at(x, y, z) {
      const gx = clamp((x - from[0]) / grain, 0, wide - 1.001);
      const gy = clamp((y - from[1]) / grain, 0, tall - 1.001);
      const gz = clamp((z - from[2]) / grain, 0, wide - 1.001);
      const [ix, iy, iz] = [Math.floor(gx), Math.floor(gy), Math.floor(gz)];
      const [u, v, w] = [gx - ix, gy - iy, gz - iz];
      const row = (jy: number, jz: number) => read(ix, jy, jz) * (1 - u) + read(ix + 1, jy, jz) * u;
      return (
        (row(iy, iz) * (1 - v) + row(iy + 1, iz) * v) * (1 - w) +
        (row(iy, iz + 1) * (1 - v) + row(iy + 1, iz + 1) * v) * w
      );
    },
  };
}

interface Surface {
  positions: Float32Array;
  triangles: Uint32Array;
}

/** The surface of the solid: a corner in each cell it passes through, joined across the grid's edges. */
function surfaceOf({ size, from, step, values }: Grid): Surface {
  const [wide, tall, deep] = size;
  const cellAt = (ix: number, iy: number, iz: number) => (iz * tall + iy) * wide + ix;
  const cornerOf = new Int32Array(values.length).fill(-1);
  const positions: number[] = [];
  for (let iz = 0; iz < deep - 1; iz++) {
    for (let iy = 0; iy < tall - 1; iy++) {
      for (let ix = 0; ix < wide - 1; ix++) {
        const sum = [0, 0, 0];
        let crossings = 0;
        for (let edge = 0; edge < 12; edge++) {
          const axis = edge >> 2;
          const a = [0, 0, 0];
          a[(axis + 1) % 3] = edge & 1;
          a[(axis + 2) % 3] = (edge >> 1) & 1;
          const b = [...a];
          b[axis] = 1;
          const inA = values[cellAt(ix + a[0], iy + a[1], iz + a[2])];
          const inB = values[cellAt(ix + b[0], iy + b[1], iz + b[2])];
          if (inA < 0 === inB < 0) continue;
          const along = inA / (inA - inB);
          for (let part = 0; part < 3; part++) sum[part] += a[part] + (b[part] - a[part]) * along;
          crossings++;
        }
        if (crossings === 0) continue;
        cornerOf[cellAt(ix, iy, iz)] = positions.length / 3;
        [ix, iy, iz].forEach((whole, part) =>
          positions.push(from[part] + step * (whole + sum[part] / crossings)),
        );
      }
    }
  }
  const triangles: number[] = [];
  for (let iz = 1; iz < deep - 1; iz++) {
    for (let iy = 1; iy < tall - 1; iy++) {
      for (let ix = 1; ix < wide - 1; ix++) {
        const here = values[cellAt(ix, iy, iz)] < 0;
        for (let axis = 0; axis < 3; axis++) {
          const next = [ix, iy, iz];
          next[axis]++;
          if (here === values[cellAt(next[0], next[1], next[2])] < 0) continue;
          const [p, q] = [(axis + 1) % 3, (axis + 2) % 3];
          const cell = (back1: number, back2: number) => {
            const at = [ix, iy, iz];
            at[p] -= back1;
            at[q] -= back2;
            return cornerOf[cellAt(at[0], at[1], at[2])];
          };
          const [a, b, c, d] = [cell(1, 1), cell(0, 1), cell(0, 0), cell(1, 0)];
          if (here) triangles.push(a, b, c, a, c, d);
          else triangles.push(a, c, b, a, d, c);
        }
      }
    }
  }
  return { positions: new Float32Array(positions), triangles: new Uint32Array(triangles) };
}

/** What hangs together by less than this share of the stone's triangles is a crumb, and goes. */
const CRUMBS = 0.04;

/** The surface without its crumbs: bits a hollow has cut right off. */
function withoutCrumbs({ positions, triangles }: Surface): Surface {
  const leads = Uint32Array.from({ length: positions.length / 3 }, (_, i) => i);
  const headOf = (corner: number): number => {
    let at = corner;
    while (leads[at] !== at) at = leads[at] = leads[leads[at]];
    return at;
  };
  for (let i = 0; i < triangles.length; i += 3) {
    const head = headOf(triangles[i]);
    leads[headOf(triangles[i + 1])] = head;
    leads[headOf(triangles[i + 2])] = head;
  }
  const sizes = new Map<number, number>();
  for (let i = 0; i < triangles.length; i += 3) {
    const head = headOf(triangles[i]);
    sizes.set(head, (sizes.get(head) ?? 0) + 3);
  }
  const kept = triangles.filter(
    (corner) => (sizes.get(headOf(corner)) ?? 0) > CRUMBS * triangles.length,
  );
  return { positions, triangles: kept };
}

const LOOKS = 72;
const LOOKS_AS_FAR_AS = 0.9;

/** Ways to look out from a point, spread evenly over the ball. */
const WAYS = Array.from({ length: LOOKS }, (_, i) => {
  const y = 1 - (2 * (i + 0.5)) / LOOKS;
  const around = i * Math.PI * (3 - Math.sqrt(5));
  const level = Math.sqrt(1 - y * y);
  return [level * Math.cos(around), y, level * Math.sin(around)] as const;
});
/** What the sand round a stone sends up, against the sky's light. */
const SAND_GIVES = 0.45;

/** How much of the sky's light, and the sand's, reaches a point that faces so: 0 to 1. */
function skyAt(grid: Grid, place: number[], facing: number[], sandAt: number): number {
  const start = place.map((value, part) => value + facing[part] * grid.step * 1.5);
  let reached = 0;
  let whole = 0;
  for (const way of WAYS) {
    const squarely = way[0] * facing[0] + way[1] * facing[1] + way[2] * facing[2];
    if (squarely <= 0.02) continue;
    whole += squarely;
    let isShut = false;
    for (let out = grid.step; out < LOOKS_AS_FAR_AS;) {
      const y = start[1] + way[1] * out;
      if (y < sandAt) break;
      const distance = grid.at(start[0] + way[0] * out, y, start[2] + way[2] * out);
      if (distance < 0) {
        isShut = true;
        break;
      }
      out += Math.max(distance, grid.step * 0.7);
    }
    if (!isShut) reached += squarely * (way[1] < 0 ? SAND_GIVES : 1);
  }
  return whole > 0 ? reached / whole : 0;
}

/** Which way the solid faces at a point, over so many steps of the grid. */
function facingAt(grid: Grid, place: number[], over: number): number[] {
  const h = grid.step * over;
  const [x, y, z] = place;
  const slope = [
    grid.at(x + h, y, z) - grid.at(x - h, y, z),
    grid.at(x, y + h, z) - grid.at(x, y - h, z),
    grid.at(x, y, z + h) - grid.at(x, y, z - h),
  ];
  const long = Math.hypot(slope[0], slope[1], slope[2]) || 1;
  return slope.map((part) => part / long);
}

// How much a corner's facing, its light and its place count when the stone is cut down.
const FACING_COUNTS = 0.12;
const SKY_COUNTS = 0.35;
const PARTS_OF_A_CORNER = 5;

/** The mesh with only the corners it uses, in the order it first uses them. */
function renumbered(triangles: Uint32Array): { triangles: Uint32Array; corners: number[] } {
  const numbers = new Map<number, number>();
  const corners: number[] = [];
  const out = triangles.map((corner) => {
    const known = numbers.get(corner);
    if (known !== undefined) return known;
    numbers.set(corner, corners.length);
    corners.push(corner);
    return corners.length - 1;
  });
  return { triangles: out, corners };
}

function carve(recipe: StoneRecipe): void {
  const grid = gridOf(recipe.solid, recipe);
  const { positions, triangles } = withoutCrumbs(surfaceOf(grid));
  const count = positions.length / 3;
  const parts = new Float32Array(count * PARTS_OF_A_CORNER);
  for (let i = 0; i < count; i++) {
    const place = [positions[i * 3], positions[i * 3 + 1], positions[i * 3 + 2]];
    const isUnderSand = place[1] < recipe.sandAt - 0.12;
    const facing = facingAt(grid, place, 2.2);
    const sky = isUnderSand ? 0.3 : skyAt(grid, place, facing, recipe.sandAt);
    // Sand blows into a hollow that faces up, and lies there level.
    const sand =
      recipe.holdsSand && !isUnderSand
        ? smoothstep(0.75, 0.95, facing[1]) * smoothstep(0.72, 0.5, sky)
        : 0;
    parts.set(isUnderSand ? [0, 0, 0, sky, 0] : [...facing, sky, sand], i * PARTS_OF_A_CORNER);
  }

  const near = new Uint32Array(triangles);
  const [left, error] = MeshoptSimplifier.simplifyWithUpdate(
    near,
    positions,
    3,
    parts,
    PARTS_OF_A_CORNER,
    [FACING_COUNTS, FACING_COUNTS, FACING_COUNTS, SKY_COUNTS, SKY_COUNTS],
    null,
    recipe.near * 3,
    1,
    ['RegularizeLight'],
  );
  const shape = renumbered(near.slice(0, left));
  const [sx, sy, sz] = recipe.stretched;
  const corners = shape.corners.length;
  const out = {
    positions: new Float32Array(corners * 3),
    normals: new Float32Array(corners * 3),
    sky: new Float32Array(corners),
    sand: new Float32Array(corners),
  };
  shape.corners.forEach((corner, i) => {
    const place = [...positions.subarray(corner * 3, corner * 3 + 3)];
    const facing = facingAt(grid, place, 3);
    // (the page stretches the stone again: its places are kept unstretched, and the way it faces
    // is turned as a stretch turns it)
    const turned = [facing[0] * sx, facing[1] * sy, facing[2] * sz];
    const long = Math.hypot(...turned);
    out.positions.set([place[0] / sx, place[1] / sy, place[2] / sz], i * 3);
    out.normals.set(
      turned.map((part) => part / long),
      i * 3,
    );
    out.sky[i] = clamp(parts[corner * PARTS_OF_A_CORNER + 3], 0, 1);
    out.sand[i] = clamp(parts[corner * PARTS_OF_A_CORNER + 4], 0, 1);
  });
  const places = Float32Array.from(
    shape.corners.flatMap((corner) => [...positions.subarray(corner * 3, corner * 3 + 3)]),
  );
  const [afar] =
    recipe.afar === 0
      ? [new Uint32Array(0)]
      : MeshoptSimplifier.simplify(shape.triangles, places, 3, recipe.afar * 3, 1);
  const packed = packStone({
    ...out,
    near: Uint16Array.from(shape.triangles),
    afar: Uint16Array.from(afar),
  });
  writeFileSync(path.join(values.to, `${recipe.name}.stone`), packed);
  console.log(
    `${recipe.name}: ${triangles.length / 3} triangles cut to ${left / 3} (${corners} corners, off by ${error.toFixed(4)}) and ${afar.length / 3}, ${(packed.length / 1024).toFixed(1)} kB`,
  );
}

await MeshoptSimplifier.ready;
mkdirSync(values.to, { recursive: true });
for (const recipe of stoneRecipes) if (wanted?.includes(recipe.name) ?? true) carve(recipe);
