// Every check there is, side by side: the types, the lint and the layout take a core each, and are done
// long before the tests are.
//
//   node tools/run-checks.ts [what the tests are told, as --grep @quick]
//
// The tests speak as they go; another check is heard as soon as it has found something, and only then.

import { spawn } from 'node:child_process';
import path from 'node:path';

const repository = path.resolve(import.meta.dirname, '..');

/** Runs one of the installed programs; says whether it was content, and all it said unless it speaks for itself. */
function run(
  program: string,
  args: string[],
  speaks: 'as it goes' | 'when done' = 'when done',
): Promise<{ passed: boolean; said: string }> {
  return new Promise((resolve, reject) => {
    const running = spawn(path.join(repository, 'node_modules', '.bin', program), args, {
      cwd: repository,
      stdio: speaks === 'as it goes' ? 'inherit' : 'pipe',
    });
    let said = '';
    for (const voice of [running.stdout, running.stderr]) {
      voice?.on('data', (part: Buffer) => (said += part.toString()));
    }
    running.on('error', reject);
    running.on('close', (code) => {
      resolve({ passed: code === 0, said });
    });
  });
}

async function buildAndTest(...told: string[]) {
  const build = await run('vite', ['build'], 'as it goes');
  return build.passed ? run('playwright', ['test', ...told], 'as it goes') : build;
}

const checks = {
  types: run('tsc', ['-b']),
  lint: run('eslint', ['.']),
  layout: run('prettier', ['--check', '.']),
  tests: buildAndTest(...process.argv.slice(2)),
};
const failed: string[] = [];
await Promise.all(
  Object.entries(checks).map(async ([name, check]) => {
    const { passed, said } = await check;
    if (passed) return;
    failed.push(name);
    console.error(`\nThe ${name} failed.\n${said}`);
  }),
);
if (failed.length > 0) {
  console.error(`\nFailed: ${failed.join(', ')}.`);
  process.exitCode = 1;
}
