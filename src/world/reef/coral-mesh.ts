import { BufferAttribute, type BufferGeometry } from 'three';
import type { Triple } from '../../core/maths';
import { finishedMesh, type MouldedMesh } from '../moulded-mesh';

/**
 * What a coral's surface is like close to: shares of the three patterns in the corals' surface picture. Below
 * nothing, the first says how much of it is dead rock, and the second how far it is lit as what it stands on, not
 * by its own sides; the third, of 2, is a table's coarse warts (coral-colour.glsl, reef-material.ts).
 */
export type Surface = Triple;

/** The finished coral, of one surface all over or of a surface for each place on it. */
export function finishedCoral(
  mesh: MouldedMesh,
  surface: Surface | ((x: number, y: number, z: number, corner: number) => Surface),
): BufferGeometry {
  const model = finishedMesh(mesh);
  const corners = mesh.places.length / 3;
  const surfaces = new Float32Array(corners * 3);
  for (let corner = 0; corner < corners; corner++) {
    const at = corner * 3;
    const [x, y, z] = [mesh.places[at], mesh.places[at + 1], mesh.places[at + 2]];
    surfaces.set(typeof surface === 'function' ? surface(x, y, z, corner) : surface, at);
  }
  model.setAttribute('surface', new BufferAttribute(surfaces, 3));
  return model;
}
