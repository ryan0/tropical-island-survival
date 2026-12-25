import path from 'node:path';

export const projectRoot = path.resolve(import.meta.dirname, '..');

/** The page under test: the working files, built. */
export const builtPage = path.join(projectRoot, 'dist', 'index.html');

/** What a run compares the built page with (reference-build.ts). */
export interface Reference {
  /** The reference build's page; null where there is nothing to compare with. */
  page: string | null;
  /** Which commit it was built from, or why there is none. */
  description: string;
}

// The reference is found once, before any test starts, and every test reads it from here.
const REFERENCE_VARIABLE = 'REVIEW_REFERENCE';

export function announceReference(reference: Reference): void {
  process.env[REFERENCE_VARIABLE] = JSON.stringify(reference);
}

export function theReference(): Reference {
  const announced = process.env[REFERENCE_VARIABLE];
  if (announced === undefined) throw new Error('no reference was announced before the tests');
  return JSON.parse(announced) as Reference;
}
