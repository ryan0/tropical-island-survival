import {
  ClampToEdgeWrapping,
  DataTexture,
  DataUtils,
  HalfFloatType,
  LinearFilter,
  RGBAFormat,
  WebGLRenderTarget,
  type PixelFormat,
  type WebGLRenderer,
  type Wrapping,
} from 'three';

// Pictures of half floats: for heights, depths and times, which a byte is too coarse for. All are
// read smoothly between their dots and have no mipmaps, so that a shader may read them inside a
// branch (docs/DEVICE_NOTES.md).

/** Whether the graphics card can draw into pictures of half floats. */
export function canDrawHalfFloats({ capabilities, extensions }: WebGLRenderer): boolean {
  return (
    capabilities.isWebGL2 &&
    (extensions.has('EXT_color_buffer_float') || extensions.has('EXT_color_buffer_half_float'))
  );
}

/** One for the graphics card to draw into. It holds its edge, or `wrapS` says how it goes on across. */
export function halfFloatTarget(
  width: number,
  height: number,
  {
    format = RGBAFormat,
    wrapS = ClampToEdgeWrapping,
  }: { format?: PixelFormat; wrapS?: Wrapping } = {},
): WebGLRenderTarget {
  return new WebGLRenderTarget(width, height, {
    format,
    type: HalfFloatType,
    minFilter: LinearFilter,
    magFilter: LinearFilter,
    wrapS,
    wrapT: ClampToEdgeWrapping,
    depthBuffer: false,
  });
}

/** One made by the program, of four numbers to a dot, row by row. */
export function halfFloatPicture(
  values: ArrayLike<number>,
  width: number,
  height: number,
  wrapS: Wrapping = ClampToEdgeWrapping,
): DataTexture {
  const halves = new Uint16Array(values.length);
  for (let i = 0; i < values.length; i++) halves[i] = DataUtils.toHalfFloat(values[i]);
  const picture = new DataTexture(halves, width, height, RGBAFormat, HalfFloatType);
  picture.wrapS = wrapS;
  picture.wrapT = ClampToEdgeWrapping;
  picture.minFilter = LinearFilter;
  picture.magFilter = LinearFilter;
  picture.needsUpdate = true;
  return picture;
}

/** Rounds numbers, in place, to what a picture of them holds: for a program that is to read the same as the shaders. */
export function roundToHalfFloats(values: Float32Array): void {
  for (let i = 0; i < values.length; i++) {
    values[i] = fromHalfFloat(DataUtils.toHalfFloat(values[i]));
  }
}

/** A half float as a number: sign, five bits of exponent, ten of fraction. */
function fromHalfFloat(half: number): number {
  const sign = half & 0x8000 ? -1 : 1;
  const exponent = (half >> 10) & 0x1f;
  const fraction = half & 0x3ff;
  if (exponent === 0) return sign * 2 ** -14 * (fraction / 1024);
  return sign * 2 ** (exponent - 15) * (1 + fraction / 1024);
}
