import {
  FrontSide,
  InstancedMesh,
  Matrix4,
  MeshLambertMaterial,
  Vector3,
  type BufferAttribute,
  type BufferGeometry,
  type Material,
  type Quaternion,
  type Scene,
  type Side,
} from 'three';

/**
 * Many copies of one shape, drawn together. They cast no shadow: the shadow map is redrawn only
 * when the player moves on, so the shadow of anything that moves would be left behind.
 */
export function addInstances(
  scene: Scene,
  shape: BufferGeometry,
  material: Material,
  count: number,
): InstancedMesh {
  const mesh = new InstancedMesh(shape, material, count);
  // three.js would hide them all whenever the one shape at the origin is out of view.
  mesh.frustumCulled = false;
  mesh.instanceMatrix.needsUpdate = true;
  scene.add(mesh);
  return mesh;
}

/** White, for each copy's own colour to tint. */
export function whiteMaterial(side: Side = FrontSide): MeshLambertMaterial {
  return new MeshLambertMaterial({ color: 0xffffff, side });
}

/** Has only the first so many instances' share of an attribute sent to the graphics card. */
export function sendFirst(attribute: BufferAttribute, count: number): void {
  attribute.updateRange.offset = 0;
  attribute.updateRange.count = count * attribute.itemSize;
  attribute.needsUpdate = true;
}

/**
 * Has a mesh draw the first so many of its instances, and those alone sent. A mesh with none is not
 * shown: three.js would send all it might hold and take up its shader, to draw nothing.
 */
export function showFirst(mesh: InstancedMesh, count: number): void {
  mesh.count = count;
  mesh.visible = count > 0;
  if (count === 0) return;
  sendFirst(mesh.instanceMatrix, count);
  if (mesh.instanceColor !== null) sendFirst(mesh.instanceColor, count);
}

/**
 * Copies so many instances' numbers, `each` of them for one, from one list's place into another's. (One by one: a
 * part of a typed list, to be copied at once, is an object made anew each time, and this is asked in every frame.)
 */
export function copyInstances(
  from: Float32Array,
  first: number,
  count: number,
  into: Float32Array,
  at: number,
  each: number,
): void {
  const shift = (first - at) * each;
  for (let i = at * each; i < (at + count) * each; i++) into[i] = from[i + shift];
}

export type PlaceInstance = (
  mesh: InstancedMesh,
  index: number,
  x: number,
  y: number,
  z: number,
  turn: Quaternion,
  scaleX: number,
  scaleY: number,
  scaleZ: number,
) => void;

/** The returned function is safe to call every frame: it reuses its own working values. */
export function createInstancePlacer(): PlaceInstance {
  const position = new Vector3();
  const scale = new Vector3();
  const matrix = new Matrix4();

  return (mesh, index, x, y, z, turn, scaleX, scaleY, scaleZ) => {
    matrix.compose(position.set(x, y, z), turn, scale.set(scaleX, scaleY, scaleZ));
    mesh.setMatrixAt(index, matrix);
  };
}
