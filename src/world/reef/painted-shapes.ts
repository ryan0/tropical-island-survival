import { BufferGeometry, Float32BufferAttribute } from 'three';
import { FULL_TURN, type Triple } from '../../core/maths';
import type { Random } from '../../core/random';

// The reef's models are made of simple shapes, each corner moved and painted with a colour, then
// joined into one model.

/** A brightness, the same in red, green and blue, or a colour. */
export type Paint = number | Triple;
/** Where a corner of a shape goes, given where it is. */
export type Move = (x: number, y: number, z: number) => Triple;
/** The paint of a corner, given where it ended up. */
export type Painter = (x: number, y: number, z: number) => Paint;
/** A smooth field over space, from -1 to 1. */
export type LumpyField = (x: number, y: number, z: number) => number;

/** One model of the shapes' triangles, each corner with its position, normal, colour and uv. */
export function joined(shapes: readonly BufferGeometry[]): BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const colours: number[] = [];
  const uvs: number[] = [];
  for (const shape of shapes) {
    const corners = shape.index === null ? shape : shape.toNonIndexed();
    appendAll(positions, corners.getAttribute('position').array);
    appendAll(normals, corners.getAttribute('normal').array);
    appendAll(colours, corners.getAttribute('color').array);
    appendAll(uvs, corners.getAttribute('uv').array);
  }

  const model = new BufferGeometry();
  model.setAttribute('position', new Float32BufferAttribute(positions, 3));
  model.setAttribute('normal', new Float32BufferAttribute(normals, 3));
  model.setAttribute('color', new Float32BufferAttribute(colours, 3));
  model.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  return model;
}

function appendAll(target: number[], values: ArrayLike<number>): void {
  for (const value of Array.from(values)) target.push(value);
}

/** Moves every corner of the shape and paints it, and works out its normals again. Returns the same shape. */
export function shapedAndPainted(
  shape: BufferGeometry,
  move: Move,
  paint: Painter,
): BufferGeometry {
  const position = shape.getAttribute('position');
  const colours: number[] = [];
  for (let i = 0; i < position.count; i++) {
    const [x, y, z] = move(position.getX(i), position.getY(i), position.getZ(i));
    position.setXYZ(i, x, y, z);
    const colour = paint(x, y, z);
    if (typeof colour === 'number') colours.push(colour, colour, colour);
    else colours.push(...colour);
  }
  shape.setAttribute('color', new Float32BufferAttribute(colours, 3));
  shape.computeVertexNormals();
  return shape;
}

const unmoved: Move = (x, y, z) => [x, y, z];

/** Paints every corner of the shape, and works out its normals again. Returns the same shape. */
export function painted(shape: BufferGeometry, paint: Painter): BufferGeometry {
  return shapedAndPainted(shape, unmoved, paint);
}

interface Sine {
  phase: number;
  frequency: number;
}

interface Wave {
  alongX: Sine;
  alongY: Sine;
  alongZ: Sine;
}

function randomSine(random: Random): Sine {
  const phase = random() * FULL_TURN;
  const frequency = 2 + random() * 5;
  return { phase, frequency };
}

/** A few waves with random phases: cheap, smooth, and different for every model. */
export function lumpyField(random: Random, waveCount: number): LumpyField {
  const waves: Wave[] = [];
  for (let i = 0; i < waveCount; i++) {
    const alongX = randomSine(random);
    const alongY = randomSine(random);
    const alongZ = randomSine(random);
    waves.push({ alongX, alongY, alongZ });
  }

  return (x, y, z) => {
    let sum = 0;
    for (const { alongX, alongY, alongZ } of waves) {
      sum +=
        Math.sin(x * alongX.frequency + alongX.phase) *
        Math.sin(y * alongY.frequency + alongY.phase) *
        Math.sin(z * alongZ.frequency + alongZ.phase);
    }
    return sum / waveCount;
  };
}
