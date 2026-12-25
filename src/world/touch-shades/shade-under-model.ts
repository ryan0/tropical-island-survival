import type { BufferGeometry } from 'three';
import { touchShadesConfig as config } from './touch-shades-config';

// How much of the sky a thing hides from the ground round it: a picture of its shade seen from
// above, made from its own triangles, so that a bent limb's shade is bent, a forked one's forked,
// and where the wood arches clear of the sand there is less of it.

/** The stretch of level ground a model's shade covers, in the model's own lengths. */
export interface ShadeExtent {
  fromX: number;
  toX: number;
  fromZ: number;
  toZ: number;
}

const { across, down } = config.picture;
/** Ground this near under a thing touches it, as a share of the thing's height. */
const TOUCHES_WITHIN = 0.04;
/** A triangle is marked by so many points along a side at most: a long one stands far over the ground. */
const MOST_STEPS = 48;
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

/**
 * What a model takes up over each dot of the ground: from its lowest point there to its highest.
 * Where its lowest is a side that faces up, the thing goes on below it into the ground.
 */
export interface StandsOver {
  lowest: Float32Array;
  highest: Float32Array;
}

/**
 * The corners of a model's triangles that stand no higher than `upTo` over the ground it is in,
 * nine numbers to a triangle, their heights from that ground: of a tree, its foot.
 */
export function cornersOf(model: BufferGeometry, groundAt: number, upTo: number): Float32Array {
  const places = model.getAttribute('position').array;
  const order = model.index?.array ?? Uint32Array.from({ length: places.length / 3 }, (_, i) => i);
  const corners = new Float32Array(order.length * 3);
  const highest = groundAt + upTo;
  let kept = 0;
  for (let i = 0; i < order.length; i += 3) {
    const a = order[i] * 3;
    const b = order[i + 1] * 3;
    const c = order[i + 2] * 3;
    if (places[a + 1] > highest && places[b + 1] > highest && places[c + 1] > highest) continue;
    for (const corner of [a, b, c]) {
      corners[kept] = places[corner];
      corners[kept + 1] = places[corner + 1] - groundAt;
      corners[kept + 2] = places[corner + 2];
      kept += 3;
    }
  }
  return corners.subarray(0, kept);
}

/** The same for a picture of so many dots of that ground, `across` by `down` of them unless it is told. */
export function standsOver(
  corners: Float32Array,
  extent: ShadeExtent,
  picture: { readonly across: number; readonly down: number } = config.picture,
): StandsOver {
  const { across, down } = picture;
  const lowest = new Float32Array(across * down).fill(Infinity);
  const highest = new Float32Array(across * down).fill(-Infinity);
  const dotsX = across / (extent.toX - extent.fromX);
  const dotsZ = down / (extent.toZ - extent.fromZ);
  const dotsY = Math.max(dotsX, dotsZ);
  const goesIntoTheGround = new Uint8Array(across * down);
  const mark = (x: number, y: number, z: number, facesUp: boolean) => {
    // (roots that run on under the ground shade nothing)
    if (y < 0) return;
    const column = Math.floor((x - extent.fromX) * dotsX);
    const row = Math.floor((z - extent.fromZ) * dotsZ);
    // (a trunk that leans goes out over the picture's edge)
    if (column < 0 || column >= across || row < 0 || row >= down) return;
    const dot = row * across + column;
    if (y < lowest[dot]) {
      lowest[dot] = y;
      goesIntoTheGround[dot] = facesUp ? 1 : 0;
    }
    highest[dot] = Math.max(highest[dot], y);
  };
  for (let i = 0; i < corners.length; i += 9) {
    const ax = corners[i];
    const ay = corners[i + 1];
    const az = corners[i + 2];
    const bx = corners[i + 3];
    const by = corners[i + 4];
    const bz = corners[i + 5];
    const cx = corners[i + 6];
    const cy = corners[i + 7];
    const cz = corners[i + 8];
    // (a triangle is marked at points on it less than a dot apart)
    const longest = Math.max(
      Math.abs(bx - ax) * dotsX,
      Math.abs(cx - ax) * dotsX,
      Math.abs(cx - bx) * dotsX,
      Math.abs(by - ay) * dotsY,
      Math.abs(cy - ay) * dotsY,
      Math.abs(cy - by) * dotsY,
      Math.abs(bz - az) * dotsZ,
      Math.abs(cz - az) * dotsZ,
      Math.abs(cz - bz) * dotsZ,
    );
    const facesUp = (bz - az) * (cx - ax) - (bx - ax) * (cz - az) > 0;
    const steps = Math.min(MOST_STEPS, Math.ceil(longest * 1.5) + 1);
    for (let j = 0; j <= steps; j++) {
      for (let k = 0; k <= steps - j; k++) {
        const b = j / steps;
        const c = k / steps;
        const a = 1 - b - c;
        mark(ax * a + bx * b + cx * c, ay * a + by * b + cy * c, az * a + bz * b + cz * c, facesUp);
      }
    }
  }
  for (let dot = 0; dot < lowest.length; dot++) {
    if (goesIntoTheGround[dot] === 1) lowest[dot] = 0;
  }
  return { lowest, highest };
}

/**
 * How deep in the thing's shade each dot of the ground is, 0 to 1, by the share of the sky's light it hides there: of
 * so many ways up from it, spread as that light falls, how many meet the thing.
 */
function hiddenSky(
  { lowest, highest }: StandsOver,
  extent: ShadeExtent,
  height: number,
): Float32Array {
  const dotX = (extent.toX - extent.fromX) / across;
  const dotZ = (extent.toZ - extent.fromZ) / down;
  const step = Math.min(dotX, dotZ);
  // Each way up: how far a step along it goes in dots, how far it rises, and how many steps it takes
  // to be over the thing's top.
  const ways = new Float32Array(config.waysToTheSky * 4);
  for (let way = 0; way < config.waysToTheSky; way++) {
    const level = Math.sqrt((way + 0.5) / config.waysToTheSky);
    const turn = way * GOLDEN_ANGLE;
    const rises = (Math.sqrt(1 - level * level) / level) * step;
    ways[way * 4] = (Math.cos(turn) * step) / dotX;
    ways[way * 4 + 1] = rises;
    ways[way * 4 + 2] = (Math.sin(turn) * step) / dotZ;
    ways[way * 4 + 3] = Math.ceil(height / rises);
  }

  function isHiddenAlong(way: number, fromColumn: number, fromRow: number): boolean {
    const alongX = ways[way * 4];
    const rises = ways[way * 4 + 1];
    const alongZ = ways[way * 4 + 2];
    const steps = ways[way * 4 + 3];
    let x = fromColumn + 0.5;
    let z = fromRow + 0.5;
    for (let taken = 0; taken < steps; taken++) {
      const at = Math.floor(z) * across + Math.floor(x);
      if (lowest[at] <= (taken + 1) * rises && highest[at] >= taken * rises) return true;
      x += alongX;
      z += alongZ;
      if (x < 0 || x >= across || z < 0 || z >= down) return false;
    }
    return false;
  }

  const hidden = new Float32Array(across * down);
  const touches = height * TOUCHES_WITHIN;
  for (let row = 0; row < down; row++) {
    for (let column = 0; column < across; column++) {
      const dot = row * across + column;
      if (lowest[dot] <= touches) {
        hidden[dot] = 1;
        continue;
      }
      let met = 0;
      for (let way = 0; way < config.waysToTheSky; way++) {
        if (isHiddenAlong(way, column, row)) met++;
      }
      hidden[dot] = Math.pow(met / config.waysToTheSky, config.deepened);
    }
  }
  return hidden;
}

/** Each dot with its eight neighbours: so few ways up leave steps in the shade. */
function softened(shade: Float32Array): Float32Array {
  const soft = new Float32Array(shade.length);
  for (let row = 1; row < down - 1; row++) {
    for (let column = 1; column < across - 1; column++) {
      const dot = row * across + column;
      for (let beside = -1; beside <= 1; beside++) {
        const at = dot + beside * across;
        soft[dot] += (shade[at - 1] + 2 * shade[at] + shade[at + 1]) * (beside === 0 ? 2 : 1);
      }
      soft[dot] /= 16;
    }
  }
  return soft;
}

/**
 * A model's shade on the ground: a picture (0 to 1, `across` by `down`) and the ground it covers.
 * `size` is how large the things of that model are, more or less.
 */
export function shadeUnder(
  model: BufferGeometry,
  groundAt: number,
  size: number,
): { shade: Float32Array; extent: ShadeExtent } {
  const upTo = config.upTo / size;
  const corners = cornersOf(model, groundAt, upTo);
  const extent: ShadeExtent = { fromX: Infinity, toX: -Infinity, fromZ: Infinity, toZ: -Infinity };
  let height = 0;
  for (let i = 0; i < corners.length; i += 3) {
    if (corners[i + 1] > upTo) {
      height = upTo;
      continue;
    }
    extent.fromX = Math.min(extent.fromX, corners[i]);
    extent.toX = Math.max(extent.toX, corners[i]);
    height = Math.max(height, corners[i + 1]);
    extent.fromZ = Math.min(extent.fromZ, corners[i + 2]);
    extent.toZ = Math.max(extent.toZ, corners[i + 2]);
  }
  const reach = Math.min(height * config.reach.ofItsHeight, config.reach.atMost / size);
  extent.fromX -= reach;
  extent.toX += reach;
  extent.fromZ -= reach;
  extent.toZ += reach;
  const shade = softened(hiddenSky(standsOver(corners, extent), extent, height));
  // (nothing of it is left at the picture's edge, or its card would show)
  const edgeX = (reach / (extent.toX - extent.fromX)) * across;
  const edgeZ = (reach / (extent.toZ - extent.fromZ)) * down;
  for (let row = 0; row < down; row++) {
    for (let column = 0; column < across; column++) {
      const fromEdge = Math.min(
        column / edgeX,
        (across - 1 - column) / edgeX,
        row / edgeZ,
        (down - 1 - row) / edgeZ,
        1,
      );
      shade[row * across + column] *= fromEdge * (2 - fromEdge);
    }
  }
  return { shade, extent };
}
