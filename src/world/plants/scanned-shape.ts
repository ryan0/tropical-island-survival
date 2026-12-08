// A thing scanned from the real one (a limb of driftwood) is not built by a rule: it comes as a
// file of its corners and triangles, cut down from the scan by tools/scans/cut-scans.ts, which
// writes the file with `packScannedShape`; the page reads it with `unpackScannedShape`. The
// file's layout is here and nowhere else.
//
// A corner's place is kept as three whole numbers of 16 bits across the shape's own box (finer
// than a hair on a limb), where it lies in its picture as two, and the way it faces as three of
// 8: 13 bytes a corner where plain numbers took 32.

/** A scanned thing as the tool leaves it: in the scan's own metres, lying along x, its lowest point at y = 0. */
export interface ScannedShape {
  /** Each corner's place: x, y, z. */
  positions: Float32Array;
  /** The way each corner faces. */
  normals: Float32Array;
  /** Where each corner lies in the scan's picture: across and up, 0 to 1. */
  uvs: Float32Array;
  /** Its triangles, three corners each. */
  triangles: Uint16Array;
}

// "SCN1": what a file begins with, so that anything else is refused.
const MARK = 0x314e4353;
// The mark, how many corners, how many triangle corners, the box's least corner and its size.
const HEAD = 4 + 4 + 4 + 12 + 12;
const BYTES_A_CORNER = 6 + 4 + 3;
const FINEST = 65535;

export function packScannedShape({ positions, normals, uvs, triangles }: ScannedShape): Uint8Array {
  const corners = positions.length / 3;
  if (corners > FINEST) throw new Error(`a scanned shape of ${corners} corners: 65535 at most`);
  const least = [Infinity, Infinity, Infinity];
  const most = [-Infinity, -Infinity, -Infinity];
  for (let at = 0; at < positions.length; at++) {
    least[at % 3] = Math.min(least[at % 3], positions[at]);
    most[at % 3] = Math.max(most[at % 3], positions[at]);
  }
  const size = most.map((value, axis) => Math.max(value - least[axis], 1e-9));
  const bytes = new Uint8Array(HEAD + corners * BYTES_A_CORNER + triangles.length * 2);
  const file = new DataView(bytes.buffer);
  file.setUint32(0, MARK, true);
  file.setUint32(4, corners, true);
  file.setUint32(8, triangles.length, true);
  for (let axis = 0; axis < 3; axis++) {
    file.setFloat32(12 + axis * 4, least[axis], true);
    file.setFloat32(24 + axis * 4, size[axis], true);
  }
  let at = HEAD;
  for (let i = 0; i < positions.length; i++, at += 2) {
    file.setUint16(at, Math.round(((positions[i] - least[i % 3]) / size[i % 3]) * FINEST), true);
  }
  for (let i = 0; i < uvs.length; i++, at += 2) {
    file.setUint16(at, Math.round(Math.min(1, Math.max(0, uvs[i])) * FINEST), true);
  }
  for (let i = 0; i < normals.length; i++, at++) {
    file.setInt8(at, Math.round(Math.min(1, Math.max(-1, normals[i])) * 127));
  }
  for (let i = 0; i < triangles.length; i++, at += 2) file.setUint16(at, triangles[i], true);
  return bytes;
}

export function unpackScannedShape(bytes: ArrayBuffer): ScannedShape {
  const file = new DataView(bytes);
  if (bytes.byteLength < HEAD || file.getUint32(0, true) !== MARK) {
    throw new Error('not a scanned shape: it does not begin as one');
  }
  const corners = file.getUint32(4, true);
  const triangleCorners = file.getUint32(8, true);
  if (bytes.byteLength !== HEAD + corners * BYTES_A_CORNER + triangleCorners * 2) {
    throw new Error('a scanned shape cut short, or with more in it than it says');
  }
  const least = [0, 1, 2].map((axis) => file.getFloat32(12 + axis * 4, true));
  const size = [0, 1, 2].map((axis) => file.getFloat32(24 + axis * 4, true));
  const positions = new Float32Array(corners * 3);
  const uvs = new Float32Array(corners * 2);
  const normals = new Float32Array(corners * 3);
  const triangles = new Uint16Array(triangleCorners);
  let at = HEAD;
  for (let i = 0; i < positions.length; i++, at += 2) {
    positions[i] = least[i % 3] + (file.getUint16(at, true) / FINEST) * size[i % 3];
  }
  for (let i = 0; i < uvs.length; i++, at += 2) uvs[i] = file.getUint16(at, true) / FINEST;
  for (let i = 0; i < normals.length; i++, at++) normals[i] = file.getInt8(at) / 127;
  for (let i = 0; i < triangles.length; i++, at += 2) triangles[i] = file.getUint16(at, true);
  return { positions, normals, uvs, triangles };
}
