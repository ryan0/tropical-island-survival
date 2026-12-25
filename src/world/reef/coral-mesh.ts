import { BufferAttribute, type BufferGeometry } from 'three';
import type { Triple } from '../../core/maths';
import { cornersOf, finishedMesh, type MouldedMesh } from '../moulded-mesh';

/**
 * What a coral's surface is like close to: shares of the three patterns in the corals' surface picture. Below
 * nothing, the first says how much of it is dead rock, and the second how far it is lit as what it stands on, not
 * by its own sides; the third, of 2, is a table's coarse warts (coral-colour.glsl, reef-material.ts).
 */
export type Surface = Triple;

// The patterns are a brain coral's winding ridges, a boulder coral's fine skin, and the warts of the
// branching, table and cauliflower corals (coral-surface-picture.ts).
export const RIDGED: Surface = [1, 0, 0];
export const FINE_SKINNED: Surface = [0, 1, 0];
// (the same skin over knobs a hand's breadth across, which the shader stands on what its model leaves smooth)
export const KNOBBED: Surface = [0, 2, 0];
export const WARTY: Surface = [0, 0, 1];
/** The plate between a table's branchlets, near the eye: in full its warts sparkled. (The branchlets have a surface of their own, table-coral-shape.ts.) */
export const FAINTLY_WARTY: Surface = [0, 0, 0.5];
/** A table's top is packed with branchlets, several times as far apart as warts (coral-colour.glsl). */
export const BRANCHLETS: Surface = [0, 0, 2];
/**
 * Old dead coral rock: a little of the skin and of the warts and, said by a share below nothing, the
 * pavement's own cover (coral-colour.glsl).
 */
export const WEATHERED: Surface = [-1, 0.35, 0.35];

/** An Acropora grows at its tips, which have no colour of their own yet: near white, a little violet. */
export const GROWING_TIP: Triple = [1.5, 1.42, 1.56];

/** The finished coral, of one surface all over or of a surface for each place on it. */
export function finishedCoral(
  mesh: MouldedMesh,
  surface: Surface | ((x: number, y: number, z: number, corner: number) => Surface),
): BufferGeometry {
  const model = finishedMesh(mesh);
  const corners = cornersOf(mesh);
  const surfaces = new Float32Array(corners * 3);
  for (let corner = 0; corner < corners; corner++) {
    const at = corner * 3;
    const [x, y, z] = [mesh.places[at], mesh.places[at + 1], mesh.places[at + 2]];
    surfaces.set(typeof surface === 'function' ? surface(x, y, z, corner) : surface, at);
  }
  model.setAttribute('surface', new BufferAttribute(surfaces, 3));
  return model;
}
