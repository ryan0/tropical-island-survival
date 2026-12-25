import { expect, test } from '@playwright/test';
import { builtPage } from './pages';
import { openScenePage, type ScenePage } from './scene-page';

// three.js compiles a material when it first draws it, so a broken shader on something out of
// sight goes unnoticed. This compiles every material in the scene, seen or not, by day and by
// night: with the sun down the lit materials are built again for one light fewer.
//
// The tests share one page, and come in this order: the last leaves a shader in it broken.
test.describe.configure({ mode: 'default' });

let scene: ScenePage;
test.beforeAll(async ({ browser }) => {
  scene = await openScenePage(await browser.newContext(), builtPage);
  await scene.page.evaluate(() => {
    const hooks = window.__scene;
    for (const dayPhase of [0.5, 0]) {
      hooks.stopClockAt(20);
      hooks.jumpToTimeOfDay(dayPhase);
      window.__runFrames(1, 50);
      hooks.renderer.compile(hooks.scene, hooks.camera);
    }
  });
});
test.afterAll(() => scene.page.context().close());

// Chrome allows the graphics driver of Ryan's phone 13 pictures to a shader's fragment part, and
// from its version 159 builds no shader that reads more: the thing would not be drawn at all
// there, and nothing on a desktop would say so (docs/DEVICE_NOTES.md, "The plan for the ground's
// pictures"). The ground's shader read 16 until 30 November 2026.
const MOST_PICTURES_A_SHADER_MAY_READ = 13;

/** Runs in the page. For every shader it has built, how many pictures its fragment part reads. */
function countPicturesRead(): number[] {
  const hooks = window.__scene;
  const gl = hooks.renderer.getContext() as WebGL2RenderingContext;
  const pictureKinds = new Set<number>([
    gl.SAMPLER_2D,
    gl.SAMPLER_CUBE,
    gl.SAMPLER_3D,
    gl.SAMPLER_2D_ARRAY,
    gl.SAMPLER_2D_SHADOW,
  ]);
  return (hooks.renderer.info.programs ?? []).map((built) => {
    const { program } = built;
    const fragmentPart = (gl.getAttachedShaders(program) ?? []).find(
      (shader) => gl.getShaderParameter(shader, gl.SHADER_TYPE) === gl.FRAGMENT_SHADER,
    );
    if (fragmentPart === undefined) return 0;
    // A picture counts for the fragment part if the shader as built reads it at all and that
    // part's text names it. (One named there and read only by the vertex part would be counted
    // too: the count can err on the high side, never the low.)
    const text = gl.getShaderSource(fragmentPart) ?? '';
    let read = 0;
    const uniforms = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS) as number;
    for (let index = 0; index < uniforms; index++) {
      const uniform = gl.getActiveUniform(program, index);
      if (uniform === null || !pictureKinds.has(uniform.type)) continue;
      const name = uniform.name.replace(/\[0\]$/, '');
      if (new RegExp(`\\b${name}\\b`).test(text)) read += uniform.size;
    }
    return read;
  });
}

test(
  `no shader reads more than ${MOST_PICTURES_A_SHADER_MAY_READ} pictures`,
  { tag: '@quick' },
  async () => {
    const read = await scene.page.evaluate(countPicturesRead);

    expect(read.length).toBeGreaterThan(0);
    // (the ground's reads the most: were none counted, the counting itself would be at fault)
    expect(Math.max(...read)).toBeGreaterThan(MOST_PICTURES_A_SHADER_MAY_READ / 2);
    expect(Math.max(...read)).toBeLessThanOrEqual(MOST_PICTURES_A_SHADER_MAY_READ);
  },
);

// From its version 160 Chrome allows the same driver 60 numbers handed on from a shader's corners to
// its dots, in 15 lots of four, and links no shader that hands on more (docs/DEVICE_NOTES.md,
// "What a shader may hand from its corners to its dots").
const MOST_LOTS_HANDED_ON = 15;

/**
 * Runs in the page. Which of its shaders hand on more lots of four numbers than that. Only the driver knows how
 * it packs them, and which are never read and take no room: so each shader is linked again here beside as many lots more as
 * this machine has room for over the phone's, and one that no longer fits hands on too many.
 */
function findShadersThatHandOnTooMuch(mostLots: number): { found: string[]; looked: number } {
  const { renderer } = window.__scene;
  const gl = renderer.getContext() as WebGL2RenderingContext;
  const lotsToSpare = (gl.getParameter(gl.MAX_VARYING_VECTORS) as number) - mostLots;
  if (lotsToSpare <= 0) throw new Error('this machine has no more room than the phone');

  const START_OF_MAIN = /void\s+main\s*\(\s*(void)?\s*\)\s*\{/;
  const linkBesideOthers = (vertexText: string, fragmentText: string): WebGLProgram => {
    const beside = (text: string, way: 'in' | 'out', use: string) => {
      if (!START_OF_MAIN.test(text)) throw new Error('a shader whose main was not found');
      const others = `${way} highp vec4 others[${lotsToSpare}];`;
      return text.replace(START_OF_MAIN, (start) => `${others}\n${start} ${use}`);
    };
    const program = gl.createProgram();
    for (const [kind, text] of [
      [
        gl.VERTEX_SHADER,
        beside(
          vertexText,
          'out',
          `for (int i = 0; i < ${lotsToSpare}; i++) others[i] = vec4(1.0);`,
        ),
      ],
      [gl.FRAGMENT_SHADER, beside(fragmentText, 'in', 'if (others[0].x > 2.0) discard;')],
    ] as const) {
      const shader = gl.createShader(kind);
      if (shader === null) throw new Error('no shader could be made');
      gl.shaderSource(shader, text);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    return program;
  };

  const handingOn = (lots: number) => ({
    name: `one made to hand on ${lots}`,
    vertexText: `#version 300 es
      out vec4 handedOn[${lots}];
      void main() { for (int i = 0; i < ${lots}; i++) handedOn[i] = vec4(1.0); gl_Position = vec4(0.0); }`,
    fragmentText: `#version 300 es
      precision highp float;
      in vec4 handedOn[${lots}];
      out vec4 colour;
      void main() { colour = handedOn[0]; }`,
  });
  const built = (renderer.info.programs ?? []).map(({ name, program }) => {
    const textOf = (kind: number) => {
      const shaders = gl.getAttachedShaders(program) ?? [];
      const shader = shaders.find((each) => gl.getShaderParameter(each, gl.SHADER_TYPE) === kind);
      return shader === undefined ? '' : (gl.getShaderSource(shader) ?? '');
    };
    return {
      name,
      vertexText: textOf(gl.VERTEX_SHADER),
      fragmentText: textOf(gl.FRAGMENT_SHADER),
    };
  });
  // (All are begun before the first is waited for: the driver links several at once.)
  const linked = [handingOn(mostLots), handingOn(mostLots + 1), ...built].map(
    ({ name, vertexText, fragmentText }) => ({
      name,
      program: linkBesideOthers(vertexText, fragmentText),
    }),
  );
  const found = linked.flatMap(({ name, program }) => {
    const fits = gl.getProgramParameter(program, gl.LINK_STATUS) as boolean;
    const reason = gl.getProgramInfoLog(program)?.trim();
    gl.deleteProgram(program);
    return fits ? [] : [`${name}: ${reason}`];
  });
  return { found, looked: built.length };
}

test(
  `no shader hands on more than ${MOST_LOTS_HANDED_ON} lots of four numbers from corner to dot`,
  { tag: '@quick' },
  async () => {
    const { found, looked } = await scene.page.evaluate(
      findShadersThatHandOnTooMuch,
      MOST_LOTS_HANDED_ON,
    );

    expect(looked).toBeGreaterThan(0);
    // (of the two made for the purpose, the one that hands on a lot too many and no other: it shows where the line is)
    expect(found).toEqual([
      expect.stringContaining(`one made to hand on ${MOST_LOTS_HANDED_ON + 1}: Could not pack`),
    ]);
  },
);

/** Runs in the page. Asks every shader it has built whether it compiled: the console then has what is wrong. */
function askEveryShader(): number {
  // (A shader is asked about its errors only when its uniforms are first wanted
  // (tools/three-patches-plugin.ts), and some of the sea's wait for a high wind, or an eye under it.)
  const programs = window.__scene.renderer.info.programs ?? [];
  for (const program of programs as { getUniforms?: () => unknown }[]) program.getUniforms?.();
  return programs.length;
}

test('every shader in the scene compiles', { tag: '@quick' }, async () => {
  const programs = await scene.page.evaluate(askEveryShader);

  expect(scene.problems).toEqual([]);
  expect(programs).toBeGreaterThan(0);
});

// A check that cannot fail proves nothing: one shader is given a line that cannot compile.
test('a shader that does not compile is reported', async () => {
  await scene.page.evaluate(() => {
    const hooks = window.__scene;
    let isBroken = false;
    hooks.scene.traverse(({ material }) => {
      if (isBroken || material?.fragmentShader === undefined) return;
      material.fragmentShader += 'void brokenOnPurpose() { notDeclaredAnywhere(); }';
      isBroken = true;
    });
    hooks.renderer.compile(hooks.scene, hooks.camera);
  });
  await scene.page.evaluate(askEveryShader);

  expect(scene.problems.join('\n')).toContain('notDeclaredAnywhere');
});
