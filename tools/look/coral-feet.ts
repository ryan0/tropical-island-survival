// Says how many corals have their open underside in the water, kind by kind. A coral has no
// triangles underneath, where it stands in something; wherever the edge it is left open at stands
// clear of the sea floor and of every coral head, the eye sees the cut edge of a shell.
//
//   node tools/look/coral-feet.ts [--page <index.html>] [--worst 5]
//
// --worst lists so many of each kind with the most of their edge in the water: where they are, how
// wide, and how far the edge hangs. The corals are measured in their usual shapes, not their finer
// or simpler ones, against the ground and the heads as they are drawn.

import path from 'node:path';
import { parseArgs } from 'node:util';
import { chromium } from '@playwright/test';
import playwrightConfig from '../../playwright.config.ts';
import { openScenePage } from '../../tests/scene-page.ts';

const bounds = {
  /** An edge this far (m) clear of what is under it is seen to be, */
  seenToHang: 0.03,
  /** if it is this far clear to every side, too. */
  justBeside: 0.06,
  /** A model's foot is its open edges within this (of a coral of size 1) of the lowest of them. */
  footWithin: 0.03,
};
type Bounds = typeof bounds;

const repository = path.resolve(import.meta.dirname, '../..');
const { values } = parseArgs({
  options: {
    page: { type: 'string', default: path.join(repository, 'dist', 'index.html') },
    worst: { type: 'string', default: '0' },
  },
});

interface Hanging {
  kind: string;
  x: number;
  y: number;
  z: number;
  size: number;
  /** The share of its open edge that hangs, and how far the furthest of it does (m). */
  share: number;
  most: number;
}

function measureFeet({ seenToHang, justBeside, footWithin }: Bounds): Hanging[] {
  const { scene } = window.__scene;
  const groundHeight = (x: number, z: number) => window.__scene.groundHeight(x, z);
  interface Drawing {
    name: string;
    geometry: {
      attributes: Record<string, { array: ArrayLike<number> }>;
      index: { array: ArrayLike<number> } | null;
    };
  }
  interface Drawn {
    kind: string;
    places: ArrayLike<number>;
    corners: ArrayLike<number>;
    /** Each instance's matrix, with its square's middle added. */
    matrices: number[][];
  }
  const drawn: Drawn[] = [];
  const seen = new Set<object>();
  scene.traverse((object) => {
    const mesh = object as unknown as Drawing & {
      count: number;
      isInstancedMesh?: boolean;
      position: { x: number; y: number; z: number };
      instanceMatrix: { array: ArrayLike<number> };
    };
    // (a square's finer and simpler meshes share the matrices of its usual one, which comes first)
    if (
      mesh.isInstancedMesh !== true ||
      !mesh.name.endsWith(' coral') ||
      mesh.geometry.index === null
    )
      return;
    if (seen.has(mesh.instanceMatrix)) return;
    seen.add(mesh.instanceMatrix);
    const numbers = mesh.instanceMatrix.array;
    const matrices = Array.from({ length: numbers.length / 16 }, (_, i) => {
      const matrix = Array.from({ length: 16 }, (__, at) => numbers[i * 16 + at]);
      matrix[12] += mesh.position.x;
      matrix[13] += mesh.position.y;
      matrix[14] += mesh.position.z;
      return matrix;
    });
    drawn.push({
      kind: mesh.name.replace(' coral', ''),
      places: mesh.geometry.attributes.position.array,
      corners: mesh.geometry.index.array,
      matrices,
    });
  });

  const placed = (
    m: number[],
    places: ArrayLike<number>,
    corner: number,
  ): [number, number, number] => {
    const [x, y, z] = [places[corner * 3], places[corner * 3 + 1], places[corner * 3 + 2]];
    return [
      m[0] * x + m[4] * y + m[8] * z + m[12],
      m[1] * x + m[5] * y + m[9] * z + m[13],
      m[2] * x + m[6] * y + m[10] * z + m[14],
    ];
  };

  // The triangles of the heads, and of the ground, by the square metre they lie over.
  const headsOver = new Map<string, number[][]>();
  const groundOver = new Map<string, number[][]>();
  const keep = (over: Map<string, number[][]>, a: number[], b: number[], c: number[]): void => {
    const triangle = [...a, ...b, ...c];
    const last = [Math.max(a[0], b[0], c[0]), Math.max(a[2], b[2], c[2])];
    for (let i = Math.floor(Math.min(a[0], b[0], c[0])); i <= last[0]; i++) {
      for (let j = Math.floor(Math.min(a[2], b[2], c[2])); j <= last[1]; j++) {
        const key = `${i},${j}`;
        const there = over.get(key);
        if (there === undefined) over.set(key, [triangle]);
        else there.push(triangle);
      }
    }
  };
  for (const { kind, places, corners, matrices } of drawn) {
    if (kind !== 'head') continue;
    for (const matrix of matrices) {
      for (let t = 0; t < corners.length; t += 3) {
        const [a, b, c] = [0, 1, 2].map((k) => placed(matrix, places, corners[t + k]));
        keep(headsOver, a, b, c);
      }
    }
  }
  // (a build from before the ground had its name is measured against the ground's formula)
  for (const tile of scene.getObjectByName('ground tiles')?.children ?? []) {
    const { name, geometry } = tile as unknown as Drawing;
    if (name !== 'ground') continue;
    const { attributes, index } = geometry;
    const places = attributes.position.array;
    const corners = index?.array ?? [];
    const cornerAt = (corner: number) => [0, 1, 2].map((k) => places[corner * 3 + k]);
    for (let t = 0; t < corners.length; t += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => cornerAt(corners[t + k]));
      if (Math.max(a[1], b[1], c[1]) < 1) keep(groundOver, a, b, c);
    }
  }
  const topOf = (over: Map<string, number[][]>, x: number, z: number): number => {
    let top = -Infinity;
    for (const [ax, ay, az, bx, by, bz, cx, cy, cz] of over.get(
      `${Math.floor(x)},${Math.floor(z)}`,
    ) ?? []) {
      const whole = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
      if (Math.abs(whole) < 1e-9) continue;
      const a = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / whole;
      const b = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / whole;
      if (a < 0 || b < 0 || a + b > 1) continue;
      top = Math.max(top, a * ay + b * by + (1 - a - b) * cy);
    }
    return top;
  };

  const justRound = [
    [0, 0],
    [justBeside, 0],
    [-justBeside, 0],
    [0, justBeside],
    [0, -justBeside],
  ];
  const hanging: Hanging[] = [];
  for (const { kind, places, corners, matrices } of drawn) {
    // (an edge that one triangle has, and no other, is open)
    const edges = new Map<string, [number, number, number]>();
    for (let t = 0; t < corners.length; t += 3)
      for (let k = 0; k < 3; k++) {
        const [from, to] = [corners[t + k], corners[t + ((k + 1) % 3)]];
        const key = from < to ? `${from},${to}` : `${to},${from}`;
        const known = edges.get(key);
        if (known === undefined) edges.set(key, [1, from, to]);
        else known[0]++;
      }
    const open = new Set<number>();
    for (const [times, from, to] of edges.values()) if (times === 1) open.add(from).add(to);
    // (the open foot of a side branch lies in another branch, higher up)
    const lowest = Math.min(...Array.from(open, (corner) => places[corner * 3 + 1]));
    for (const corner of open)
      if (places[corner * 3 + 1] > lowest + footWithin) open.delete(corner);
    for (const matrix of matrices) {
      let hang = 0;
      let most = 0;
      for (const corner of open) {
        const [x, y, z] = placed(matrix, places, corner);
        // (on a wall what is a hand's breadth away may be metres higher: that is no gap)
        let top = -Infinity;
        for (const [across, along] of justRound) {
          const drawnFloor = topOf(groundOver, x + across, z + along);
          top = Math.max(top, drawnFloor === -Infinity ? groundHeight(x, z) : drawnFloor);
          if (kind !== 'head') top = Math.max(top, topOf(headsOver, x + across, z + along));
        }
        const by = y - top;
        if (by > seenToHang) hang++;
        most = Math.max(most, by);
      }
      hanging.push({
        kind,
        x: matrix[12],
        y: matrix[13],
        z: matrix[14],
        size: Math.hypot(matrix[0], matrix[1], matrix[2]),
        share: open.size === 0 ? 0 : hang / open.size,
        most,
      });
    }
  }
  return hanging;
}

const browser = await chromium.launch(playwrightConfig.use?.launchOptions);
const context = await browser.newContext({ viewport: { width: 200, height: 200 } });
const { page, problems } = await openScenePage(context, path.resolve(values.page));
const corals = await page.evaluate(measureFeet, bounds);
await browser.close();

const kinds = [...new Set(corals.map(({ kind }) => kind))];
for (const kind of kinds) {
  const ofKind = corals.filter((coral) => coral.kind === kind);
  const hanging = ofKind.filter(({ share }) => share > 0).sort((a, b) => b.most - a.most);
  const far = hanging.filter(({ most }) => most > 0.15).length;
  console.log(
    `${kind}: ${hanging.length} of ${ofKind.length} hang somewhere, ${far} by more than 15 cm`,
  );
  for (const { x, y, z, size, share, most } of hanging.slice(0, Number(values.worst)))
    console.log(
      `  at ${x.toFixed(1)}, ${y.toFixed(1)}, ${z.toFixed(1)}, ${size.toFixed(1)} across: ${(share * 100).toFixed(0)}% of its edge, up to ${most.toFixed(2)} m`,
    );
}
if (problems.length > 0) {
  console.error(problems.join('\n'));
  process.exitCode = 1;
}
