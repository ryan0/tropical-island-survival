// Counts the dots each shader colours in a frame. A graphics card will say only whether anything
// of a draw showed, and not how much; so every fragment shader is given a second ending, by which it
// adds one to a dot in place of its colour, and the frame is drawn again for every three shaders and
// added up. A dot that a shader works out and then leaves out (`discard`) is counted: it was paid for.
//
// Everything here runs in the page, the first function before any script of its own: none may use what
// is outside it.

/** Three shaders whose dots go into the picture's red, green and blue. */
type Counted = readonly WebGLProgram[];

export interface DotCounter {
  /** A program's corner part or fragment part as the browser hands it on, which leaves out what is never used. */
  translation(program: WebGLProgram, kind: 'corners' | 'dots'): string;
  /** How many sums and readings that has. */
  lengthOf(program: WebGLProgram, kind: 'corners' | 'dots'): number;
  /** The programs that have drawn to the screen since it was last asked. */
  programsUsed(): WebGLProgram[];
  /** The dots each of these programs colours on the screen in the frame that `drawFrame` draws. */
  count(programs: Counted, drawFrame: () => void): number[];
}

export function installDotCounter(): void {
  const card = WebGL2RenderingContext.prototype;
  let gl: WebGL2RenderingContext | null = null;
  let counted: Counted | null = null;
  const used = new Set<WebGLProgram>();

  /* eslint-disable @typescript-eslint/unbound-method -- (each is called with its own card below) */
  const { shaderSource, clear } = card;
  /* eslint-enable @typescript-eslint/unbound-method */
  card.shaderSource = function (shader, source) {
    // eslint-disable-next-line @typescript-eslint/no-this-alias -- (the page has one card)
    gl = this;
    const isFragment = this.getShaderParameter(shader, this.SHADER_TYPE) === this.FRAGMENT_SHADER;
    const out = /\bout\s+(?:highp\s+|mediump\s+)?vec4\s+(\w+)\s*;/.exec(source)?.[1];
    if (!isFragment || out === undefined) {
      shaderSource.call(this, shader, source);
      return;
    }
    const withEnding = source
      .replace(/^\s*precision\s+\w+\s+float\s*;/m, '$&\nuniform highp vec4 uCountAs;')
      .replace(/\bdiscard\s*;/g, '{ if ( uCountAs.a < 0.5 ) discard; }')
      .replace(/\bvoid\s+main\s*\(\s*(?:void)?\s*\)/, 'void mainAsWritten_()');
    const ending = `\nvoid main() { mainAsWritten_(); if ( uCountAs.a > 0.5 ) ${out} = uCountAs; }\n`;
    shaderSource.call(this, shader, withEnding + ending);
  };
  // (a shader three.js has let go of can no longer be asked for its translation)
  card.deleteShader = () => undefined;

  const isOnScreen = (of: WebGL2RenderingContext) =>
    of.getParameter(of.FRAMEBUFFER_BINDING) === null;
  card.clear = function (what) {
    if (counted === null || !isOnScreen(this)) {
      clear.call(this, what);
      return;
    }
    const colour = this.getParameter(this.COLOR_CLEAR_VALUE) as Float32Array;
    this.clearColor(0, 0, 0, 0);
    clear.call(this, what);
    this.clearColor(colour[0], colour[1], colour[2], colour[3]);
  };

  type Draw = (this: WebGL2RenderingContext, ...given: unknown[]) => void;
  const draws = card as unknown as Record<string, Draw>;
  for (const name of [
    'drawElements',
    'drawElementsInstanced',
    'drawArrays',
    'drawArraysInstanced',
  ]) {
    const draw = draws[name];
    draws[name] = function (...given) {
      if (!isOnScreen(this)) {
        draw.apply(this, given);
        return;
      }
      const program = this.getParameter(this.CURRENT_PROGRAM) as WebGLProgram;
      used.add(program);
      if (counted === null) {
        draw.apply(this, given);
        return;
      }
      const mask = this.getParameter(this.COLOR_WRITEMASK) as boolean[];
      const which = counted.indexOf(program);
      if (which >= 0) {
        const place = this.getUniformLocation(program, 'uCountAs');
        const writesDepth = this.getParameter(this.DEPTH_WRITEMASK) as boolean;
        const isBlended = this.isEnabled(this.BLEND);
        const blends = [
          this.BLEND_SRC_RGB,
          this.BLEND_DST_RGB,
          this.BLEND_SRC_ALPHA,
          this.BLEND_DST_ALPHA,
        ].map((each) => this.getParameter(each) as number);
        this.enable(this.BLEND);
        this.blendFunc(this.ONE, this.ONE);
        this.depthMask(false);
        this.colorMask(true, true, true, true);
        const one = (channel: number) => (which === channel ? 1 / 255 : 0);
        this.uniform4f(place, one(0), one(1), one(2), 1);
        draw.apply(this, given);
        this.uniform4f(place, 0, 0, 0, 0);
        if (!isBlended) this.disable(this.BLEND);
        this.blendFuncSeparate(blends[0], blends[1], blends[2], blends[3]);
        this.depthMask(writesDepth);
      }
      this.colorMask(false, false, false, false);
      draw.apply(this, given);
      this.colorMask(mask[0], mask[1], mask[2], mask[3]);
    };
  }

  const texts = new Map<WebGLShader, string>();
  const counter: DotCounter = {
    translation(program, kind) {
      if (gl === null) throw new Error('the page has made no shader yet');
      const type = kind === 'corners' ? gl.VERTEX_SHADER : gl.FRAGMENT_SHADER;
      for (const part of gl.getAttachedShaders(program) ?? []) {
        if (gl.getShaderParameter(part, gl.SHADER_TYPE) !== type) continue;
        const known = texts.get(part);
        if (known !== undefined) return known;
        const debug = gl.getExtension('WEBGL_debug_shaders');
        const text = debug?.getTranslatedShaderSource(part) ?? '';
        texts.set(part, text);
        return text;
      }
      return '';
    },
    lengthOf: (program, kind) =>
      [...counter.translation(program, kind).matchAll(/ [-+*/] |\w+\(/g)].length,
    programsUsed() {
      const list = [...used];
      used.clear();
      return list;
    },
    count(programs, drawFrame) {
      if (gl === null) throw new Error('the page has made no shader yet');
      counted = programs;
      drawFrame();
      counted = null;
      const { drawingBufferWidth: width, drawingBufferHeight: height } = gl;
      const dots = new Uint8Array(width * height * 4);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, dots);
      const sums = programs.map(() => 0);
      for (let i = 0; i < dots.length; i += 4) {
        for (let channel = 0; channel < sums.length; channel++) sums[channel] += dots[i + channel];
      }
      return sums;
    },
  };
  (window as unknown as { __dotCounter: DotCounter }).__dotCounter = counter;
}
