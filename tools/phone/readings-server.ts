import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import type { IncomingMessage } from 'node:http';
import path from 'node:path';
import type { ViteDevServer } from 'vite';
import type { BuildsOffered } from './builds.ts';
import { READINGS_ADDRESS } from './kept-run.ts';
import { describeRun } from './run-in-words.ts';
import type { BuildToMeasure, Run } from './run.ts';

// What the dev server does for the measuring page: says which builds there are to measure, serves
// them as they were built, and writes what was measured into a folder git ignores.

export const READINGS_FOLDER = 'phone-readings';
const WORKING_FILES: BuildToMeasure = {
  name: 'the working files',
  address: '/',
};
const BUILDS_ADDRESS = '/phone/builds';
const LONGEST_RUN = 4_000_000;
const COMMIT = /^[0-9a-f]{40}$/;
const WHEN = { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' } as const;

interface BuiltPage extends BuildToMeasure {
  file: string;
  builtAt: number;
}

/** The built pages of a folder, the newest first. */
function builtPagesIn(root: string, folder: string, called: string): BuiltPage[] {
  const at = path.join(root, folder);
  if (!existsSync(at)) return [];
  return readdirSync(at)
    .filter((name) => name.endsWith('.html') && name !== 'measure.html')
    .map((name) => {
      const file = path.join(at, name);
      const { mtime } = statSync(file);
      const itsOwn = path.basename(name, '.html');
      const told = COMMIT.test(itsOwn) ? itsOwn.slice(0, 7) : itsOwn;
      return {
        name: `${called}${itsOwn === 'index' ? '' : ` ${told}`} (${mtime.toLocaleString('en-GB', WHEN)})`,
        address: `${BUILDS_ADDRESS}/${path.basename(folder)}/${name}`,
        file,
        builtAt: mtime.getTime(),
      };
    })
    .sort((a, b) => b.builtAt - a.builtAt);
}

function findBuiltPages(root: string) {
  const here = builtPagesIn(root, 'dist', 'the last build here');
  const merged = builtPagesIn(root, 'node_modules/.cache/reference-builds', 'the last one merged,');
  const putThere = builtPagesIn(root, `${READINGS_FOLDER}/builds`, 'the one put there,');
  return { here, merged, putThere };
}

function lastChanged(root: string): number {
  const source = path.join(root, 'src');
  const files = readdirSync(source, { recursive: true, encoding: 'utf8' });
  return Math.max(...files.map((name) => statSync(path.join(source, name)).mtimeMs));
}

function buildsServed(root: string): BuildsOffered {
  const { here, merged, putThere } = findBuiltPages(root);
  const told = ({ name, address }: BuildToMeasure): BuildToMeasure => ({ name, address });
  return {
    all: [...here.map(told), WORKING_FILES, ...merged.map(told), ...putThere.map(told)],
    before: merged.map(told).at(0) ?? null,
    // (a build made since the files were last changed is them, and stays so if they are changed meanwhile)
    now:
      here
        .filter(({ builtAt }) => builtAt > lastChanged(root))
        .map(told)
        .at(0) ?? WORKING_FILES,
  };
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
    const { here, merged, putThere } = findBuiltPages(root);
    const asked = `${BUILDS_ADDRESS}${request.url ?? ''}`;
    const build = [...here, ...merged, ...putThere].find(({ address }) => address === asked);
    if (build === undefined) {
      response.setHeader('Content-Type', 'application/json');
      response.end(JSON.stringify(buildsServed(root)));
    } else {
      response.setHeader('Content-Type', 'text/html; charset=utf-8');
      response.end(readFileSync(build.file));
    }
  });

  middlewares.use(READINGS_ADDRESS, (request, response, next) => {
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
