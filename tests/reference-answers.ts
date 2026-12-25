import { createHash } from 'node:crypto';
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { Browser } from '@playwright/test';
import { projectRoot, theReference } from './pages';

// The reference build changes only when Ryan merges, so what it answers - its pictures, where
// everything in its scene is, its sound - is asked for once and kept on this machine: asking again
// would be half of every comparison. An answer is used only while all that it was got with is
// unchanged - the page, how the tests open and step the page, the browser and its settings, the
// installed packages, the processor - and the question is the same. Otherwise it is asked for
// again. To have everything asked for again, delete the folder.
const KEPT_IN = path.join(projectRoot, 'node_modules', '.cache', 'reference-answers');

const ASKED_WITH = [
  import.meta.filename,
  path.join(import.meta.dirname, 'scene-page.ts'),
  path.join(projectRoot, 'playwright.config.ts'),
  path.join(projectRoot, 'package-lock.json'),
];

function fingerprint(parts: (string | Buffer)[]): string {
  const hash = createHash('sha256');
  for (const part of parts) hash.update(part).update('\0');
  return hash.digest('hex').slice(0, 16);
}

function fingerprintOfAllAskedWith(browser: Browser, page: string): string {
  return fingerprint([
    ...[page, ...ASKED_WITH].map((file) => readFileSync(file)),
    browser.version(),
    os.cpus()[0]?.model ?? os.arch(),
  ]);
}

// Answers got with something that has since changed will not be asked for again.
function discardAllBut(current: string): void {
  for (const name of readdirSync(KEPT_IN)) {
    if (name !== current) rmSync(path.join(KEPT_IN, name), { recursive: true, force: true });
  }
}

const partFile = (folder: string, index: number) => path.join(folder, String(index));

function keep(folder: string, answer: Buffer[]): void {
  const unfinished = `${folder}.unfinished-${process.pid}`;
  mkdirSync(unfinished, { recursive: true });
  answer.forEach((part, index) => {
    writeFileSync(partFile(unfinished, index), part);
  });
  // The folder appears complete or not at all. If another run at the same time has asked the
  // same, its answer is the same and stays.
  try {
    renameSync(unfinished, folder);
  } catch {
    rmSync(unfinished, { recursive: true, force: true });
  }
}

export interface Question {
  name: string;
  /** All that the answer hangs on beside the page: the views, or the text of the test that asks. */
  askedBy: string;
}

/**
 * What the reference build answers, in one part or several; null where there is no reference build, or where
 * it can no longer be driven as the tests now drive a page (a renamed hook, a control that has gone).
 */
export async function askTheReference(
  browser: Browser,
  { name, askedBy }: Question,
  ask: (referencePage: string) => Promise<Buffer[]>,
): Promise<Buffer[] | null> {
  const { page } = theReference();
  if (page === null) return null;

  const askedWith = fingerprintOfAllAskedWith(browser, page);
  const folder = path.join(KEPT_IN, askedWith, `${name}-${fingerprint([askedBy])}`);
  if (existsSync(folder)) {
    return readdirSync(folder).map((_, index) => readFileSync(partFile(folder, index)));
  }
  try {
    const answer = await ask(page);
    keep(folder, answer);
    discardAllBut(askedWith);
    return answer;
  } catch (error) {
    const reason = error instanceof Error ? error.message.split('\n')[0] : String(error);
    console.warn(`The reference build could not be asked: ${reason}`);
    return null;
  }
}

/** The same for an answer that is not a picture: anything that can be written as JSON. */
export async function askTheReferenceInWords<Answer>(
  browser: Browser,
  question: Question,
  ask: (referencePage: string) => Promise<Answer>,
): Promise<Answer | null> {
  const kept = await askTheReference(browser, question, async (page) => [
    Buffer.from(JSON.stringify(await ask(page))),
  ]);
  return kept === null ? null : (JSON.parse(kept[0].toString()) as Answer);
}
