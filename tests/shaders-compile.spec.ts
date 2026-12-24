import { expect, test, type BrowserContext } from '@playwright/test';
import { builtPage } from './pages';
import { openScenePage } from './scene-page';

// three.js compiles a material when it first draws it, so a broken shader on something out of
// sight goes unnoticed. This compiles every material in the scene, seen or not, by day and by
// night: with the sun down the lit materials are built again for one light fewer.
async function compileEveryShader(context: BrowserContext, breakOneFirst = false) {
  const scene = await openScenePage(context, builtPage);
  const programs = await scene.page.evaluate((breakOne) => {
    const hooks = window.__scene;
    if (breakOne) {
      let isBroken = false;
      hooks.scene.traverse(({ material }) => {
        if (isBroken || material?.fragmentShader === undefined) return;
        material.fragmentShader += 'void brokenOnPurpose() { notDeclaredAnywhere(); }';
        isBroken = true;
      });
    }
    for (const dayPhase of [0.5, 0]) {
      hooks.stopClockAt(20);
      hooks.jumpToTimeOfDay(dayPhase);
      window.__runFrames(1, 50);
      hooks.renderer.compile(hooks.scene, hooks.camera);
    }
    // (A shader is asked about its errors only when its uniforms are first wanted
    // (tools/three-patches-plugin.ts), and some of the sea's wait for a high wind, or an eye under it.)
    const programs = hooks.renderer.info.programs ?? [];
    for (const program of programs as { getUniforms?: () => unknown }[]) program.getUniforms?.();
    return programs.length;
  }, breakOneFirst);
  return { programs, problems: scene.problems };
}

// Chrome allows the graphics driver of Ryan's phone 13 pictures to a shader's fragment part, and
// from its version 159 builds no shader that reads more: the thing would not be drawn at all
// there, and nothing on a desktop would say so (docs/DEVICE_NOTES.md, "The plan for the ground's
// pictures"). The ground's shader read 16 until 30 November 2026.
const MOST_PICTURES_A_SHADER_MAY_READ = 13;

/** For every shader the page has built, how many pictures its fragment part reads. */
async function countPicturesRead(context: BrowserContext): Promise<number[]> {
  const scene = await openScenePage(context, builtPage);
  return scene.page.evaluate(() => {
    const hooks = window.__scene;
    for (const dayPhase of [0.5, 0]) {
      hooks.stopClockAt(20);
      hooks.jumpToTimeOfDay(dayPhase);
      window.__runFrames(1, 50);
      hooks.renderer.compile(hooks.scene, hooks.camera);
    }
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
  });
}

test(
  `no shader reads more than ${MOST_PICTURES_A_SHADER_MAY_READ} pictures`,
  { tag: '@quick' },
  async ({ context }) => {
    const read = await countPicturesRead(context);

    expect(read.length).toBeGreaterThan(0);
    // (the ground's reads the most: were none counted, the counting itself would be at fault)
    expect(Math.max(...read)).toBeGreaterThan(MOST_PICTURES_A_SHADER_MAY_READ / 2);
    expect(Math.max(...read)).toBeLessThanOrEqual(MOST_PICTURES_A_SHADER_MAY_READ);
  },
);

test('every shader in the scene compiles', { tag: '@quick' }, async ({ context }) => {
  const { programs, problems } = await compileEveryShader(context);

  expect(problems).toEqual([]);
  expect(programs).toBeGreaterThan(0);
});

// A check that cannot fail proves nothing: one shader is given a line that cannot compile.
test('a shader that does not compile is reported', async ({ context }) => {
  const { problems } = await compileEveryShader(context, true);

  expect(problems.join('\n')).toContain('notDeclaredAnywhere');
});
