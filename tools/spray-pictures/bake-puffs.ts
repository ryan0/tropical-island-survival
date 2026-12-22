import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

// Makes src/sea/pictures/surf-puffs.webp: the puffs of spray that a breaking wave throws up
// (src/sea/surf-cloud.vert.glsl).
//
//   node tools/spray-pictures/bake-puffs.ts [where else to write it]
//
// Each puff is worked out as a thing with depth: a ball of spray, torn by noise, that a line of sight is followed
// through; and from every step on it light is followed out again, to see how much gets there. So a puff has soft
// edges where it is thin and shades itself where it is thick, which no pattern laid on a flat disc gives. It takes
// some hundred thousand steps for a dot: too much for a page's start, so it is done here, once.
//
// The picture is grey, for a file keeps a grey picture best: a row for each thing known of the puffs (PUFF_ROWS in
// src/sea/surf-puffs.ts, which reads it), and in each row the puffs side by side.
const PUFFS = 8;
const DOTS = 192;
const ROWS = 4;
const QUALITY = 0.86;

const vertexShader = `#version 300 es
in vec2 corner; out vec2 place;
void main() { place = corner; gl_Position = vec4(corner, 0.0, 1.0); }`;

const fragmentShader = `#version 300 es
precision highp float;
in vec2 place;
out vec4 colour;
uniform float uPuff;
uniform int uRow;    // 0 how thick, 1 lit from above, 2 lit from the right, 3 lit from the left

float hash(vec3 p) {
  p = fract(p * vec3(0.1031, 0.1030, 0.0973));
  p += dot(p, p.yxz + 33.33);
  return fract((p.x + p.y) * p.z);
}
float noise(vec3 p) {
  vec3 cell = floor(p); vec3 f = fract(p); f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  return mix(mix(mix(hash(cell), hash(cell + vec3(1, 0, 0)), f.x), mix(hash(cell + vec3(0, 1, 0)), hash(cell + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(hash(cell + vec3(0, 0, 1)), hash(cell + vec3(1, 0, 1)), f.x), mix(hash(cell + vec3(0, 1, 1)), hash(cell + vec3(1, 1, 1)), f.x), f.y), f.z);
}
// (each octave turned from the last, or the squares of their grids show)
const mat3 TURNED = mat3(0.00, 0.80, 0.60, -0.80, 0.36, -0.48, -0.60, -0.48, 0.64);
float fbm(vec3 p) {
  float sum = 0.0, share = 0.5;
  for (int i = 0; i < 5; i++) { sum += share * noise(p); p = TURNED * p * 2.07 + vec3(3.1, 1.7, 5.3); share *= 0.5; }
  return sum / 0.97;
}
// Round lumps with creases between, as a cloud's edge has.
float lumps(vec3 p) {
  float sum = 0.0, share = 0.5;
  for (int i = 0; i < 5; i++) { sum += share * (1.0 - abs(2.0 * noise(p) - 1.0)); p = TURNED * p * 2.03 + vec3(1.7, 9.2, 3.3); share *= 0.52; }
  return sum / 0.99;
}

// How much spray there is at a point: the first five puffs are billows, the last three are thrown upwards, in
// streaks that spread from under them, and break into drops at the top.
float spray(vec3 p) {
  vec3 own = vec3(uPuff * 17.3, uPuff * 5.1, uPuff * 9.7) + 40.0;
  float isThrown = step(4.5, uPuff);
  vec3 warped = p + 0.22 * (vec3(fbm(p * 2.2 + own), fbm(p * 2.2 + own + 7.0), fbm(p * 2.2 + own + 13.0)) - 0.5);
  float billow = 1.0 - length(warped * vec3(1.0, 1.08, 1.0)) / 0.80 + 1.05 * (lumps(TURNED * warped * 2.3 + own) - 0.62)
    + 0.45 * (fbm(p * 9.0 + own) - 0.5);
  vec3 from = p - vec3(0.0, -1.0, 0.0);
  float out_ = length(from);
  vec3 way = from / max(out_, 1e-3);
  float streaks = fbm(vec3(way.x * 5.5, out_ * 0.8, way.z * 5.5) + own);
  float reach = 1.55 * (0.55 + 0.8 * streaks);
  float wide = 1.0 - length(way.xz) / 0.72;
  float thrown = min(1.0 - out_ / reach, wide) * 1.5 + 0.9 * (fbm(vec3(way.x * 11.0, out_ * 3.0, way.z * 11.0) + own) - 0.5)
    + 0.5 * (fbm(p * 8.0 + own) - 0.5);
  float thick = mix(smoothstep(0.0, 0.55, billow), smoothstep(0.0, 0.5, thrown), isThrown);
  // (nothing reaches the picture's edge)
  return thick * (1.0 - smoothstep(0.80, 0.97, max(abs(p.x), abs(p.y))));
}

const float DENSITY = 5.2;
// The picture keeps how deep the spray is as what it would cover at this density: surf-cloud.frag.glsl makes it denser
// or thinner.
const float DEPTH_KEPT = 2.0;
float lightFrom(vec3 p, vec3 way) {
  float through = 0.0;
  for (int i = 0; i < 12; i++) through += spray(p + way * (float(i) + 0.5) * 0.085) * 0.085;
  // (light scattered on and on gets much further than light that is stopped at the first drop)
  return 0.35 * exp(-DENSITY * through) + 0.65 * exp(-0.30 * DENSITY * through);
}

void main() {
  vec3 way = uRow == 1 ? vec3(0, 1, 0) : uRow == 2 ? vec3(1, 0, 0) : vec3(-1, 0, 0);
  float seenThrough = 1.0, light = 0.0, depth = 0.0;
  const int STEPS = 72;
  for (int i = 0; i < STEPS; i++) {
    vec3 p = vec3(place, 1.0 - 2.0 * (float(i) + 0.5) / float(STEPS));
    float here = spray(p);
    if (here > 0.001) {
      depth += here * 2.0 / float(STEPS);
      float stops = 1.0 - exp(-DENSITY * here * 2.0 / float(STEPS));
      if (uRow > 0) light += seenThrough * stops * lightFrom(p, way);
      seenThrough *= 1.0 - stops;
    }
    if (uRow > 0 && seenThrough < 0.004) break;
  }
  float covers = 1.0 - seenThrough;
  // (the thinnest spray is lit from every side; and where there is none the picture says so too, or its smaller copies
  // would draw a dark line round each puff)
  float value = uRow == 0 ? 1.0 - exp(-DEPTH_KEPT * depth) : mix(1.0, light / max(covers, 0.001), smoothstep(0.0, 0.06, covers));
  colour = vec4(vec3(value), 1.0);
}`;

const browser = await chromium.launch({
  args: ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu'],
});
const page = await browser.newPage();
const picture = await page.evaluate(
  ({ vertexShader, fragmentShader, PUFFS, DOTS, ROWS, QUALITY }) => {
    const drawn = Object.assign(document.createElement('canvas'), { width: DOTS, height: DOTS });
    const gl = drawn.getContext('webgl2', { preserveDrawingBuffer: true });
    if (!gl) throw new Error('This needs WebGL 2.');
    const program = gl.createProgram();
    for (const [kind, source] of [
      [gl.VERTEX_SHADER, vertexShader],
      [gl.FRAGMENT_SHADER, fragmentShader],
    ] as const) {
      const shader = gl.createShader(kind);
      if (!shader) throw new Error('No shader could be made.');
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      const problem = gl.getShaderInfoLog(shader);
      if (problem) throw new Error(problem);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const corner = gl.getAttribLocation(program, 'corner');
    gl.enableVertexAttribArray(corner);
    gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
    const sheet = Object.assign(document.createElement('canvas'), {
      width: DOTS * PUFFS,
      height: DOTS * ROWS,
    });
    const onSheet = sheet.getContext('2d');
    if (!onSheet) throw new Error('No canvas to draw on.');
    for (let row = 0; row < ROWS; row++) {
      for (let puff = 0; puff < PUFFS; puff++) {
        gl.uniform1f(gl.getUniformLocation(program, 'uPuff'), puff);
        gl.uniform1i(gl.getUniformLocation(program, 'uRow'), row);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.finish();
        onSheet.drawImage(drawn, puff * DOTS, row * DOTS);
      }
    }
    return sheet.toDataURL('image/webp', QUALITY).split(',')[1];
  },
  { vertexShader, fragmentShader, PUFFS, DOTS, ROWS, QUALITY },
);
await browser.close();
const file = Buffer.from(picture, 'base64');
const shipped = fileURLToPath(new URL('../../src/sea/pictures/surf-puffs.webp', import.meta.url));
const where = process.argv[2] ?? shipped;
writeFileSync(where, file);
console.log(`${where}: ${Math.round(file.length / 1024)} KB`);
