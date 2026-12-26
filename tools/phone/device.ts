import { canvasLosesSamples } from '../../src/core/lost-samples.ts';

// What the phone is, as far as its browser says.

export interface Device {
  browser: string;
  screen: string;
  /** What the browser says of the processor: how many it has, and how much memory (GB, never above 8). */
  processors: number;
  memory: number | null;
  /** Milliseconds for a fixed piece of arithmetic: how fast one processor of it is, beside another device's. */
  processorsPace: number;
  card: string;
  webgl: string;
  /** Whether a canvas's smooth edges are spoiled when the card is handed to another in the middle of a frame. */
  losesSamples: boolean;
  limits: Record<string, number>;
  /** The bits of a number's fraction, vertex and fragment: 23 is full precision, 10 half. */
  precision: Record<string, number>;
  extensions: string[];
}

const LIMITS = [
  'MAX_TEXTURE_IMAGE_UNITS',
  'MAX_VERTEX_TEXTURE_IMAGE_UNITS',
  'MAX_COMBINED_TEXTURE_IMAGE_UNITS',
  'MAX_VERTEX_UNIFORM_VECTORS',
  'MAX_FRAGMENT_UNIFORM_VECTORS',
  'MAX_VERTEX_UNIFORM_BLOCKS',
  'MAX_VARYING_VECTORS',
  'MAX_VERTEX_ATTRIBS',
  'MAX_TEXTURE_SIZE',
  'MAX_RENDERBUFFER_SIZE',
  'MAX_ARRAY_TEXTURE_LAYERS',
  'MAX_SAMPLES',
  'MAX_DRAW_BUFFERS',
] as const;

/** The pace of the processor: the best of a few goes at one sum, in milliseconds. */
function processorsPace(): number {
  let best = Infinity;
  for (let go = 0; go < 5; go++) {
    const begunAt = performance.now();
    let sum = 0;
    for (let i = 1; i <= 1_500_000; i++) sum += Math.sqrt(i) * Math.sin(sum);
    // (a sum nobody asked for might not be worked out)
    if (!Number.isNaN(sum)) best = Math.min(best, performance.now() - begunAt);
  }
  return best;
}

export function describeDevice(gl: WebGL2RenderingContext): Device {
  const names = gl.getExtension('WEBGL_debug_renderer_info');
  const named = (name: number) => String(gl.getParameter(name));
  const precision: Record<string, number> = {};
  for (const [stage, shader] of [
    ['vertex', gl.VERTEX_SHADER],
    ['fragment', gl.FRAGMENT_SHADER],
  ] as const) {
    for (const [name, kind] of [
      ['highp', gl.HIGH_FLOAT],
      ['mediump', gl.MEDIUM_FLOAT],
      ['lowp', gl.LOW_FLOAT],
    ] as const) {
      precision[`${stage} ${name}`] = gl.getShaderPrecisionFormat(shader, kind)?.precision ?? 0;
    }
  }
  const { deviceMemory = null } = navigator as { deviceMemory?: number };
  return {
    browser: navigator.userAgent,
    screen: `${window.innerWidth} x ${window.innerHeight} at ${window.devicePixelRatio} (the whole screen ${screen.width} x ${screen.height})`,
    processors: navigator.hardwareConcurrency,
    memory: deviceMemory,
    processorsPace: processorsPace(),
    card:
      names === null
        ? named(gl.RENDERER)
        : `${named(names.UNMASKED_VENDOR_WEBGL)} · ${named(names.UNMASKED_RENDERER_WEBGL)}`,
    webgl: named(gl.VERSION),
    losesSamples: canvasLosesSamples(),
    limits: Object.fromEntries(LIMITS.map((name) => [name, gl.getParameter(gl[name]) as number])),
    precision,
    extensions: gl.getSupportedExtensions() ?? [],
  };
}
