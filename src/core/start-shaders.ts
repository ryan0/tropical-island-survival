import type { Camera, InstancedMesh, Material, Mesh, Object3D, Scene, WebGLRenderer } from 'three';

/** Set, `compile` asks the graphics driver for shaders and waits for none (tools/three-patches-plugin.ts). */
type PatchedRenderer = WebGLRenderer & { onlyStartsShaders?: boolean };

/** One thing of each sort that three.js builds a shader for, by the sort's name: so many share a material that its own `compile` takes seconds. */
function oneOfEachSort(scene: Scene): Map<string, Object3D> {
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
  return found;
}

export interface ShaderStarter {
  /** Has the driver begin on the shaders of whatever has come into the scene since this was last called. */
  startThoseOfNewThings: () => void;
  /** Has it begin on those of some materials, whose shaders have changed. */
  startThoseOf: (isWanted: (material: Material) => boolean) => void;
}

/**
 * Has the graphics driver begin on every shader of the scene, all at once, which it builds side
 * by side. Each is waited for only when it is first drawn with: asked for one at a time, as things
 * came into view, each was a halt.
 */
export function createShaderStarter(
  renderer: WebGLRenderer,
  scene: Scene,
  camera: Camera,
): ShaderStarter {
  const sortsStarted = new Set<string>();

  function start(things: Object3D[]): void {
    // (the scene in all but what `compile` goes through for its materials)
    const sceneOfThem = Object.create(scene) as Scene;
    sceneOfThem.traverse = (visit) => {
      things.forEach(visit);
    };
    const patched: PatchedRenderer = renderer;
    patched.onlyStartsShaders = true;
    renderer.compile(sceneOfThem, camera);
    patched.onlyStartsShaders = false;
  }

  return {
    startThoseOfNewThings() {
      const things: Object3D[] = [];
      for (const [sort, thing] of oneOfEachSort(scene)) {
        if (sortsStarted.has(sort)) continue;
        sortsStarted.add(sort);
        things.push(thing);
      }
      start(things);
    },
    startThoseOf(isWanted) {
      const isOfThem = (thing: Object3D) => [(thing as Mesh).material].flat().some(isWanted);
      start([...oneOfEachSort(scene).values()].filter(isOfThem));
    },
  };
}
