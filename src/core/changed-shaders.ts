import { ShaderLib, type Material, type Shader } from 'three';

// Most materials are three.js's own with a few lines of the shader changed, by one function after
// another. three.js shares one compiled shader between the materials that say they have the same,
// and takes their word for it: told apart by names given by hand, two that differed under one name
// were drawn alike (fronds on the ground swayed with the palms' wind), and two that were alike under
// two names were each built whenever the page opened. So a changed shader's name is its own text.
// What is only a number belongs in a uniform: written into the text, it makes another shader.

/** Changes a shader: its text, and the uniforms that text asks for. */
export type ShaderChange = (shader: Shader) => void;

const allChanges = new WeakMap<Material, ShaderChange[]>();

/** What has been asked for so far of a material's shader, if anything has. */
function changesTo(material: Material): ShaderChange[] | undefined {
  const changes = allChanges.get(material);
  if (changes === undefined && Object.hasOwn(material, 'onBeforeCompile'))
    throw new Error(`${material.name || material.type}: its shader is changed in another way too`);
  return changes;
}

/** The shader of three.js's that each kind of material begins as. */
const BEGINS_AS: Partial<Record<string, Shader>> = {
  MeshLambertMaterial: ShaderLib.lambert,
  MeshDepthMaterial: ShaderLib.depth,
  PointsMaterial: ShaderLib.points,
};

function textOnceChanged({ type }: Material, changes: readonly ShaderChange[]): string {
  const { vertexShader, fragmentShader } = BEGINS_AS[type] ?? {};
  if (vertexShader === undefined || fragmentShader === undefined)
    throw new Error(`which shader a ${type} begins as is not known here`);
  const shader: Shader = { uniforms: {}, vertexShader, fragmentShader };
  for (const change of changes) change(shader);
  return shader.vertexShader + shader.fragmentShader;
}

/** Has a material's shader changed so, after whatever other changes have been asked for. Returns the same material. */
export function changeShader<Changed extends Material>(
  material: Changed,
  change: ShaderChange,
): Changed {
  const changesBefore = changesTo(material);
  if (changesBefore !== undefined) {
    changesBefore.push(change);
    return material;
  }
  const changes = [change];
  allChanges.set(material, changes);
  material.onBeforeCompile = (shader) => {
    for (const each of changes) each(shader);
  };
  material.customProgramCacheKey = () => textOnceChanged(material, changes);
  return material;
}

/** Has a material's shader changed as another's is, whatever is asked for that one and whenever. */
export function changeShaderAsThatOf(material: Material, another: Material): void {
  changeShader(material, (shader) => {
    for (const change of changesTo(another) ?? []) change(shader);
  });
}
