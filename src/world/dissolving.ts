import { InstancedBufferAttribute, type Material } from 'three';

// A square of plants changes its shape, or comes and goes, over a few metres of the eye's way
// and not in one frame (instance-cells.ts): while it does, a shape is drawn through a stipple
// that leaves out a share of the screen's dots, and where one shape gives way to another the
// second takes exactly the dots the first leaves, so that every dot has one of the two and
// nothing is seen through both. (A square changed at once: sixteen metres of shrubs in one
// frame, "far too noticeable and jarring" on the phone, 7 December 2026.)
//
// How far gone a mesh is, it carries as an attribute that all its instances share: a uniform
// would be the material's, and one material draws many squares.

/** The attribute: the share of the mesh's dots left out, and whether it takes the dots the other shape leaves (1) or leaves them (0). */
const GOES = 'goes';
/** One value for every instance of a mesh: it steps on once in this many instances. */
const EVERY_INSTANCE = 1 << 30;

// Where a dot falls in the stipple, from 0 to 1: a pattern with no rows or lumps in it
// (interleaved gradient noise), worked out from the dot's place on the screen with no table and
// no picture. It is asked at the very end of a shader, when every picture has been read.
const STIPPLE = `
  float goesStipple = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) );
  if ( vGoes.y > 0.5 ) goesStipple = 1.0 - goesStipple;
  if ( goesStipple < vGoes.x ) discard;
`;
const MAIN_BEGINS = /void\s+main\s*\(\s*\)\s*\{/;

const dissolving = new WeakSet<Material>();

/**
 * Has a material draw a mesh through the stipple, by the mesh's `goes`. A mesh without the
 * attribute is drawn whole. A material is changed once, however many squares it draws.
 */
export function dissolvingByStipple(material: Material | Material[]): void {
  for (const each of Array.isArray(material) ? material : [material]) {
    if (dissolving.has(each)) continue;
    dissolving.add(each);
    const changeBefore = each.onBeforeCompile.bind(each);
    // (a shader's name must tell it from every other: three.js names one, unless told, by the
    // text of what changes it, which from here on is this function's for all of them)
    const nameBefore = each.customProgramCacheKey.bind(each);
    const changedBefore = each.onBeforeCompile.toString();
    each.customProgramCacheKey = () => `${nameBefore()}, ${changedBefore}, dissolving`;
    each.onBeforeCompile = (shader, renderer) => {
      changeBefore(shader, renderer);
      shader.vertexShader =
        `attribute vec2 ${GOES};\nvarying vec2 vGoes;\n` +
        shader.vertexShader.replace(MAIN_BEGINS, (begins) => `${begins}\n vGoes = ${GOES};`);
      const end = shader.fragmentShader.lastIndexOf('}');
      shader.fragmentShader =
        'varying vec2 vGoes;\n' +
        shader.fragmentShader.slice(0, end) +
        STIPPLE +
        shader.fragmentShader.slice(end);
    };
    // (what three.js gives a shader for an attribute its mesh has none of: whole, and not
    // whatever the graphics driver happens to hold there)
    const withDefaults = each as Material & { defaultAttributeValues?: Record<string, number[]> };
    withDefaults.defaultAttributeValues = {
      ...withDefaults.defaultAttributeValues,
      [GOES]: [0, 0],
    };
  }
}

/** How far gone a mesh is, for all of its instances: whole to begin with. */
export function createGoes(): InstancedBufferAttribute {
  return new InstancedBufferAttribute(new Float32Array(2), 2, false, EVERY_INSTANCE);
}

/** The name a shape holds its `createGoes` under. */
export const GOES_ATTRIBUTE = GOES;

/**
 * Says how far gone a mesh is: `gone` of its dots are left out (0 whole, 1 nothing), and it
 * `takesWhatIsLeft` if it is the shape coming in where another goes out by the same share.
 */
export function setGoes(
  goes: InstancedBufferAttribute,
  gone: number,
  takesWhatIsLeft: boolean,
): void {
  const held = goes.array as Float32Array;
  const takes = takesWhatIsLeft ? 1 : 0;
  if (held[0] === gone && held[1] === takes) return;
  held[0] = gone;
  held[1] = takes;
  goes.needsUpdate = true;
}
