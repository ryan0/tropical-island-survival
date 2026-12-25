import { InstancedBufferAttribute, type IUniform, type Material, type Mesh } from 'three';

// A square of plants changes its shape, or comes and goes, over a few metres of the eye's way
// and not in one frame (instance-cells.ts): while it does, a shape is drawn through a stipple
// that leaves out a share of the screen's dots, and where one shape gives way to another the
// second takes exactly the dots the first leaves, so that every dot has one of the two and
// nothing is seen through both. (A square changed at once: sixteen metres of shrubs in one
// frame, "far too noticeable and jarring" on the phone, 7 December 2026.)
//
// How far gone a mesh is, it carries as an attribute that all its instances share: a uniform
// would be the material's, and one material draws many squares.

/**
 * The attribute: the share of the mesh's dots left out, below nought where it takes the dots that
 * the other shape leaves. (One number and not two: a shader hands it on for every corner.)
 */
const GOES = 'goes';
// A shape comes or goes over this much of the eye's way (m): the last of the way out to where a
// square's simpler shape takes over, or to where the square is shown no more. (Half of it to
// either side of where the simpler takes over drew the full shape that much further off: 85
// thousand triangles more in a frame along the hedge.)
export const DISSOLVES_OVER = 3;
/** One value for every instance of a mesh: it steps on once in this many instances. */
const EVERY_INSTANCE = 1 << 30;

// Where a dot falls in the stipple, from 0 to 1: a pattern with no rows or lumps in it
// (interleaved gradient noise), worked out with no table and no picture. It is asked at the very
// end of a shader, when every picture has been read, and only of what is part gone.
// It is laid over the directions from the eye, a dot to a dot in the middle of the view, and so
// turns with the world as the eye does. (Laid over the screen, whatever was part gone slid under
// it as the head turned and sparkled all over: the tufts from three to seven metres round the
// player always are part gone, 24 December 2026.) The shadows' picture has no eye, and keeps the
// pattern on its own dots.
const FALLS_IN_THE_STIPPLE = `
#ifndef FALLS_IN_THE_STIPPLE
#define FALLS_IN_THE_STIPPLE
uniform vec3 uDotsOfView;
float fallsInTheStipple() {
  #ifdef DEPTH_PACKING
    vec2 at = gl_FragCoord.xy;
  #else
    vec3 way = vec3( ( gl_FragCoord.xy - uDotsOfView.xy ) / uDotsOfView.z, -1.0 ) * mat3( viewMatrix );
    vec2 at = floor( uDotsOfView.z * vec2( atan( way.x, way.z ), atan( way.y, length( way.xz ) ) ) );
  #endif
  return fract( 52.9829189 * fract( dot( at, vec2( 0.06711056, 0.00583715 ) ) ) );
}
#endif
`;
const STIPPLE = `
  if ( vGoes != 0.0 ) {
    float goesStipple = fallsInTheStipple();
    if ( vGoes < 0.0 ) goesStipple = 1.0 - goesStipple;
    if ( goesStipple < abs( vGoes ) ) discard;
  }
`;
const MAIN_BEGINS = /void\s+main\s*\(\s*\)\s*\{/;

const dissolving = new WeakSet<Material>();
/** Those of them the debug panel has drawn with no stipple for now. */
const drawnWhole = new WeakSet<Material>();
const isDrawnWholeForNow = (material: Material) => drawnWhole.has(material);

/**
 * Has a material draw a mesh through the stipple, by the mesh's `goes`. A mesh without the
 * attribute is drawn whole. A material is changed once, however many squares it draws.
 *
 * The debug panel can have the stipple taken out of the shader again, to read what it costs
 * (`drawnWholeForNow`): a shader that may leave a dot out is one the graphics card cannot take
 * its shortcuts with, and since 7 December 2026 that is every shader a square is drawn with.
 * `dotsOfView` is the shared uniform of the screen's middle and its dots to a radian.
 */
function dissolvingByStipple(material: Material | Material[], dotsOfView: IUniform): void {
  for (const each of Array.isArray(material) ? material : [material]) {
    if (dissolving.has(each)) continue;
    dissolving.add(each);
    drawAsAnotherThroughStipple(each, each, dotsOfView);
  }
}

/** Has `material` draw as `another` does (which may be itself, as it is until now), but through the stipple. */
function drawAsAnotherThroughStipple(
  material: Material,
  another: Material,
  dotsOfView: IUniform,
): void {
  const changeBefore = another.onBeforeCompile.bind(another);
  // (a shader's name must tell it from every other: three.js names one, unless told, by the
  // text of what changes it, which from here on is this function's for all of them)
  const nameBefore = another.customProgramCacheKey.bind(another);
  const changedBefore = another.onBeforeCompile.toString();
  material.customProgramCacheKey = () =>
    `${nameBefore()}, ${changedBefore}, ${isDrawnWholeForNow(material) ? 'whole' : 'dissolving'}`;
  material.onBeforeCompile = (shader, renderer) => {
    changeBefore(shader, renderer);
    if (isDrawnWholeForNow(material)) return;
    shader.uniforms.uDotsOfView = dotsOfView;
    shader.vertexShader =
      `attribute float ${GOES};\nvarying float vGoes;\n` +
      shader.vertexShader.replace(MAIN_BEGINS, (begins) => `${begins}\n vGoes = ${GOES};`);
    const end = shader.fragmentShader.lastIndexOf('}');
    shader.fragmentShader =
      `varying float vGoes;\n${FALLS_IN_THE_STIPPLE}` +
      shader.fragmentShader.slice(0, end) +
      STIPPLE +
      shader.fragmentShader.slice(end);
  };
  // (what three.js gives a shader for an attribute its mesh has none of: whole, and not
  // whatever the graphics driver happens to hold there)
  const withDefaults = material as Material & { defaultAttributeValues?: Record<string, number[]> };
  withDefaults.defaultAttributeValues = {
    ...withDefaults.defaultAttributeValues,
    [GOES]: [0],
  };
}

// A card that finds out what is hidden before it colours anything, as a phone's does, can do so only
// behind what is drawn by a shader that leaves no dot out. With the stipple in it, a trunk or a rock hid
// nothing in time, and was coloured itself where something nearer covered it. So a solid thing has two
// materials: its own while it is whole, and this twin of it for as long as it is part gone.
const twins = new WeakMap<Material, Material>();

function twinOf(material: Material, dotsOfView: IUniform): Material {
  const existing = twins.get(material);
  if (existing !== undefined) return existing;
  const twin = material.clone();
  twin.defines = material.defines;
  drawAsAnotherThroughStipple(twin, material, dotsOfView);
  twins.set(material, twin);
  return twin;
}

const isCutOut = ({ alphaTest, transparent }: Material) => alphaTest > 0 || transparent;

/**
 * What to draw a mesh with while it is part gone: for a solid material a twin of it, and its own
 * then leaves no dot out; a cut-out one is itself changed, and draws the whole and the part gone.
 * Asked when all else that changes the material's shader has been done.
 */
export function materialWhilePartGone(material: Material, dotsOfView: IUniform): Material {
  if (!isCutOut(material)) return twinOf(material, dotsOfView);
  dissolvingByStipple(material, dotsOfView);
  return material;
}

/** The twins that some materials have: for whoever changes them all, or has their shaders built. */
export const twinsOf = (materials: Material | Material[]): Material[] =>
  [materials].flat().flatMap((each) => twins.get(each) ?? []);

/** What a mesh wears while it is whole and while it is part gone, by what says how far gone it is. */
const worn = new WeakMap<
  InstancedBufferAttribute,
  { mesh: Mesh; whole: Mesh['material']; partGone: Mesh['material'] }
>();

/** Has a mesh drawn as far gone as `goes` says (`setGoes`), a thing it alone has. Gives what it wears while part gone. */
export function dissolves(
  mesh: Mesh,
  goes: InstancedBufferAttribute,
  dotsOfView: IUniform,
): Material[] {
  // (in a list of attributes of its own: the shape's own may be shared)
  mesh.geometry.attributes = { ...mesh.geometry.attributes, [GOES]: goes };
  const whole = mesh.material;
  const partGone = Array.isArray(whole)
    ? whole.map((each) => materialWhilePartGone(each, dotsOfView))
    : materialWhilePartGone(whole, dotsOfView);
  worn.set(goes, { mesh, whole, partGone });
  return [partGone].flat();
}

/**
 * A debug switch: has a material that draws through the stipple drawn with no stipple in its
 * shader, or with it again. Its squares then come and go at once.
 */
export function drawnWholeForNow(material: Material, isWhole: boolean): void {
  if (isDrawnWholeForNow(material) === isWhole) return;
  if (isWhole) drawnWhole.add(material);
  else drawnWhole.delete(material);
  material.needsUpdate = true;
}

/** The attribute an instance of a far shape says how far off it begins to be drawn with (m). */
export const SHOWN_BEYOND_ATTRIBUTE = 'shownBeyond';

/**
 * Has a material draw each instance of a far shape only beyond its own `shownBeyond` metres
 * from the eye, coming in through the stipple over the last of the way there: it takes the dots
 * that the square it stands for leaves as that goes from sight (instance-cells.ts). Nearer, the
 * instance is drawn at no size. `cameraPosition` is the shared uniform of where the eye is, and
 * `dotsOfView` as in `dissolvingByStipple`.
 */
export function comingInFromAfar(
  material: Material,
  cameraPosition: IUniform,
  dotsOfView: IUniform,
): void {
  const changeBefore = material.onBeforeCompile.bind(material);
  material.customProgramCacheKey = () => 'a far shape, coming in from afar';
  material.onBeforeCompile = (shader, renderer) => {
    changeBefore(shader, renderer);
    // (the shared camera uniform, not three.js's own: docs/DEVICE_NOTES.md)
    shader.uniforms.uCameraPosition = cameraPosition;
    shader.uniforms.uDotsOfView = dotsOfView;
    shader.vertexShader =
      `attribute float ${SHOWN_BEYOND_ATTRIBUTE};\nuniform vec3 uCameraPosition;\nvarying float vGoes;\n` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        [
          '#include <begin_vertex>',
          `float cameIn = clamp( 1.0 + ( distance( ( modelMatrix * instanceMatrix[3] ).xz, uCameraPosition.xz ) - ${SHOWN_BEYOND_ATTRIBUTE} ) / ${DISSOLVES_OVER.toFixed(1)}, 0.0, 1.0 );`,
          'vGoes = cameIn - 1.0;',
          'transformed *= step( 0.001, cameIn );',
        ].join('\n'),
      );
    const end = shader.fragmentShader.lastIndexOf('}');
    shader.fragmentShader =
      `varying float vGoes;\n${FALLS_IN_THE_STIPPLE}` +
      shader.fragmentShader.slice(0, end) +
      STIPPLE +
      shader.fragmentShader.slice(end);
  };
}

/** Where a thing's nearer form and its further one change places. */
export interface ChangesPlaces {
  /** Within the first of these distances from the eye there is the nearer form alone, and from the second on the further (m). */
  between: readonly [nearerAlone: number, furtherAlone: number];
  /** Both distances are multiplied by this: how far the pool of nearer forms reaches (near-instances.ts). */
  reachShare: IUniform;
  /** The shared uniforms of where the eye is, and as in `dissolvingByStipple`. */
  cameraPosition: IUniform;
  dotsOfView: IUniform;
}

/**
 * Has a material draw each instance as one of a thing's two forms, which change places as the
 * eye comes near: over the metres between, each is drawn through the stipple, the nearer in the
 * dots the further leaves, so that nothing grows or shrinks and every dot has one of the two.
 * Both forms are given the same `places`. For two forms that are one thing, leaf for leaf: through
 * a stipple the eye sees whatever else changes. (The nearest tussocks grew up out of their cards
 * and the cards then sank into the ground: "better though could still be improved", Ryan, 21
 * December 2026.)
 */
export function changingPlacesNear(
  material: Material,
  form: 'nearer' | 'further',
  { between: [nearerAlone, furtherAlone], reachShare, cameraPosition, dotsOfView }: ChangesPlaces,
): void {
  const changeBefore = material.onBeforeCompile.bind(material);
  const nameBefore = material.customProgramCacheKey.bind(material);
  material.customProgramCacheKey = () =>
    `${nameBefore()}, the ${form} form between ${nearerAlone} and ${furtherAlone}`;
  material.onBeforeCompile = (shader, renderer) => {
    changeBefore(shader, renderer);
    // (the shared camera uniform, not three.js's own: docs/DEVICE_NOTES.md)
    shader.uniforms.uCameraPosition = cameraPosition;
    shader.uniforms.uNearReach = reachShare;
    shader.uniforms.uDotsOfView = dotsOfView;
    shader.vertexShader =
      'uniform vec3 uCameraPosition;\nuniform float uNearReach;\nvarying float vNearer;\n' +
      shader.vertexShader.replace(
        '#include <project_vertex>',
        [
          `vNearer = 1.0 - smoothstep( ${nearerAlone.toFixed(1)} * uNearReach, ${furtherAlone.toFixed(1)} * uNearReach, distance( ( modelMatrix * instanceMatrix[3] ).xz, uCameraPosition.xz ) );`,
          // (at no size where nothing of it would be left)
          form === 'nearer'
            ? 'transformed *= step( 0.004, vNearer );'
            : 'transformed *= step( vNearer, 0.996 );',
          '#include <project_vertex>',
        ].join('\n'),
      );
    const end = shader.fragmentShader.lastIndexOf('}');
    shader.fragmentShader =
      `varying float vNearer;\n${FALLS_IN_THE_STIPPLE}` +
      shader.fragmentShader.slice(0, end) +
      `  if ( vNearer > 0.0 && vNearer < 1.0 && fallsInTheStipple() ${form === 'nearer' ? '>=' : '<'} vNearer ) discard;\n` +
      shader.fragmentShader.slice(end);
  };
}

/** How far gone a mesh is, for all of its instances: whole to begin with. */
export function createGoes(): InstancedBufferAttribute {
  return new InstancedBufferAttribute(new Float32Array(1), 1, false, EVERY_INSTANCE);
}

/** How far gone a thing is, as the attribute says it. */
export const asGoes = (gone: number, takesWhatIsLeft: boolean) => (takesWhatIsLeft ? -gone : gone);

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
  // (as it will be held: a share that rounds would never be found the same, and be sent every frame)
  const says = Math.fround(asGoes(gone, takesWhatIsLeft));
  if (held[0] === says) return;
  held[0] = says;
  goes.needsUpdate = true;
  const wears = worn.get(goes);
  if (wears !== undefined) wears.mesh.material = says === 0 ? wears.whole : wears.partGone;
}
