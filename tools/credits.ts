// CREDITS.md, written afresh from what ships: the photographs the plants' pictures are cut from
// (plant-pictures/cut-recipes.ts) and the scans whose shapes and pictures are cut down
// (scans/scan-recipes.ts). Each tool that makes what ships calls this when it has run.

import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { sheets, sources } from './plant-pictures/cut-recipes.ts';
import { scans, scanSources } from './scans/scan-recipes.ts';

const repository = path.resolve(import.meta.dirname, '..');

interface Credited {
  title: string;
  author: string;
  licence: string;
  page: string;
}

const row = ({ title, author, licence, page }: Credited) =>
  `| [${title}](${page}) | ${author} | ${licence} |`;

export function writeCredits(): void {
  const photographs = [...new Set(sheets.flatMap((sheet) => sheet.cuts.map((cut) => cut.from)))]
    .sort()
    .map((name) => sources[name]);
  const scanned = [...new Set(scans.map((scan) => scan.from))]
    .sort()
    .map((name) => scanSources[name]);
  const lines = [
    '# Credits',
    '',
    "The leaves and bark of some of the island's plants are cut from these photographs",
    '(`tools/plant-pictures/cut-recipes.ts` says which part of each, `src/world/plants/pictures/` holds',
    'what was cut). Each is in the public domain or may be used with its author named, as here.',
    '',
    '| Photograph | Author | Licence |',
    '|---|---|---|',
    ...photographs.map(row),
    '',
    'Some things are scans of the real thing, cut down to a small part of their triangles and their',
    "picture's size (`tools/scans/scan-recipes.ts` says how far, `src/world/plants/scans/` holds the",
    'shapes). Each is in the public domain or may be used with its author named, as here.',
    '',
    '| Scan | Author | Licence |',
    '|---|---|---|',
    ...scanned.map(row),
    '',
  ];
  writeFileSync(path.join(repository, 'CREDITS.md'), lines.join('\n'));
}
