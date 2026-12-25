import type { Camera, InstancedMesh, Material, Mesh, Object3D, Scene, WebGLRenderer } from 'three';
import { twinsOf } from '../world/dissolving';

/** Set, `compile` asks the graphics driver for shaders and waits for none (tools/three-patches-plugin.ts). */
type PatchedRenderer = WebGLRenderer & { onlyStartsShaders?: boolean };

/** One thing of each sort that three.js builds a shader for: so many share a material that its own `compile` takes seconds. */
function oneOfEachSort(scene: Scene): Object3D[] {
  const found = new Map<string, Object3D>();
  scene.traverse((thing) => {
    const { material } = thing as Partial<Mesh>;
    if (material === undefined) return;
    const { isInstancedMesh, instanceColor } = thing as Partial<InstancedMesh>;
    const materials: Material[] = Array.isArray(material) ? material : [material];
    const sort = [
      ...materials.map(({ uuid }) => uuid),
      isInstancedMesh === true,
      // (three.js: null where there is none)
      isInstancedMesh === true && instanceColor !== null,
    ].join();
    if (!found.has(sort)) found.set(sort, thing);
  });
  return [...found.values()];
}

/**
 * Has the graphics driver begin on every shader of the scene, all at once, which it builds side
 * by side. Each is waited for only when it is first drawn with: asked for one at a time, as things
 * came into view, each was a halt.
 */
export function startShaders(
  renderer: WebGLRenderer,
  scene: Scene,
  camera: Camera,
  isWanted: (material: Material) => boolean = () => true,
): void {
  const things = oneOfEachSort(scene).filter((thing) =>
    [(thing as Mesh).material].flat().some(isWanted),
  );
  // (and as each is drawn while it is part gone, if that is with another material: nothing is, yet,
  // so those are asked for last)
  const partGone = things.flatMap((thing) =>
    twinsOf((thing as Mesh).material).map(
      (material) => Object.create(thing, { material: { value: material } }) as Object3D,
    ),
  );
  // (the scene in all but what `compile` goes through for its materials)
  const sceneOfThem = Object.create(scene) as Scene;
  sceneOfThem.traverse = (visit) => {
    [...things, ...partGone].forEach(visit);
  };
  const patched: PatchedRenderer = renderer;
  patched.onlyStartsShaders = true;
  renderer.compile(sceneOfThem, camera);
  patched.onlyStartsShaders = false;
}
