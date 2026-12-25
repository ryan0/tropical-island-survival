import { BufferGeometry, Float32BufferAttribute } from 'three';
import type { Triple } from '../../core/maths';
import { hangsFrom, setWhatTurnsIt, swingsWith, type Bough } from './boughs';
import { ATLAS_REGIONS, type AtlasRegion } from './leaf-atlas';
import { lengthOfSides } from '../../core/maths';

// The plants are made of loose triangles, every corner with its own texture coordinates, normal
// and colour.

/** How bright a corner is: one number for red, green and blue alike, or a colour. */
export type Shade = number | Triple;

/**
 * A corner of a triangle: where it is, where it reads its picture, which way it faces, and how
 * bright it is (1 if left out).
 */
export type Corner = readonly [
  x: number,
  y: number,
  z: number,
  u: number,
  v: number,
  normalX: number,
  normalY: number,
  normalZ: number,
  shade?: Shade,
];

/** A row across a leaf: one edge, the midrib, the other edge. */
export type LeafRow = readonly [Corner, Corner, Corner];

/** Where a corner is and which way it faces when a part that opens is shut. */
export type Shut = readonly [
  x: number,
  y: number,
  z: number,
  normalX: number,
  normalY: number,
  normalZ: number,
];

export interface Triangles {
  /** Without a region, the corners' texture coordinates are kept as they are. */
  add(a: Corner, b: Corner, c: Corner, region?: AtlasRegion): void;
  /**
   * A triangle of a part that opens as the eye comes near (a cup of leaves that is a flat card
   * from further off, a stalk that is nothing): its corners as they are when open, and each
   * one's place and facing when shut. The shape's material moves each corner between the two
   * by its distance from the eye, so that the shape for close up becomes the full shape by
   * degrees, and the one can take the other's place unseen.
   */
  addOpening(
    a: Corner,
    b: Corner,
    c: Corner,
    region: AtlasRegion | undefined,
    shutA: Shut,
    shutB: Shut,
    shutC: Shut,
  ): void;
  /**
   * Counts a corner in the shape's reach and height without drawing anything there: a leaf
   * card's, where its square was before it was cut to its leaves (sprig-outlines.ts). Every
   * plant's place was found by the reach its cards had uncut, and measured by the cut ones two
   * hundred more found room and the island was planted afresh.
   */
  reachTo(corner: Corner): void;
  /** How far any corner lies from the shape's foot, level, along x or z; and how high the highest is. */
  extent(): { level: number; highest: number };
  /** The corners added from here on are a bough's, and turn with it in the wind; or, with null, stand still. */
  turnWith(bough: Bough | null): void;
  /** And they are a sprig's that hangs on a twig which ends here; or, with null, no sprig's. */
  hangOn(twigsEnd: Triple | null): void;
  geometry(): BufferGeometry;
}

/**
 * A plant's triangles in full and for its simpler shape; and, for a kind a player comes within
 * arm's length of, for the shape it has close up.
 */
export interface ShapeLevels {
  full: Triangles;
  simpler: Triangles;
  /** For a kind seen from across the water: the shape for the furthest of it. */
  farther: Triangles | null;
  closeUp: Triangles | null;
}

/** Whether two of a triangle's corners are in one place, so that it has nothing to draw. */
function isALine(a: Corner, b: Corner, c: Corner): boolean {
  const areOne = (p: Corner, q: Corner) =>
    lengthOfSides(p[0] - q[0], p[1] - q[1], p[2] - q[2]) < 1e-6;
  return areOne(a, b) || areOne(b, c) || areOne(c, a);
}

export function createTriangles(): Triangles {
  const positions: number[] = [];
  const uvs: number[] = [];
  const normals: number[] = [];
  const colours: number[] = [];
  // Every corner's place and facing when shut: its own, for a part that does not open.
  const shutPositions: number[] = [];
  const shutNormals: number[] = [];
  let hasPartsThatOpen = false;
  // What each turns with in the wind (boughs.ts), four bytes to a number.
  const swings: number[] = [];
  const hangs: number[] = [];
  let itsBough: Bough | null = null;
  let itsTwigsEnd: Triple | null = null;
  let isTurnedByAnything = false;
  let level = 0;
  let highest = -Infinity;

  function reachTo([x, y, z]: Corner): void {
    // (as the graphics card's numbers have it: what stands where was found by those)
    level = Math.max(level, Math.fround(Math.abs(x)), Math.fround(Math.abs(z)));
    highest = Math.max(highest, Math.fround(y));
  }

  function addCorner(corner: Corner, region: AtlasRegion | undefined, shut?: Shut): void {
    const [x, y, z, u, v, normalX, normalY, normalZ, shade = 1] = corner;
    reachTo(corner);
    const [shutX, shutY, shutZ, shutNormalX, shutNormalY, shutNormalZ] = shut ?? [
      x,
      y,
      z,
      normalX,
      normalY,
      normalZ,
    ];
    shutPositions.push(shutX, shutY, shutZ);
    shutNormals.push(shutNormalX, shutNormalY, shutNormalZ);
    const colour: Triple = typeof shade === 'number' ? [shade, shade, shade] : shade;
    const uv = region === undefined ? [u, v] : ATLAS_REGIONS[region](u, v);
    positions.push(x, y, z);
    uvs.push(uv[0], uv[1]);
    normals.push(normalX, normalY, normalZ);
    colours.push(colour[0], colour[1], colour[2]);
    swings.push(itsBough === null ? 0 : swingsWith(itsBough, x, y, z));
    hangs.push(itsTwigsEnd === null ? 0 : hangsFrom(itsTwigsEnd, x, y, z));
  }

  return {
    add(a, b, c, region) {
      // (a leaf's last length and a ball's end rows close to a point, and half their triangles
      // are lines: they count in the shape's reach, and are not drawn)
      if (isALine(a, b, c)) {
        [a, b, c].forEach(reachTo);
        return;
      }
      addCorner(a, region);
      addCorner(b, region);
      addCorner(c, region);
    },
    addOpening(a, b, c, region, shutA, shutB, shutC) {
      hasPartsThatOpen = true;
      addCorner(a, region, shutA);
      addCorner(b, region, shutB);
      addCorner(c, region, shutC);
    },
    reachTo,
    turnWith(bough) {
      itsBough = bough;
      isTurnedByAnything ||= bough !== null;
    },
    hangOn(twigsEnd) {
      itsTwigsEnd = twigsEnd;
      isTurnedByAnything ||= twigsEnd !== null;
    },
    extent: () => ({ level, highest }),
    geometry() {
      const geometry = new BufferGeometry();
      geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
      geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
      geometry.setAttribute('normal', new Float32BufferAttribute(normals, 3));
      geometry.setAttribute('color', new Float32BufferAttribute(colours, 3));
      if (hasPartsThatOpen) {
        geometry.setAttribute('shutPosition', new Float32BufferAttribute(shutPositions, 3));
        geometry.setAttribute('shutNormal', new Float32BufferAttribute(shutNormals, 3));
      }
      if (isTurnedByAnything) setWhatTurnsIt(geometry, swings, hangs);
      return geometry;
    },
  };
}

/** The strip of a leaf between two rows across it, as four triangles. */
export function addLeafStrip(triangles: Triangles, previous: LeafRow, row: LeafRow): void {
  triangles.add(previous[0], previous[1], row[1]);
  triangles.add(previous[0], row[1], row[0]);
  triangles.add(previous[1], previous[2], row[2]);
  triangles.add(previous[1], row[2], row[1]);
}

/**
 * The triangles of a ball whose corners are listed ring by ring from the top, `segments + 1` to a
 * ring (the last of each in the same place as the first).
 */
export function addBallTriangles(
  corners: readonly Corner[],
  segments: number,
  rings: number,
  add: (a: Corner, b: Corner, c: Corner) => void,
): void {
  for (let ring = 0; ring < rings; ring++) {
    for (let segment = 0; segment < segments; segment++) {
      const o = ring * (segments + 1) + segment;
      add(corners[o], corners[o + 1], corners[o + segments + 1]);
      add(corners[o + 1], corners[o + segments + 2], corners[o + segments + 1]);
    }
  }
}
