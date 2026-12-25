import { BufferAttribute, BufferGeometry, Mesh, Sphere, Vector3, type ShaderMaterial } from 'three';
import type { Point } from '../world/landmarks';
import { gridWithWholeEdges } from './grid-with-whole-edges';
import type { RowStretch } from './water-config';
import { letShapeGoOnceSent } from '../core/let-go-once-sent';
import { lengthOfSides } from '../core/maths';

// A strip of water mesh: a grid of points on the still sea, joined into triangles. The wave mesh
// and the lagoon shore band are made of these. Position is the only attribute
// (docs/DEVICE_NOTES.md).

export interface WaterStripLayout {
  /** Points in each row. */
  across: number;
  /** Rows. */
  down: number;
  /** Inside the strip only every so many of its columns and rows are drawn; its edges keep all. */
  everyColumn: number;
  everyRow: number;
  /** Where the point in `column` of `row` lies; rows are filled in one after another. */
  pointAt: (column: number, row: number) => Point;
  /** The height of the middle of the strip's bounds. */
  height: number;
  /** Room left in the bounds for the waves to move the strip. */
  roomForWaves: number;
}

export interface WaterStrip {
  mesh: Mesh;
  /** A ball round the strip's points, with room for its waves. */
  bounds: Sphere;
  triangles: number;
}

/** Rows from `first`, each stretch's `spacing` apart until it reaches its `to`, and then `last`. */
export function rowsThroughStretches(
  first: number,
  stretches: readonly RowStretch[],
  last: number,
): number[] {
  const distances: number[] = [];
  let distance = first;
  for (const stretch of stretches) {
    for (; distance > stretch.to; distance -= stretch.spacing) distances.push(distance);
  }
  distances.push(last);
  return distances;
}

/** The same triangles, the last first. */
function lastFirst(triangleCorners: readonly number[]): number[] {
  const turned: number[] = [];
  for (let at = triangleCorners.length - 3; at >= 0; at -= 3) {
    turned.push(triangleCorners[at], triangleCorners[at + 1], triangleCorners[at + 2]);
  }
  return turned;
}

export function createWaterStrip(layout: WaterStripLayout, material: ShaderMaterial): WaterStrip {
  const { corners, triangleCorners } = gridWithWholeEdges(layout);
  const positions = new Float32Array(corners.length * 3);
  let middleX = 0;
  let middleZ = 0;
  corners.forEach(({ column, row }, corner) => {
    const point = layout.pointAt(column, row);
    positions[corner * 3] = point.x;
    positions[corner * 3 + 2] = point.z;
    middleX += point.x;
    middleZ += point.z;
  });
  middleX /= corners.length;
  middleZ /= corners.length;
  let radius = 0;
  for (let at = 0; at < positions.length; at += 3) {
    radius = Math.max(radius, lengthOfSides(positions[at] - middleX, positions[at + 2] - middleZ));
  }

  const shape = new BufferGeometry();
  shape.setAttribute('position', new BufferAttribute(positions, 3));
  // (The rows run from the open sea inwards, and the eye is mostly on the land's side of them: drawn from there, what a
  // wave hides behind it is never coloured.)
  shape.setIndex(lastFirst(triangleCorners));
  const bounds = new Sphere(
    new Vector3(middleX, layout.height, middleZ),
    radius + layout.roomForWaves,
  );
  shape.boundingSphere = bounds;
  letShapeGoOnceSent(shape);
  const mesh = new Mesh(shape, material);
  // The frame step decides which strips are drawn.
  mesh.frustumCulled = false;
  return { mesh, bounds, triangles: triangleCorners.length / 3 };
}
