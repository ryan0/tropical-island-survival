import type { DirectionalLight, WebGLRenderer, WebGLRenderTarget } from 'three';

// What a device has in its shadows' picture, read back from the graphics card and put into
// words: on Ryan's phone nothing took a shadow while the desktop's ground did (27 November 2026),
// and nothing on a desktop can say why. It is asked for with a button of the debug panel, since
// reading a picture back holds the frame up. (tools/phone/shadows.ts draws shadows by
// themselves, and uses the same reading.)

// The picture is read along rows this far apart.
const ROWS_APART = 32;
// A dot holds something that casts a shadow if it is nearer the lamp than this share of the way
// to the far side (the picture is cleared to the far side itself).
const NEARER_THAN_FAR = 0.999;

/**
 * How a depth of 0 to 1 is packed into a dot's four colours: into two of them, with that of the other
 * drawing in the other two, as the island has it (shadow-reading.ts), or into all four, as three.js does.
 */
type DepthPacked = 'in two' | 'in four';

function depthOf(dots: Uint8Array, at: number, packed: DepthPacked): number {
  if (packed === 'in two') return (dots[at] * 256 + dots[at + 1]) / 65535;
  // (the two finest steps are finer than anything asked of it here)
  return (dots[at + 2] / 256 + dots[at + 3]) / 256;
}

export interface ShadowsPicture {
  dotsAcross: number;
  /** The share of the picture, 0 to 1, with something in it that casts a shadow. */
  holdsACaster: number;
  /** The share that holds no colour at all: never drawn into, nor even cleared. */
  blank: number;
  /** The nearest thing to the lamp, 0 at the lamp to 1 at the far side of its box. */
  nearest: number;
}

/** What is in a lamp's shadow picture, or null if none has been drawn. */
export function readShadowsPicture(
  renderer: WebGLRenderer,
  lamp: DirectionalLight,
  packed: DepthPacked = 'in two',
): ShadowsPicture | null {
  // (three.js's types say the lamp always has one; it has none until the first is drawn)
  const picture = lamp.shadow.map as WebGLRenderTarget | null;
  if (picture === null) return null;

  const { width, height } = picture;
  const row = new Uint8Array(width * 4);
  let dots = 0;
  let holdACaster = 0;
  let blank = 0;
  let nearest = 1;
  for (let y = ROWS_APART / 2; y < height; y += ROWS_APART) {
    renderer.readRenderTargetPixels(picture, 0, y, width, 1, row);
    for (let at = 0; at < row.length; at += 4) {
      const depth = depthOf(row, at, packed);
      dots++;
      if (depth < NEARER_THAN_FAR) holdACaster++;
      if (row[at] + row[at + 1] + row[at + 2] + row[at + 3] === 0) blank++;
      nearest = Math.min(nearest, depth);
    }
  }
  return { dotsAcross: width, holdsACaster: holdACaster / dots, blank: blank / dots, nearest };
}

export function describeShadowsPicture(picture: ShadowsPicture | null): string {
  if (picture === null) return 'no picture yet';
  const share = (part: number) => `${(100 * part).toFixed(1)}%`;
  return `picture ${picture.dotsAcross} dots across: ${share(picture.holdsACaster)} of it holds a caster (nearest ${picture.nearest.toFixed(3)}), ${share(picture.blank)} is blank`;
}

/** What the graphics card allows a shader, which differs from one device to the next. */
export function describeLimits(renderer: WebGLRenderer): string {
  const gl = renderer.getContext();
  const limit = (name: number) => String(gl.getParameter(name));
  return `a shader may read ${limit(gl.MAX_TEXTURE_IMAGE_UNITS)} pictures (${limit(gl.MAX_COMBINED_TEXTURE_IMAGE_UNITS)} with its vertex shader's) · pictures up to ${limit(gl.MAX_TEXTURE_SIZE)} dots across`;
}

/** three.js's name for each shader the graphics card would not take; it draws nothing with those. */
export function shadersNotTaken(renderer: WebGLRenderer): string[] {
  const gl = renderer.getContext();
  return (renderer.info.programs ?? [])
    .filter(
      ({ program }) => gl.getProgramParameter(program as WebGLProgram, gl.LINK_STATUS) !== true,
    )
    .map(({ name }) => name);
}

/** How many pictures the shader that reads the shadows' picture reads, and the unit the shadows' are on. */
function describeGroundsReading(renderer: WebGLRenderer): string {
  const gl = renderer.getContext();
  const found: string[] = [];
  for (const { program } of renderer.info.programs ?? []) {
    const linked = program as WebGLProgram;
    const uniforms = gl.getProgramParameter(linked, gl.ACTIVE_UNIFORMS) as number;
    let pictures = 0;
    let readsSeaBed = false;
    let shadowsUnit: number | null = null;
    for (let i = 0; i < uniforms; i++) {
      const uniform = gl.getActiveUniform(linked, i);
      if (uniform?.type !== gl.SAMPLER_2D) continue;
      pictures += uniform.size;
      if (uniform.name === 'uSeaBed') readsSeaBed = true;
      if (uniform.name.startsWith('directionalShadowMap')) {
        const where = gl.getUniformLocation(linked, uniform.name);
        shadowsUnit = where === null ? null : (gl.getUniform(linked, where) as number);
      }
    }
    if (readsSeaBed && shadowsUnit !== null) {
      found.push(`${pictures} pictures, the shadows' on unit ${shadowsUnit}`);
    }
  }
  return found.length === 0 ? 'no shader of the ground reads shadows' : found.join(' / ');
}

/**
 * One line on the scene's shadows: whether the lamp casts them, how often their picture has been
 * drawn, how much of it holds anything, and what the graphics card allows and would not take.
 */
export function describeShadows(
  renderer: WebGLRenderer,
  skyLamp: DirectionalLight,
  timesDrawn: number,
): string {
  const notTaken = shadersNotTaken(renderer);
  return [
    `shadows: lamp ${skyLamp.castShadow ? 'casts' : 'casts none'} at strength ${skyLamp.intensity.toFixed(2)}`,
    `drawn ${timesDrawn} times`,
    describeShadowsPicture(readShadowsPicture(renderer, skyLamp)),
    describeLimits(renderer),
    `the ground's shader reads ${describeGroundsReading(renderer)}`,
    notTaken.length === 0
      ? `all ${renderer.info.programs?.length ?? 0} shaders taken`
      : `SHADERS NOT TAKEN: ${notTaken.join(', ')}`,
    `graphics card's last error ${renderer.getContext().getError()}`,
  ].join(' · ');
}
