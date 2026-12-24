// A stone is not built by a rule as the page starts, nor is it a scan: it is carved once, ahead of
// time, out of a solid finer than any phone could draw, and cut down to a few hundred triangles
// (tools/rocks/carve-stones.ts, which writes each file with `packStone`). The page reads it with
// `unpackStone`. The file's layout is here and nowhere else.
//
// A corner is kept in 8 bytes: its place as three whole numbers of 10 bits across the stone's own
// box (a few millimetres on the largest), the way it faces as two of 8 on an octahedron, how much
// of the sky reaches it, and how much sand has gathered there. A triangle's corners are kept as how
// far back from the newest corner yet named each lies, which is mostly a byte.

/** A stone as it is carved: one list of corners, and the triangles drawn near the eye and far from it. */
export interface Stone {
  /** Each corner's place: x, y, z, in shares of the stone's size. */
  positions: Float32Array;
  /** The way each corner faces. */
  normals: Float32Array;
  /** How much of the sky each corner sees: 0 to 1. */
  sky: Float32Array;
  /** How much sand lies there: 0 to 1. */
  sand: Float32Array;
  near: Uint16Array;
  /** The same stone from afar, of the same corners; empty for one that has only the one shape. */
  afar: Uint16Array;
}

// "STN1": what a file begins with, so that anything else is refused.
const MARK = 0x314e5453;
// The mark, how many corners, how many triangle corners near and afar, the box's least corner and its size.
const HEAD = 4 + 4 + 4 + 4 + 12 + 12;
const BYTES_A_CORNER = 8;
const FINEST_PLACE = 1023;
const FINEST_SHARE = 255;
const SEVEN_BITS = 0x7f;
const GOES_ON = 0x80;

/** How far back from the newest corner yet named each corner lies, in bytes of seven bits. */
function packTriangles(triangles: Uint16Array): number[] {
  const bytes: number[] = [];
  let newest = 0;
  for (const corner of triangles) {
    // (a corner one past the newest is the next new one: 0)
    let back = newest - corner;
    if (back < 0) throw new Error('a triangle names a corner before its turn');
    if (corner === newest) newest++;
    while (back > SEVEN_BITS) {
      bytes.push((back & SEVEN_BITS) | GOES_ON);
      back >>= 7;
    }
    bytes.push(back);
  }
  return bytes;
}

export function packStone({ positions, normals, sky, sand, near, afar }: Stone): Uint8Array {
  const corners = positions.length / 3;
  const least = [Infinity, Infinity, Infinity];
  const most = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < positions.length; i++) {
    least[i % 3] = Math.min(least[i % 3], positions[i]);
    most[i % 3] = Math.max(most[i % 3], positions[i]);
  }
  const size = most.map((value, axis) => value - least[axis]);
  const nearBytes = packTriangles(near);
  const bytes = new Uint8Array(
    HEAD + corners * BYTES_A_CORNER + nearBytes.length + afar.length * 2,
  );
  const file = new DataView(bytes.buffer);
  file.setUint32(0, MARK, true);
  file.setUint32(4, corners, true);
  file.setUint32(8, near.length, true);
  file.setUint32(12, afar.length, true);
  for (let axis = 0; axis < 3; axis++) {
    file.setFloat32(16 + axis * 4, least[axis], true);
    file.setFloat32(28 + axis * 4, size[axis], true);
  }
  let at = HEAD;
  for (let i = 0; i < corners; i++, at += BYTES_A_CORNER) {
    const place = [0, 1, 2].map((axis) =>
      Math.round(((positions[i * 3 + axis] - least[axis]) / size[axis]) * FINEST_PLACE),
    );
    file.setUint32(at, place[0] | (place[1] << 10) | (place[2] << 20), true);
    const [x, y, z] = [normals[i * 3], normals[i * 3 + 1], normals[i * 3 + 2]];
    const around = Math.abs(x) + Math.abs(y) + Math.abs(z);
    let [u, v] = [x / around, z / around];
    if (y < 0) {
      [u, v] = [(1 - Math.abs(v)) * (u < 0 ? -1 : 1), (1 - Math.abs(u)) * (v < 0 ? -1 : 1)];
    }
    file.setInt8(at + 4, Math.round(u * 127));
    file.setInt8(at + 5, Math.round(v * 127));
    file.setUint8(at + 6, Math.round(sky[i] * FINEST_SHARE));
    file.setUint8(at + 7, Math.round(sand[i] * FINEST_SHARE));
  }
  bytes.set(nearBytes, at);
  at += nearBytes.length;
  for (const corner of afar) {
    file.setUint16(at, corner, true);
    at += 2;
  }
  return bytes;
}

export function unpackStone(bytes: Uint8Array): Stone {
  const file = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.byteLength < HEAD || file.getUint32(0, true) !== MARK) {
    throw new Error('not a carved stone: it does not begin as one');
  }
  const corners = file.getUint32(4, true);
  const near = new Uint16Array(file.getUint32(8, true));
  const afar = new Uint16Array(file.getUint32(12, true));
  const least = [0, 1, 2].map((axis) => file.getFloat32(16 + axis * 4, true));
  const size = [0, 1, 2].map((axis) => file.getFloat32(28 + axis * 4, true));
  const positions = new Float32Array(corners * 3);
  const normals = new Float32Array(corners * 3);
  const sky = new Float32Array(corners);
  const sand = new Float32Array(corners);
  let at = HEAD;
  for (let i = 0; i < corners; i++, at += BYTES_A_CORNER) {
    const place = file.getUint32(at, true);
    for (let axis = 0; axis < 3; axis++) {
      const share = ((place >>> (10 * axis)) & FINEST_PLACE) / FINEST_PLACE;
      positions[i * 3 + axis] = least[axis] + share * size[axis];
    }
    let x = file.getInt8(at + 4) / 127;
    let z = file.getInt8(at + 5) / 127;
    const y = 1 - Math.abs(x) - Math.abs(z);
    if (y < 0) {
      [x, z] = [(1 - Math.abs(z)) * (x < 0 ? -1 : 1), (1 - Math.abs(x)) * (z < 0 ? -1 : 1)];
    }
    const long = Math.sqrt(x * x + y * y + z * z);
    normals[i * 3] = x / long;
    normals[i * 3 + 1] = y / long;
    normals[i * 3 + 2] = z / long;
    sky[i] = file.getUint8(at + 6) / FINEST_SHARE;
    sand[i] = file.getUint8(at + 7) / FINEST_SHARE;
  }
  let newest = 0;
  for (let i = 0; i < near.length; i++) {
    let back = 0;
    for (let shift = 0; ; shift += 7) {
      const byte = bytes[at++];
      back |= (byte & SEVEN_BITS) << shift;
      if (byte < GOES_ON) break;
    }
    near[i] = newest - back;
    if (back === 0) newest++;
  }
  for (let i = 0; i < afar.length; i++, at += 2) afar[i] = file.getUint16(at, true);
  if (at !== bytes.byteLength) throw new Error('a carved stone cut short, or with more in it');
  return { positions, normals, sky, sand, near, afar };
}
