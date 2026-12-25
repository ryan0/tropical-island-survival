import { createCardBench } from './card-bench.ts';

// What a device's graphics card charges for each kind of work, by itself: so much for a dot
// coloured with so many sums, for a picture read, for a corner with so much told to its dots, for
// a draw, a cut-out card, a change of picture drawn into. The island's frames say what a phone
// makes of the whole; these say why, and are the figures `tools/look/phone-estimate.ts` reckons a
// frame from (docs/research/testing-for-phones.md). A few seconds in all.
//
// Each is the difference between the same drawing with more of a thing and with less, both waited
// for by reading a dot back, so that what the waiting and the clearing cost falls out.

export interface Prices {
  /** Nanoseconds a dot, for each sixteen multiply-and-adds; for one sine; one root; one picture read. */
  sums: number;
  sine: number;
  root: number;
  read: number;
  /** The same of a picture of half floats, and of one read where its place comes out of a sum. */
  halfFloatRead: number;
  /** Nanoseconds a corner that tells its dots nothing, and for each four numbers it tells them. */
  corner: number;
  told: number;
  /** Microseconds a draw of one triangle, a number of its own set for each. */
  draw: number;
  /** Nanoseconds a dot for each card laid over it: cut out by its picture, and whole. */
  cardCutOut: number;
  cardWhole: number;
  /** Microseconds for each change of the picture drawn into, 512 dots square, cleared first. */
  pass: number;
}

/** The names the prices go by where they are told, with their units. */
export const PRICES_IN_WORDS: Record<keyof Prices, string> = {
  sums: 'ns a dot, 16 multiply-adds',
  sine: 'ns a dot, one sine',
  root: 'ns a dot, one inverse root',
  read: 'ns a dot, one picture read',
  halfFloatRead: 'ns a dot, one half-float picture read',
  corner: 'ns a corner',
  told: 'ns a corner, for 4 numbers told',
  draw: 'us a draw',
  cardCutOut: 'ns a dot, a card cut out',
  cardWhole: 'ns a dot, a card whole',
  pass: 'us a change of picture',
};

const WIDTH = 512;
const HEIGHT = 1024;
const GRID = 256;
const LAYERS = 8;

const HEAD = '#version 300 es\nprecision highp float;\nprecision highp sampler2D;\n';
const WHOLE_VIEW = `${HEAD}
uniform float uDepth;
out vec2 vPlace;
void main() {
  vPlace = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0;
  gl_Position = vec4(vPlace * 2.0 - 1.0, uDepth, 1.0);
}`;
/** A fragment shader that does a thing so many times over, each time to what came of the last. */
const doing = (what: string, times: number) => `${HEAD}
in vec2 vPlace;
uniform sampler2D uPicture;
out vec4 colour;
void main() {
  vec4 x = vec4(vPlace, vPlace.yx * 0.5 + 0.1);
  ${Array.from({ length: times }, () => what).join('\n  ')}
  colour = x;
}`;
const card = (isCutOut: boolean) => `${HEAD}
in vec2 vPlace;
uniform sampler2D uPicture;
out vec4 colour;
void main() {
  vec4 read = texture(uPicture, vPlace * 3.0);
  ${isCutOut ? 'if (read.a < 0.5) discard;' : ''}
  colour = vec4(read.rgb, 1.0);
}`;
/** A grid of small triangles over the whole view, each corner telling its dots so many times four numbers. */
const grid = (told: number) => `${HEAD}
${Array.from({ length: told }, (_, each) => `out vec4 vTold${each};`).join('\n')}
void main() {
  int cell = gl_VertexID / 6;
  int corner = gl_VertexID % 6;
  ivec2 at = ivec2(cell % ${GRID}, cell / ${GRID})
    + ivec2(corner == 1 || corner == 2 || corner == 4, corner == 2 || corner == 4 || corner == 5);
  vec2 place = vec2(at) / ${GRID}.0;
  ${Array.from({ length: told }, (_, each) => `vTold${each} = place.xyxy * ${each + 1}.0;`).join('\n  ')}
  gl_Position = vec4(place * 2.0 - 1.0, 0.0, 1.0);
}`;
const toldTo = (told: number) => `${HEAD}
${Array.from({ length: told }, (_, each) => `in vec4 vTold${each};`).join('\n')}
out vec4 colour;
void main() {
  colour = vec4(0.1)${Array.from({ length: told }, (_, each) => ` + vTold${each}`).join('')};
}`;

export function measurePrices(): Prices {
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl2', { antialias: false });
  if (gl === null) throw new Error('the browser gives no WebGL 2');
  const prices = pricesOf(gl);
  // (the drawing buffer at least is given back: a phone has little to spare)
  canvas.width = 1;
  canvas.height = 1;
  return prices;
}

function pricesOf(gl: WebGL2RenderingContext): Prices {
  const { build, pictureOfSpots, createTargets, time } = createCardBench(gl);
  const view = createTargets(WIDTH, HEIGHT);
  const small = createTargets(512, 512);
  const spots = pictureOfSpots(false);
  const halfFloats = pictureOfSpots(true);
  gl.bindVertexArray(gl.createVertexArray());
  gl.enable(gl.DEPTH_TEST);
  gl.depthFunc(gl.LEQUAL);

  function drawView(program: WebGLProgram, layers = 1): void {
    view.begin();
    gl.useProgram(program);
    const depth = gl.getUniformLocation(program, 'uDepth');
    for (let layer = 0; layer < layers; layer++) {
      // (each nearer than the last, the worst a card can meet)
      gl.uniform1f(depth, 0.9 - 0.1 * layer);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
  }
  const DOTS = WIDTH * HEIGHT;
  /** Nanoseconds a dot for one of a thing, from the thing done few times and many. */
  function forEachDot(what: string, few: number, many: number, picture = spots): number {
    gl.bindTexture(gl.TEXTURE_2D, picture);
    const [less, more] = [few, many].map((times) => {
      const program = build(WHOLE_VIEW, doing(what, times));
      return time(() => {
        drawView(program);
      });
    });
    return ((more - less) * 1e6) / DOTS / (many - few);
  }
  const CORNERS = GRID * GRID * 6;
  function forGrid(told: number): number {
    const program = build(grid(told), toldTo(told));
    return time(() => {
      view.begin();
      gl.useProgram(program);
      gl.drawArrays(gl.TRIANGLES, 0, CORNERS);
    });
  }
  function forCards(isCutOut: boolean): number {
    gl.bindTexture(gl.TEXTURE_2D, spots);
    const program = build(WHOLE_VIEW, card(isCutOut));
    const [one, many] = [1, LAYERS].map((layers) =>
      time(() => {
        drawView(program, layers);
      }),
    );
    return ((many - one) * 1e6) / DOTS / (LAYERS - 1);
  }
  const plain = build(WHOLE_VIEW, doing('', 0));
  function forDraws(): number {
    const depth = gl.getUniformLocation(plain, 'uDepth');
    const [few, many] = [50, 550].map((draws) =>
      time(() => {
        // (into a corner of the picture, so that the dots cost nothing)
        view.begin(4, 4);
        gl.useProgram(plain);
        for (let nth = 0; nth < draws; nth++) {
          gl.uniform1f(depth, 0.9 - nth / 1000);
          gl.drawArrays(gl.TRIANGLES, 0, 3);
        }
      }),
    );
    return ((many - few) * 1e3) / 500;
  }
  function forPasses(): number {
    const [few, many] = [2, 22].map((passes) =>
      time(() => {
        gl.useProgram(plain);
        for (let nth = 0; nth < passes; nth++) {
          small.begin();
          gl.drawArrays(gl.TRIANGLES, 0, 3);
        }
      }),
    );
    return ((many - few) * 1e3) / 20;
  }

  const [untold, toldFour, toldEight] = [0, 4, 8].map(forGrid);
  const bare = time(() => {
    drawView(plain);
  });
  return {
    sums: forEachDot('x = x * x.yzwx + 0.31;'.repeat(4), 2, 18),
    sine: forEachDot('x.x = sin(x.x * 3.1 + x.y);', 2, 18),
    root: forEachDot('x.x = inversesqrt(abs(x.x) + 0.3) + x.y;', 2, 18),
    read: forEachDot('x = texture(uPicture, x.xy);', 2, 14),
    halfFloatRead: forEachDot('x = texture(uPicture, x.xy);', 2, 14, halfFloats),
    corner: ((untold - bare) * 1e6) / CORNERS,
    told: ((toldEight - toldFour) * 1e6) / CORNERS / 4,
    draw: forDraws(),
    cardCutOut: forCards(true),
    cardWhole: forCards(false),
    pass: forPasses(),
  };
}
