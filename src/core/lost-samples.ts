// An edge is smooth because each dot of the screen has four samples: some the leaf's, say, and some the ground's behind it.
//
// Where the graphics driver offers it (EXT_multisampled_render_to_texture), Chrome leaves a canvas's samples in the
// driver's keeping, which may then make one of a dot's four whenever the card is handed to another. And Chrome takes the
// card to put its page together, now and then in the middle of our frame. An edge's dot is then wholly the leaf's: the
// ground, drawn after, is refused there, and for that frame a thread of the colour the screen is cleared to stands round
// every leaf (docs/DECISIONS.md). Linux and Android have Chrome so today, and Windows and Macs do not; but which do is
// Chrome's to change, so the card is asked.

const DOTS = 8;

// The whole canvas, or, drawn at half the size, one half of it: its edge goes through the dots from corner to corner.
const CORNERS = `#version 300 es
uniform float size;
uniform float depth;
void main() {
  vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1);
  gl_Position = vec4(corner * 4.0 * size - 1.0, depth, 1.0);
}`;
const RED = `#version 300 es
precision mediump float;
out vec4 colour;
void main() { colour = vec4(1.0, 0.0, 0.0, 1.0); }`;

function smallCanvas(antialias: boolean): WebGL2RenderingContext | null {
  const canvas = document.createElement('canvas');
  canvas.width = DOTS;
  canvas.height = DOTS;
  return canvas.getContext('webgl2', { antialias });
}

function useRed(gl: WebGL2RenderingContext): WebGLProgram {
  const program = gl.createProgram();
  for (const [kind, source] of [
    [gl.VERTEX_SHADER, CORNERS],
    [gl.FRAGMENT_SHADER, RED],
  ] as const) {
    const shader = gl.createShader(kind);
    if (shader === null) continue;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  gl.useProgram(program);
  return program;
}

/**
 * Whether a canvas that is asked for smooth edges loses its samples when the card is handed to another in the middle of
 * a frame. It is tried: on blue, half a small canvas is drawn near in red, another canvas is drawn, and then all of the first
 * is drawn, further off, in red. Any blue that is left is of samples that were lost.
 */
export function canvasLosesSamples(): boolean {
  const gl = smallCanvas(true);
  const other = smallCanvas(false);
  if (gl === null || other === null) return false;

  const program = useRed(gl);
  const draw = (size: number, depth: number) => {
    gl.uniform1f(gl.getUniformLocation(program, 'size'), size);
    gl.uniform1f(gl.getUniformLocation(program, 'depth'), depth);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  gl.enable(gl.DEPTH_TEST);
  gl.clearColor(0, 0, 1, 1);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  draw(0.5, -0.5);
  gl.finish();
  other.clear(other.COLOR_BUFFER_BIT);
  other.finish();
  draw(1, 0.5);

  const dots = new Uint8Array(DOTS * DOTS * 4);
  gl.readPixels(0, 0, DOTS, DOTS, gl.RGBA, gl.UNSIGNED_BYTE, dots);
  for (const each of [gl, other]) each.getExtension('WEBGL_lose_context')?.loseContext();
  const BLUE = 2;
  return dots.some((value, at) => at % 4 === BLUE && value > 0);
}
