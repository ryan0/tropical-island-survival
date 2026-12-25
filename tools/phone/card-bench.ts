// Small drawings made by themselves on the graphics card, and how long they take: what
// `prices.ts` works out its prices with.

const MILLISECONDS_TO_TIME = 80;
// A go is as many drawings as take this long: the page's clock tells no finer than a tenth of a
// millisecond.
const SHORTEST_GO = 5;
const MOST_TO_A_GO = 64;

/** A picture drawn into, which each drawing begins by clearing. */
export interface Targets {
  begin(viewWidth?: number, viewHeight?: number): void;
}

export function createCardBench(gl: WebGL2RenderingContext) {
  const dot = new Uint8Array(4);

  function build(vertex: string, fragment: string): WebGLProgram {
    const program = gl.createProgram();
    for (const [kind, source] of [
      [gl.VERTEX_SHADER, vertex],
      [gl.FRAGMENT_SHADER, fragment],
    ] as const) {
      const shader = gl.createShader(kind);
      if (shader === null) throw new Error('no shader can be made');
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (gl.getProgramParameter(program, gl.LINK_STATUS) !== true)
      throw new Error(gl.getProgramInfoLog(program) ?? 'a shader was not taken');
    return program;
  }

  /** A picture of spots, half of its dots clear, 256 dots square. */
  function pictureOfSpots(isHalfFloat: boolean): WebGLTexture {
    const picture = gl.createTexture();
    const size = 256;
    const dots = new Uint8Array(size * size * 4);
    for (let dot = 0; dot < size * size; dot++) {
      const isClear = ((dot >> 3) + (dot >> 11)) % 2 === 0;
      dots.set([dot & 255, (dot >> 8) & 255, 128, isClear ? 0 : 255], dot * 4);
    }
    gl.bindTexture(gl.TEXTURE_2D, picture);
    if (isHalfFloat) {
      const halves = new Uint16Array(dots.length).map((_, at) => 0x3800 + dots[at]);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, size, size, 0, gl.RGBA, gl.HALF_FLOAT, halves);
    } else {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, size, size, 0, gl.RGBA, gl.UNSIGNED_BYTE, dots);
    }
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    return picture;
  }

  function pictureToDrawInto(width: number, height: number): WebGLFramebuffer {
    const colour = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, colour);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, width, height);
    const depth = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, depth);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, width, height);
    const target = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, target);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, colour, 0);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
    return target;
  }

  // (Two, drawn into by turns. A picture cleared and drawn afresh before anybody has looked at it
  // may never have been drawn: a phone's card sees that, and what was to be timed is not done.)
  const createTargets = (width: number, height: number): Targets => {
    const pair = [pictureToDrawInto(width, height), pictureToDrawInto(width, height)];
    let turn = 0;
    return {
      begin(viewWidth = width, viewHeight = height) {
        turn = 1 - turn;
        gl.bindFramebuffer(gl.FRAMEBUFFER, pair[turn]);
        gl.viewport(0, 0, viewWidth, viewHeight);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      },
    };
  };

  /** Milliseconds for so many drawings, waited for. */
  function drawnTimes(draw: () => void, times: number): number {
    const begunAt = performance.now();
    for (let nth = 0; nth < times; nth++) draw();
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, dot);
    return performance.now() - begunAt;
  }

  /** Milliseconds for a drawing: the middle of as many goes as there is time for. */
  function time(draw: () => void): number {
    // (the first builds the shader in earnest and wakes the card)
    drawnTimes(draw, 1);
    let times = 1;
    while (drawnTimes(draw, times) < SHORTEST_GO && times < MOST_TO_A_GO) times *= 2;
    const goes: number[] = [];
    const until = performance.now() + MILLISECONDS_TO_TIME;
    while (goes.length < 3 || performance.now() < until) goes.push(drawnTimes(draw, times) / times);
    goes.sort((a, b) => a - b);
    return goes[Math.floor(goes.length / 2)];
  }

  return { build, pictureOfSpots, createTargets, time };
}
