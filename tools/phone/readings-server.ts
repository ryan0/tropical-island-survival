import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import type { IncomingMessage } from 'node:http';
import path from 'node:path';
import type { ViteDevServer } from 'vite';
import { describeRun, type BuildToMeasure, type Run } from './run.ts';

// What the dev server does for the measuring page: says which builds there are to measure, serves
// them as they were built, and writes what was measured into a folder git ignores.

export const READINGS_FOLDER = 'phone-readings';
/** Where a built page is looked for: the last build, the builds the checks keep, and whatever is put into the readings' folder. */
const BUILDS_FOLDERS = [
  'dist',
  'node_modules/.cache/reference-builds',
  `${READINGS_FOLDER}/builds`,
];
const BUILDS_ADDRESS = '/phone/builds';
const LONGEST_RUN = 4_000_000;

function buildsIn(root: string): (BuildToMeasure & { file: string })[] {
  return BUILDS_FOLDERS.flatMap((folder) => {
    const at = path.join(root, folder);
    if (!existsSync(at)) return [];
    return readdirSync(at)
      .filter((file) => file.endsWith('.html') && file !== 'measure.html')
      .map((file) => {
        const built = statSync(path.join(at, file)).mtime.toLocaleString('en-GB');
        return {
          name:
            folder === 'dist' ? `the last build here, ${built}` : `${file.slice(0, 12)}, ${built}`,
          address: `${BUILDS_ADDRESS}/${path.basename(folder)}/${file}`,
          file: path.join(at, file),
        };
      });
  });
}

async function bodyOf(request: IncomingMessage): Promise<string> {
  let body = '';
  for await (const piece of request) {
    body += String(piece);
    if (body.length > LONGEST_RUN) throw new Error('too long to be a run');
  }
  return body;
}

function writeRun(root: string, run: Run): string {
  // (the name comes from the page: nothing of it but letters, figures and dashes is used)
  const name = run.id.replaceAll(/[^\w-]/g, '-').slice(0, 60);
  const folder = path.join(root, READINGS_FOLDER);
  mkdirSync(folder, { recursive: true });
  writeFileSync(path.join(folder, `${name}.json`), JSON.stringify(run, null, 1));
  writeFileSync(path.join(folder, `${name}.txt`), `${describeRun(run)}\n`);
  return `${READINGS_FOLDER}/${name}.txt`;
}

export function servePhonesReadings({ config, middlewares }: ViteDevServer): void {
  const { root, logger } = config;

  middlewares.use(BUILDS_ADDRESS, (request, response) => {
    const builds = buildsIn(root);
    const asked = `${BUILDS_ADDRESS}${request.url ?? ''}`;
    const build = builds.find(({ address }) => address === asked);
    if (build !== undefined) {
      response.setHeader('Content-Type', 'text/html; charset=utf-8');
      response.end(readFileSync(build.file));
      return;
    }
    response.setHeader('Content-Type', 'application/json');
    response.end(JSON.stringify(builds.map(({ name, address }) => ({ name, address }))));
  });

  middlewares.use('/phone/readings', (request, response, next) => {
    if (request.method !== 'POST') {
      next();
      return;
    }
    bodyOf(request)
      .then((body) => {
        const run = JSON.parse(body) as Run;
        const file = writeRun(root, run);
        if (run.done === run.steps.length) logger.info(`\n${describeRun(run)}\n\n  ${file}\n`);
        response.end(file);
      })
      .catch((error: unknown) => {
        response.statusCode = 400;
        response.end(String(error));
      });
  });
}
