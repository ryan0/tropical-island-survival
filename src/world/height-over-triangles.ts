import type { BufferGeometry } from 'three';

// How high a model's triangles lie over a place, for standing things on what is drawn. The shape
// a formula gives is not quite the shape that is drawn from it: between corners two metres apart
// the ground is flat, and on a wall the two differ by a metre.

/** The height of the highest triangle over a place, and -Infinity where there is none. */
export type HeightOverTriangles = (x: number, z: number) => number;

/**
 * Finds the few triangles over a place by the square it lies in: the model is sorted into so many
 * squares a side. (One list for all the squares, each with its own stretch of it: a list to each
 * was a quarter of a million of them for the ground.)
 */
export function heightOverTriangles(model: BufferGeometry, squares: number): HeightOverTriangles {
  const places = model.getAttribute('position').array;
  if (model.index === null) throw new Error('a model whose triangles do not share corners');
  const corners = model.index.array;

  // (of the corners that are drawn: a ball cut off below keeps a lowest corner that no triangle has)
  const farOut = (corner: number) =>
    Math.max(Math.abs(places[corner * 3]), Math.abs(places[corner * 3 + 2]));
  let reach = 0;
  for (let i = 0; i < corners.length; i += 3) {
    const [a, b, c] = [corners[i], corners[i + 1], corners[i + 2]];
    reach = Math.max(reach, farOut(a), farOut(b), farOut(c));
  }
  const inSquares = squares / (2 * reach);
  const firstSquare = (lowest: number) =>
    Math.min(squares - 1, Math.floor((lowest + reach) * inSquares));
  /** (What ends on the line between two squares is not in the second.) */
  const lastSquare = (first: number, highest: number) =>
    Math.max(first, Math.min(squares - 1, Math.ceil((highest + reach) * inSquares) - 1));

  function forEachSquareOver(triangle: number, visit: (square: number) => void): void {
    const a = corners[triangle] * 3;
    const b = corners[triangle + 1] * 3;
    const c = corners[triangle + 2] * 3;
    const firstColumn = firstSquare(Math.min(places[a], places[b], places[c]));
    const lastColumn = lastSquare(firstColumn, Math.max(places[a], places[b], places[c]));
    const firstRow = firstSquare(Math.min(places[a + 2], places[b + 2], places[c + 2]));
    const lastRow = lastSquare(firstRow, Math.max(places[a + 2], places[b + 2], places[c + 2]));
    for (let row = firstRow; row <= lastRow; row++) {
      for (let column = firstColumn; column <= lastColumn; column++) visit(row * squares + column);
    }
  }

  // Where each square's stretch of the list ends; filled from its end, it is where it starts.
  const starts = new Uint32Array(squares * squares + 1);
  for (let triangle = 0; triangle < corners.length; triangle += 3) {
    forEachSquareOver(triangle, (square) => starts[square]++);
  }
  for (let square = 1; square < starts.length; square++) starts[square] += starts[square - 1];
  const triangles = new Uint32Array(starts[starts.length - 1]);
  for (let triangle = 0; triangle < corners.length; triangle += 3) {
    forEachSquareOver(triangle, (square) => {
      starts[square]--;
      triangles[starts[square]] = triangle;
    });
  }

  return (x, z) => {
    if (!(Math.abs(x) < reach && Math.abs(z) < reach)) return -Infinity;
    const square = firstSquare(z) * squares + firstSquare(x);
    let top = -Infinity;
    for (let i = starts[square]; i < starts[square + 1]; i++) {
      const a = corners[triangles[i]] * 3;
      const b = corners[triangles[i] + 1] * 3;
      const c = corners[triangles[i] + 2] * 3;
      const ax = places[a] - places[c];
      const az = places[a + 2] - places[c + 2];
      const bx = places[b] - places[c];
      const bz = places[b + 2] - places[c + 2];
      const whole = ax * bz - bx * az;
      if (whole === 0) continue;
      const px = x - places[c];
      const pz = z - places[c + 2];
      const shareOfA = (px * bz - bx * pz) / whole;
      const shareOfB = (ax * pz - px * az) / whole;
      const shareOfC = 1 - shareOfA - shareOfB;
      if (shareOfA < 0 || shareOfB < 0 || shareOfC < 0) continue;
      const height = shareOfA * places[a + 1] + shareOfB * places[b + 1] + shareOfC * places[c + 1];
      if (height > top) top = height;
    }
    return top;
  };
}
