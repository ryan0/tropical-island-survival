import { execFileSync } from 'node:child_process';
import { defineConfig } from 'vite';
import glsl from 'vite-plugin-glsl';
import { viteSingleFile } from 'vite-plugin-singlefile';
import packageJson from './package.json' with { type: 'json' };
import { glslForProgram } from './tools/glsl-for-program-plugin.ts';
import { phoneLink } from './tools/phone-link-plugin.ts';
import { threePatches } from './tools/three-patches-plugin.ts';

function git(...args: string[]): string {
  return execFileSync('git', args, { cwd: import.meta.dirname, encoding: 'utf8' }).trim();
}

// A page built from edited files must not pass for the commit it started from in a screenshot.
function commitOfThisBuild(): string {
  const commit = git('rev-parse', '--short=7', 'HEAD');
  const hasUncommittedChanges = git('status', '--porcelain') !== '';
  return hasUncommittedChanges ? `${commit}-dirty` : commit;
}

export default defineConfig({
  base: './',
  // The page is one file, so there is never a module to preload.
  build: { modulePreload: { polyfill: false } },
  define: {
    'import.meta.env.BUILD_VERSION': JSON.stringify(packageJson.version),
    'import.meta.env.BUILD_COMMIT': JSON.stringify(commitOfThisBuild()),
  },
  // three.js is served as its own file while developing, and not bundled beforehand with the other
  // packages: so that the few lines of it that are changed (tools/three-patches-plugin.ts) are changed
  // for the dev server as for the built page.
  optimizeDeps: { exclude: ['three'] },
  plugins: [
    threePatches(),
    // Chunks include what they need, so two chunks may both include a third: it must appear once.
    glsl({ removeDuplicatedImports: true, warnDuplicatedImports: false }),
    // Formulas written once, in GLSL, for the shaders, and given to the program as JavaScript.
    glslForProgram('virtual:island-shape', 'src/world/island-shape'),
    glslForProgram('virtual:ground-patterns', 'src/world/ground-patterns'),
    glslForProgram('virtual:wave-timing', 'src/sea/wave-timing'),
    viteSingleFile(),
    phoneLink(),
  ],
});
