import { BufferAttribute, type BufferGeometry } from 'three';
import type { Triple } from '../../core/maths';
import { finishedMesh, type MouldedMesh } from '../moulded-mesh';

/** What a coral's surface is like close to: shares of the patterns in the corals' surface picture. */
export type Surface = Triple;

/** The finished coral, of one surface all over or of a surface for each place on it. */
export function finishedCoral(
  mesh: MouldedMesh,
  surface: Surface | ((x: number, y: number, z: number) => Surface),
): BufferGeometry {
  const model = finishedMesh(mesh);
  const corners = mesh.places.length / 3;
  const surfaces = new Float32Array(corners * 3);
  for (let corner = 0; corner < corners; corner++) {
    const at = corner * 3;
    const [x, y, z] = [mesh.places[at], mesh.places[at + 1], mesh.places[at + 2]];
    surfaces.set(typeof surface === 'function' ? surface(x, y, z) : surface, at);
  }
  model.setAttribute('surface', new BufferAttribute(surfaces, 3));
  return model;
}
