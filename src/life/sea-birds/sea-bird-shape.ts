import { BufferAttribute, BufferGeometry } from 'three';
import { FULL_TURN, type Triple } from '../../core/maths';
import { between } from '../../world/triples';
import type { SeaBirdKind } from './sea-bird-kinds';

/** A bird in the making. */
interface BirdMesh {
  /** Adds a corner and returns its number. `ofWing`: 1 of the right wing, -1 of the left, 0 of the body. */
  corner: (place: Triple, normal: Triple, colour: Triple, ofWing?: number) => number;
  /** The numbers of three corners for each triangle. */
  triangles: number[];
  finished: () => BufferGeometry;
}

const CORNERS_PER_RING = 6;
/** The rings the cap lies on, and how high up on them it begins (the up part of the way out from the middle). */
const CAP_RINGS: readonly number[] = [2, 3];
const CAP_FROM = 0.4;
/** How far a wing's front edge faces forward and its back edge backward: it is arched, not flat. */
const FRONT_LEANS = 0.45;
const BACK_LEANS = -0.3;
/** How high over the body's middle the wings are set on. */
const WINGS_HEIGHT = 0.012;
const SIDES = [1, -1] as const;
const UP: Triple = [0, 1, 0];

function createBirdMesh(): BirdMesh {
  const places: number[] = [];
  const normals: number[] = [];
  const colours: number[] = [];
  const wings: number[] = [];
  const triangles: number[] = [];

  return {
    triangles,
    corner(place, normal, colour, ofWing = 0) {
      places.push(...place);
      normals.push(...normal);
      colours.push(...colour);
      return wings.push(ofWing) - 1;
    },
    finished() {
      const model = new BufferGeometry();
      model.setAttribute('position', new BufferAttribute(Float32Array.from(places), 3));
      model.setAttribute('normal', new BufferAttribute(Float32Array.from(normals), 3));
      model.setAttribute('color', new BufferAttribute(Float32Array.from(colours), 3));
      model.setAttribute('aWing', new BufferAttribute(Float32Array.from(wings), 1));
      model.setIndex(triangles);
      model.normalizeNormals();
      return model;
    },
  };
}

function addBody({ corner, triangles }: BirdMesh, { body, paint }: SeaBirdKind): void {
  let ringBefore: number[] = [];
  body.forEach((ring, index) => {
    const before = body[Math.max(0, index - 1)];
    const after = body[Math.min(body.length - 1, index + 1)];
    // (it faces forward where it narrows towards the bill, and back where it narrows to the tail)
    const leans = (after.wide - before.wide) / (before.x - after.x);
    const addRing = (colour: Triple): number[] =>
      Array.from({ length: CORNERS_PER_RING }, (_, i) => {
        const angle = ((i + 0.5) / CORNERS_PER_RING) * FULL_TURN;
        const up = Math.sin(angle);
        const aside = Math.cos(angle);
        const isCap = CAP_RINGS.includes(index) && up > CAP_FROM;
        return corner(
          [ring.x, ring.y + ring.deep * up, ring.wide * aside],
          [-leans, up, aside],
          isCap ? paint.cap : colour,
        );
      });
    const corners = addRing(index < 2 ? paint.bill : paint.body);
    if (index > 0) {
      for (let i = 0; i < CORNERS_PER_RING; i++) {
        const next = (i + 1) % CORNERS_PER_RING;
        triangles.push(ringBefore[i], ringBefore[next], corners[i]);
        triangles.push(ringBefore[next], corners[next], corners[i]);
      }
    }
    // The bill's last ring is painted as the head too, or the bill's black would run into its white.
    ringBefore = index === 1 ? addRing(paint.body) : corners;
  });
}

function addEyes({ corner, triangles }: BirdMesh, { body, eye, paint }: SeaBirdKind): void {
  if (eye === null) return;
  const { x, y, radius } = eye;
  for (const side of SIDES) {
    const z = side * (body[3].wide + 0.0015);
    const [front, top, back, bottom] = [
      [x + radius, y],
      [x, y + radius],
      [x - radius, y],
      [x, y - radius],
    ].map(([ex, ey]) => corner([ex, ey, z], [0, 0, side], paint.eye));
    if (side === 1) triangles.push(front, top, back, front, back, bottom);
    else triangles.push(front, back, top, front, bottom, back);
  }
}

function addTail({ corner, triangles }: BirdMesh, { body, tail, paint }: SeaBirdKind): void {
  const y = body[body.length - 1].y;
  const notch = corner([tail.notch, y, 0], UP, paint.tail);
  const [leftRoot, rightRoot] = [-1, 1].map((side) =>
    corner([tail.root, y, side * tail.rootWide], UP, paint.body),
  );
  triangles.push(leftRoot, notch, rightRoot);
  for (const side of SIDES) {
    const tip = corner([tail.tip, y + 0.002, side * tail.spread], UP, paint.tail);
    if (side === 1) triangles.push(rightRoot, notch, tip);
    else triangles.push(leftRoot, tip, notch);
  }
}

function addWing(
  { corner, triangles }: BirdMesh,
  { wing, paint }: SeaBirdKind,
  side: 1 | -1,
): void {
  let frontBefore = -1;
  let backBefore = -1;
  wing.forEach(({ out, front, back }, index) => {
    const edge = between(paint.wing, paint.wingEdge, index / (wing.length - 1));
    const y = WINGS_HEIGHT;
    const frontCorner = corner([front, y, side * out], [FRONT_LEANS, 1, 0], paint.wing, side);
    const backCorner = corner([back, y, side * out], [BACK_LEANS, 1, 0], edge, side);
    if (index > 0) {
      const quad = [frontBefore, backBefore, frontCorner, frontCorner, backBefore, backCorner];
      triangles.push(...(side === 1 ? quad : quad.reverse()));
    }
    frontBefore = frontCorner;
    backBefore = backCorner;
  });
}

/**
 * The bird with its wings spread level. `aWing` says of each corner which wing it is of, for its
 * shader, which leaves the body as it is (sea-bird-wings.ts).
 */
export function createSeaBirdShape(kind: SeaBirdKind): BufferGeometry {
  const mesh = createBirdMesh();
  addBody(mesh, kind);
  addEyes(mesh, kind);
  addTail(mesh, kind);
  for (const side of SIDES) addWing(mesh, kind, side);
  return mesh.finished();
}
