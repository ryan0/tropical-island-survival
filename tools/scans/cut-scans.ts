// Cuts scans of real things down into the shapes and pictures the page ships (scan-recipes.ts
// says what from which):
//
//   node tools/scans/cut-scans.ts [--only driftwood-limb] [--fetch]
//
// Each scan is welded and cut down to a share of its corners by glTF Transform's command line,
// laid as it would lie on the ground (its length along x, its least thickness upright, its lowest
// point at y = 0) and written to src/world/plants/scans/ as `<name>.scan` and `<name>-afar.scan`
// (src/world/plants/scanned-shape.ts has the layout). Its picture is drawn down, shaded in its
// hollows and bleached in a browser's canvas (the tests' own browser), and written beside the
// photographs' as WebP. CREDITS.md is written afresh. --fetch first fetches whatever of a scan's
// files reference-models/ does not hold.

import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { chromium, type Page } from '@playwright/test';
// (glTF Transform's own simplifier, which comes with it)
import { MeshoptSimplifier } from 'meshoptimizer';
import { packScannedShape, type ScannedShape } from '../../src/world/plants/scanned-shape.ts';
import { writeCredits } from '../credits.ts';
import { scans, scanSources, type ScanRecipe, type ScanSource } from './scan-recipes.ts';

const repository = path.resolve(import.meta.dirname, '../..');
const MODELS = path.join(repository, 'reference-models');
const SHAPES = path.join(repository, 'src/world/plants/scans');
const PICTURES = path.join(repository, 'src/world/plants/pictures');
const GLTF_TRANSFORM = path.join(repository, 'node_modules/.bin/gltf-transform');
const WEBP_QUALITY = 0.88;

const { values } = parseArgs({
  options: { only: { type: 'string' }, fetch: { type: 'boolean', default: false } },
});
const wanted = values.only?.split(',');
const chosen = scans.filter((scan) => wanted?.includes(scan.name) ?? true);
if (chosen.length === 0) throw new Error('no scan has any of those names');

type Triple = [number, number, number];

async function fetchWhatIsMissing(source: ScanSource): Promise<void> {
  for (const [file, from] of Object.entries(source.fetchedFrom)) {
    const kept = path.join(MODELS, source.folder, file);
    if (existsSync(kept)) continue;
    const answer = await fetch(from, { headers: { 'User-Agent': 'reference-fetch/1.0' } });
    if (!answer.ok) throw new Error(`${from}: ${answer.status}`);
    mkdirSync(path.dirname(kept), { recursive: true });
    writeFileSync(kept, new Uint8Array(await answer.arrayBuffer()));
    console.log(`fetched ${source.folder}/${file}`);
  }
}

// ---- reading one mesh of a glTF file ----

interface Gltf {
  accessors: {
    bufferView: number;
    byteOffset?: number;
    componentType: number;
    count: number;
    type: string;
  }[];
  bufferViews: { buffer: number; byteOffset?: number; byteStride?: number }[];
  buffers: { uri: string }[];
  meshes: { primitives: { attributes: Record<string, number>; indices: number }[] }[];
}

const PARTS: Record<string, number> = { SCALAR: 1, VEC2: 2, VEC3: 3 };
const FLOAT = 5126;
const UNSIGNED_SHORT = 5123;
const UNSIGNED_INT = 5125;

/** The numbers an accessor of a glTF file names, whichever way the file has laid them. */
function numbersOf(gltf: Gltf, folder: string, which: number): number[] {
  const accessor = gltf.accessors[which];
  const view = gltf.bufferViews[accessor.bufferView];
  const file = readFileSync(path.join(folder, gltf.buffers[view.buffer].uri));
  const bytes = new DataView(file.buffer, file.byteOffset, file.byteLength);
  const parts = PARTS[accessor.type];
  const size = accessor.componentType === UNSIGNED_SHORT ? 2 : 4;
  const stride = view.byteStride ?? size * parts;
  const from = (view.byteOffset ?? 0) + (accessor.byteOffset ?? 0);
  const numbers: number[] = [];
  for (let each = 0; each < accessor.count; each++) {
    for (let part = 0; part < parts; part++) {
      const at = from + each * stride + part * size;
      if (accessor.componentType === FLOAT) numbers.push(bytes.getFloat32(at, true));
      else if (accessor.componentType === UNSIGNED_SHORT) numbers.push(bytes.getUint16(at, true));
      else if (accessor.componentType === UNSIGNED_INT) numbers.push(bytes.getUint32(at, true));
      else throw new Error(`numbers of a kind this does not read: ${accessor.componentType}`);
    }
  }
  return numbers;
}

interface Mesh {
  positions: number[];
  normals: number[];
  uvs: number[];
  triangles: number[];
}

function meshOf(file: string, piece: number): Mesh {
  const gltf = JSON.parse(readFileSync(file, 'utf8')) as Gltf;
  const folder = path.dirname(file);
  if (piece >= gltf.meshes.length)
    throw new Error(`${file} has ${gltf.meshes.length} pieces: none is its piece ${piece}`);
  const [{ attributes, indices }] = gltf.meshes[piece].primitives;
  return {
    positions: numbersOf(gltf, folder, attributes.POSITION),
    normals: numbersOf(gltf, folder, attributes.NORMAL),
    uvs: numbersOf(gltf, folder, attributes.TEXCOORD_0),
    triangles: numbersOf(gltf, folder, indices),
  };
}

/** One piece of the scan with its corners welded and cut down to `keeps` of them, by way of a glTF file in `work`. */
function cutDown(
  source: string,
  work: string,
  name: string,
  piece: number,
  keeps: number,
  movedAtMost: number,
): Mesh {
  const welded = path.join(work, 'welded.glb');
  const cut = path.join(work, `${name}.gltf`);
  const run = (...words: string[]) => execFileSync(GLTF_TRANSFORM, words, { stdio: 'pipe' });
  if (!existsSync(welded)) run('weld', source, welded);
  run('simplify', welded, cut, '--ratio', String(keeps), '--error', String(movedAtMost));
  return meshOf(cut, piece);
}

/** A mesh cut down to about so many triangles whatever its picture's seams, corners in one place being made one. */
async function cutAcrossSeams(mesh: Mesh, triangles: number): Promise<Mesh> {
  await MeshoptSimplifier.ready;
  const firstAt = new Map<string, number>();
  const oneOf = Array.from({ length: mesh.positions.length / 3 }, (_, corner) => {
    const place = mesh.positions
      .slice(corner * 3, corner * 3 + 3)
      .map((part) => part.toFixed(3))
      .join(' ');
    const first = firstAt.get(place) ?? corner;
    firstAt.set(place, first);
    return first;
  });
  const [cut] = MeshoptSimplifier.simplify(
    new Uint32Array(mesh.triangles.map((corner) => oneOf[corner])),
    new Float32Array(mesh.positions),
    3,
    triangles * 3,
    1,
    ['Permissive'],
  );
  // (each of its triangles then has corners of its own, which go on with the picture as the scan's
  // own triangle beside its middle has it: read at corners from either side of a seam, a triangle
  // showed all that lies between them in the picture, and the stick went dark)
  const within = trianglesOf(mesh);
  const laid: Mesh = { positions: [], normals: [], uvs: [], triangles: [] };
  for (let at = 0; at < cut.length; at += 3) {
    const corners = [cut[at], cut[at + 1], cut[at + 2]];
    const places = corners.map((corner) => placeOf(mesh.positions, corner));
    const middle = middleOf(places);
    const faces = crossed(minus(places[1], places[0]), minus(places[2], places[0]));
    const length = Math.hypot(...faces) || 1;
    let nearest = within[0];
    let least = Infinity;
    for (const one of within) {
      const turnedAway = 1 - dot(faces, one.faces) / length;
      const far = Math.hypot(...minus(one.middle, middle)) * (1 + 2 * turnedAway);
      if (far >= least) continue;
      least = far;
      nearest = one;
    }
    corners.forEach((corner, which) => {
      laid.positions.push(...places[which]);
      laid.normals.push(...placeOf(mesh.normals, corner));
      laid.uvs.push(...nearest.pictureAt(places[which]));
      laid.triangles.push(laid.triangles.length);
    });
  }
  return laid;
}

const placeOf = (from: number[], corner: number): Triple => [
  from[corner * 3],
  from[corner * 3 + 1],
  from[corner * 3 + 2],
];
const minus = (a: Triple, b: Triple): Triple => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: Triple, b: Triple): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const crossed = (a: Triple, b: Triple): Triple => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const middleOf = ([a, b, c]: Triple[]): Triple => [
  (a[0] + b[0] + c[0]) / 3,
  (a[1] + b[1] + c[1]) / 3,
  (a[2] + b[2] + c[2]) / 3,
];

/**
 * A mesh's triangles, but for its slivers: each one's middle, the way it faces (of length one), and
 * where in the picture a place beside it would be read if the triangle went on so far.
 */
function trianglesOf({ positions, uvs, triangles }: Mesh) {
  const all = Array.from({ length: triangles.length / 3 }, (_, at) => {
    const corners = triangles.slice(at * 3, at * 3 + 3);
    const places = corners.map((corner) => placeOf(positions, corner));
    const [along, aside] = [minus(places[1], places[0]), minus(places[2], places[0])];
    const across = crossed(along, aside);
    const twiceItsArea = Math.hypot(...across);
    const faces = across.map((part) => part / (twiceItsArea || 1)) as Triple;
    const [from, first, second] = corners.map((corner) => uvs.slice(corner * 2, corner * 2 + 2));
    const pictureAt = (place: Triple): [number, number] => {
      const beside = minus(place, places[0]);
      const alongShare = dot(crossed(beside, aside), faces) / twiceItsArea;
      const asideShare = dot(crossed(along, beside), faces) / twiceItsArea;
      return [0, 1].map(
        (part) =>
          from[part] +
          (first[part] - from[part]) * alongShare +
          (second[part] - from[part]) * asideShare,
      ) as [number, number];
    };
    return { middle: middleOf(places), faces, twiceItsArea, pictureAt };
  });
  const areas = all.map((one) => one.twiceItsArea).sort((a, b) => a - b);
  const aSliver = areas[Math.floor(areas.length / 2)] * 0.3;
  return all.filter((one) => one.twiceItsArea > aSliver);
}

// ---- laying it on the ground ----

/**
 * The three ways a thing is longest, of middling length and thinnest, each of length one and at
 * right angles to the others: the axes of the spread of its corners (worked out by turning the
 * spread's table two rows at a time until nothing is left off its diagonal).
 */
function axesByLength(positions: number[]): [Triple, Triple, Triple] {
  const corners = positions.length / 3;
  const middle = [0, 0, 0];
  for (let at = 0; at < positions.length; at++) middle[at % 3] += positions[at] / corners;
  const spread = [
    [0, 0, 0],
    [0, 0, 0],
    [0, 0, 0],
  ];
  for (let at = 0; at < positions.length; at += 3) {
    for (let row = 0; row < 3; row++) {
      for (let column = 0; column < 3; column++) {
        spread[row][column] +=
          (positions[at + row] - middle[row]) * (positions[at + column] - middle[column]);
      }
    }
  }
  const axes = [
    [1, 0, 0],
    [0, 1, 0],
    [0, 0, 1],
  ];
  for (let sweep = 0; sweep < 30; sweep++) {
    for (const [p, q] of [
      [0, 1],
      [0, 2],
      [1, 2],
    ]) {
      if (Math.abs(spread[p][q]) < 1e-15) continue;
      const theta = (spread[q][q] - spread[p][p]) / (2 * spread[p][q]);
      const t = Math.sign(theta || 1) / (Math.abs(theta) + Math.hypot(theta, 1));
      const c = 1 / Math.hypot(t, 1);
      const s = t * c;
      for (const table of [spread, axes]) {
        for (let k = 0; k < 3; k++) {
          const [kp, kq] = [table[k][p], table[k][q]];
          table[k][p] = c * kp - s * kq;
          table[k][q] = s * kp + c * kq;
        }
      }
      for (let k = 0; k < 3; k++) {
        const [pk, qk] = [spread[p][k], spread[q][k]];
        spread[p][k] = c * pk - s * qk;
        spread[q][k] = s * pk + c * qk;
      }
    }
  }
  const byLength = [0, 1, 2].sort((a, b) => spread[b][b] - spread[a][a]);
  const axis = (which: number): Triple => [axes[0][which], axes[1][which], axes[2][which]];
  return [axis(byLength[0]), axis(byLength[1]), axis(byLength[2])];
}

/** Where a scan's corner comes to when the scan is laid down, and the way it then faces. */
interface Lie {
  place: (x: number, y: number, z: number) => Triple;
  facing: (x: number, y: number, z: number) => Triple;
}

/**
 * How a thing lies on the ground: its length along x, its thinnest way upright with the side
 * more of it is on downward, its middle over the origin and its lowest point at y = 0.
 */
function lieOf(positions: number[]): Lie {
  const [along, aside, upright] = axesByLength(positions);
  // (x, y and z must turn the same way round as they did, or its outside would be its inside)
  const turnsTheSameWay =
    (along[1] * upright[2] - along[2] * upright[1]) * aside[0] +
      (along[2] * upright[0] - along[0] * upright[2]) * aside[1] +
      (along[0] * upright[1] - along[1] * upright[0]) * aside[2] >
    0;
  const across: Triple = turnsTheSameWay ? aside : [-aside[0], -aside[1], -aside[2]];
  const turned = (x: number, y: number, z: number): Triple => [
    along[0] * x + along[1] * y + along[2] * z,
    upright[0] * x + upright[1] * y + upright[2] * z,
    across[0] * x + across[1] * y + across[2] * z,
  ];
  const least = [Infinity, Infinity, Infinity];
  const most = [-Infinity, -Infinity, -Infinity];
  const heights: number[] = [];
  for (let at = 0; at < positions.length; at += 3) {
    const corner = turned(positions[at], positions[at + 1], positions[at + 2]);
    corner.forEach((value, axis) => {
      least[axis] = Math.min(least[axis], value);
      most[axis] = Math.max(most[axis], value);
    });
    heights.push(corner[1]);
  }
  heights.sort((a, b) => a - b);
  const middleHeight = heights[Math.floor(heights.length / 2)];
  // (turned over about its length, if more of it would be up in the air than down on the sand)
  const over = middleHeight - least[1] > most[1] - middleHeight ? -1 : 1;
  const facing = (x: number, y: number, z: number): Triple => {
    const [alongIt, up, acrossIt] = turned(x, y, z);
    return [alongIt, up * over, acrossIt * over];
  };
  return {
    facing,
    place(x, y, z) {
      const [alongIt, up, acrossIt] = turned(x, y, z);
      return [
        alongIt - (least[0] + most[0]) / 2,
        over === 1 ? up - least[1] : most[1] - up,
        (acrossIt - (least[2] + most[2]) / 2) * over,
      ];
    },
  };
}

function laid({ positions, normals, uvs, triangles }: Mesh, lie: Lie): ScannedShape {
  const places: number[] = [];
  const facings: number[] = [];
  for (let at = 0; at < positions.length; at += 3) {
    places.push(...lie.place(positions[at], positions[at + 1], positions[at + 2]));
    facings.push(...lie.facing(normals[at], normals[at + 1], normals[at + 2]));
  }
  return {
    positions: new Float32Array(places),
    normals: new Float32Array(facings),
    // (a glTF file counts a picture's rows from its top, the page from its foot)
    uvs: new Float32Array(uvs.map((value, at) => (at % 2 === 0 ? value : 1 - value))),
    triangles: new Uint16Array(triangles),
  };
}

// ---- its picture ----

/** Runs in the page: draws a scan's picture down, shades its hollows and bleaches it. */
async function drawPicture([colour, skyReaches, side, shade, bleached, quality]: readonly [
  string,
  string,
  number,
  number,
  ScanRecipe['bleached'] | null,
  number,
]): Promise<{ webp: string; mean: [number, number, number] }> {
  const read = async (url: string) => {
    const image = new Image();
    image.src = url;
    await image.decode();
    return image;
  };
  const canvas = document.createElement('canvas');
  canvas.width = side;
  canvas.height = side;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (context === null) throw new Error('no canvas');
  context.imageSmoothingQuality = 'high';
  context.drawImage(await read(skyReaches), 0, 0, side, side);
  const reached = context.getImageData(0, 0, side, side).data;
  context.drawImage(await read(colour), 0, 0, side, side);
  const picture = context.getImageData(0, 0, side, side);
  const dots = picture.data;
  const lightnessOf = (at: number) => 0.3 * dots[at] + 0.59 * dots[at + 1] + 0.11 * dots[at + 2];
  let lightness = 0;
  for (let at = 0; at < dots.length; at += 4) {
    const lit = 1 - shade * (1 - reached[at] / 255);
    for (let part = 0; part < 3; part++) dots[at + part] *= lit;
    lightness += lightnessOf(at) / (dots.length / 4);
  }
  const mean: [number, number, number] = [0, 0, 0];
  for (let at = 0; at < dots.length; at += 4) {
    if (bleached != null) {
      const own = lightnessOf(at);
      const bleachedTo = Math.max(
        bleached.darkest,
        bleached.lightness + (own - lightness) * bleached.contrast,
      );
      for (let part = 0; part < 3; part++) {
        const itsOwn = (dots[at + part] * bleachedTo) / Math.max(own, 1);
        dots[at + part] =
          bleached.colourKept * itsOwn +
          (1 - bleached.colourKept) * bleachedTo * bleached.silver[part];
      }
    }
    for (let part = 0; part < 3; part++) mean[part] += dots[at + part] / (dots.length / 4);
  }
  context.putImageData(picture, 0, 0);
  return { webp: canvas.toDataURL('image/webp', quality), mean };
}

const asDataUrl = (file: string) =>
  `data:image/jpeg;base64,${readFileSync(file).toString('base64')}`;
const bytesOf = (dataUrl: string) => Buffer.from(dataUrl.slice(dataUrl.indexOf(',') + 1), 'base64');
const kB = (bytes: { length: number }) => `${(bytes.length / 1024).toFixed(0)} kB`;

const picturesWritten = new Set<string>();

async function cutScan(page: Page, scan: ScanRecipe): Promise<void> {
  const source = scanSources[scan.from];
  if (values.fetch) await fetchWhatIsMissing(source);
  const folder = path.join(MODELS, source.folder);
  const work = mkdtempSync(path.join(tmpdir(), 'cut-scans-'));
  try {
    const { near, afar, movedAtMost } = scan.keeps;
    const model = path.join(folder, source.model);
    const piece = scan.piece ?? 0;
    const nearMesh = cutDown(model, work, 'near', piece, near, movedAtMost);
    // (both lie as the nearer shape does: one must stand in the other's place)
    const lie = lieOf(nearMesh.positions);
    const shapes: [string, Mesh][] = [[`${scan.name}.scan`, nearMesh]];
    if (afar !== undefined) {
      shapes.push([
        `${scan.name}-afar.scan`,
        cutDown(model, work, 'afar', piece, afar, movedAtMost),
      ]);
    }
    if (scan.afarAcrossSeams !== undefined) {
      shapes.push([`${scan.name}-afar.scan`, await cutAcrossSeams(nearMesh, scan.afarAcrossSeams)]);
    }
    for (const [file, mesh] of shapes) {
      const packed = packScannedShape(laid(mesh, lie));
      writeFileSync(path.join(SHAPES, file), packed);
      console.log(`${file}: ${mesh.triangles.length / 3} triangles, ${kB(packed)}`);
    }
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
  // (pieces that share a picture have it written once)
  const pictureName = scan.picture ?? scan.name;
  if (picturesWritten.has(pictureName)) return;
  picturesWritten.add(pictureName);
  const drawn = await page.evaluate(drawPicture, [
    asDataUrl(path.join(folder, source.colour)),
    asDataUrl(path.join(folder, source.skyReaches)),
    scan.pictureSide,
    scan.shadeInItsHollows,
    scan.bleached ?? null,
    WEBP_QUALITY,
  ] as const);
  const webp = bytesOf(drawn.webp);
  writeFileSync(path.join(PICTURES, `${pictureName}.webp`), webp);
  console.log(
    `${pictureName}.webp: ${kB(webp)}, mean colour ${drawn.mean.map((part) => part.toFixed(0)).join(' ')}`,
  );
}

mkdirSync(SHAPES, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage();
for (const scan of chosen) await cutScan(page, scan);
await browser.close();
writeCredits();
