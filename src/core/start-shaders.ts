import type {
  Camera,
  InstancedMesh,
  Material,
  Mesh,
  Object3D,
  Scene,
  WebGLProgram as Shader,
  WebGLRenderer,
} from 'three';
import { twinsOf } from '../world/dissolving';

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
  // (and as each is drawn while it is part gone, if that is with another material: nothing is, yet,
  // so those are asked for last)
  for (const [sort, thing] of [...found]) {
    for (const material of twinsOf((thing as Mesh).material)) {
      const partGone = Object.create(thing, { material: { value: material } }) as Object3D;
      found.set(`${sort}, part gone`, partGone);
    }
  }
  return found;
}

export interface ShaderStarter {
  /** Has the driver begin on the shaders of whatever has come into the scene since this was last called. */
  startThoseOfNewThings: () => void;
  /** Has it begin on those of some materials, whose shaders have changed. */
  startThoseOf: (isWanted: (material: Material) => boolean) => void;
  /**
   * Once a frame: has one of those the driver has done with made ready to draw with, though nothing in
   * sight needs it yet. (To ask the driver where a shader's uniforms are halts the program till the
   * graphics process has caught up; and a dive into the sea wants seven new shaders in one frame.)
   */
  makeOneReady: () => void;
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
  const gl = renderer.getContext();
  const sideBySide = gl.getExtension('KHR_parallel_shader_compile');
  const areReady = new WeakSet<Shader>();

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
    makeOneReady() {
      const shaders = renderer.info.programs;
      if (sideBySide === null || shaders === null) return;
      // (of a lost context the driver says every shader is built, and has none)
      if (gl.isContextLost()) return;
      for (const shader of shaders) {
        if (areReady.has(shader)) continue;
        // (this alone the driver answers without a halt)
        const { COMPLETION_STATUS_KHR: isBuilt } = sideBySide;
        if (gl.getProgramParameter(shader.program as WebGLProgram, isBuilt) !== true) continue;
        shader.getUniforms();
        shader.getAttributes();
        areReady.add(shader);
        return;
      }
    },
  };
}
