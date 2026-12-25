// What this machine's graphics driver makes of the page's shaders: how many instructions each comes to, and how many
// numbers (registers) it holds at once.
//
//   node tools/look/shader-registers.ts <folder> <index.html> [--view <x,y,z,yaw,pitch>] [--wind 0.66] [--top 8]
//   node tools/look/shader-registers.ts --alive <folder>/fasm_<name>.txt [--top 30]
//
// The first draws one view, has the driver write its listings into <folder>, and names the longest. The second reads one
// listing and says where the most numbers are alive at once, and which of those are carried furthest before they are used:
// made early and used late, each is paid for by every dot, whether the dot uses it or not. (25 December 2026: the sea's largest
// shader had gone from 32 registers to 35 and cost every dot of the sea a twentieth more. Three causes named by reading it were
// wrong. This listing showed some twenty numbers of the foam's patterns, read near the top and used at the end.)
//
// Needs an NVIDIA card and its Linux driver, whose listings these are. The phone's card is another maker's, and has rules
// of its own: a shader that holds fewer numbers is likely cheaper there too, and only the phone can say by how much.

import { mkdirSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { chromium } from '@playwright/test';
import type { ReferenceView } from '../../tests/reference-views.ts';
import { openScenePage, showMoment } from '../../tests/scene-page.ts';

const ON_THE_CARD = [
  '--use-gl=angle',
  '--use-angle=gl-egl',
  '--ignore-gpu-blocklist',
  '--enable-gpu',
];
// (kept from its store of shaders built before, or it writes nothing for those)
const DRIVER_WRITES_LISTINGS = {
  __GL_WriteProgramObjectAssembly: '1',
  __GL_WriteProgramObjectSource: '1',
  __GL_SHADER_DISK_CACHE: '0',
};

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    alive: { type: 'string' },
    view: { type: 'string', default: '20,3,330,1.9,-0.1' },
    wind: { type: 'string', default: '0.66' },
    top: { type: 'string' },
  },
});

if (values.alive !== undefined) sayWhatIsAlive(values.alive, Number(values.top ?? '30'));
else await listShaders(positionals[0], positionals[1], Number(values.top ?? '8'));

async function listShaders(folder: string, html: string, howMany: number): Promise<void> {
  const file = path.resolve(html);
  mkdirSync(folder, { recursive: true });
  const listingsBefore = readdirSync(folder).filter((name) => name.startsWith('fasm_'));
  if (listingsBefore.length > 0) throw new Error(`${folder} holds listings already: name another`);
  // (the driver writes them where its program was started)
  process.chdir(folder);
  const browser = await chromium.launch({
    args: ON_THE_CARD,
    env: { ...(process.env as Record<string, string>), ...DRIVER_WRITES_LISTINGS },
  });
  const { page, problems } = await openScenePage(await browser.newContext(), file);
  if (problems.length > 0) throw new Error(problems[0]);
  const [x, y, z, yaw, pitch] = values.view.split(',').map(Number);
  const moment = {
    waveTime: 50,
    wind: Number(values.wind),
    cloudCover: 0.45,
    sun: { dayPhase: 0.42 },
  };
  const view: ReferenceView = {
    name: 'listed',
    shows: 'a view whose shaders are listed',
    pose: [x, y, z, yaw, pitch],
    heightIsAboveGround: false,
    fieldOfView: 60,
    moments: [moment],
  };
  await showMoment(page, view, moment);
  await browser.close();

  const listings = readdirSync('.')
    .filter((name) => name.startsWith('fasm_'))
    .flatMap((name) => {
      const said = /(\d+) instructions, (\d+) R-regs/.exec(readFileSync(name, 'utf8'));
      return said ? [{ name, instructions: Number(said[1]), registers: Number(said[2]) }] : [];
    })
    .sort((a, b) => b.instructions - a.instructions);
  if (listings.length === 0) throw new Error('the driver wrote no listings: is it an NVIDIA card?');
  for (const { name, instructions, registers } of listings.slice(0, howMany)) {
    console.log(`${instructions} instructions, ${registers} registers  ${name}`);
  }
}

/** One line of a listing: what it makes and what it uses, as `R12.x`. */
interface Step {
  line: number;
  does: string;
  makes: Set<string>;
  uses: Set<string>;
  /** Made only where a condition holds: what the number was before may still be used. */
  onlySometimes: boolean;
}

function stepsOf(listing: readonly string[]): Step[] {
  const REGISTER = /\b([RH]\d+)(?:\.([xyzw]{1,4}))?(?!\w)/g;
  const NOT_STEPS =
    /^(#|!|OPTION|TEMP|SHORT|LONG|PARAM|CBUFFER|ATTRIB|OUTPUT|TEXTURE|END#|(RE)?ENDREP)/;
  const USES_ONLY = new Set(['IF', 'ELSE', 'ENDIF', 'REP', 'BRK', 'KIL', 'RET', 'END']);
  const PARTS_OF_DOT: Record<string, string> = { DP2: 'xy', DP3: 'xyz', DP4: 'xyzw' };
  const READS_WHOLE = new Set(['TEX', 'TXB', 'TXL', 'TXD', 'DDX', 'DDY']);
  const steps: Step[] = [];
  listing.forEach((text, index) => {
    const trimmed = text.trim();
    if (trimmed === '' || NOT_STEPS.test(trimmed)) return;
    const does = trimmed.split(/[\s.;]/)[0];
    const [target, ...sources] = trimmed.slice(trimmed.split(/\s/)[0].length).split(',');
    const step: Step = {
      line: index + 1,
      does,
      makes: new Set(),
      uses: new Set(),
      onlySometimes: target.includes('('),
    };
    steps.push(step);
    if (USES_ONLY.has(does)) {
      for (const [, register, parts = 'xyzw'] of trimmed.matchAll(REGISTER)) {
        for (const part of parts) step.uses.add(`${register}.${part}`);
      }
      return;
    }
    const made = [...target.matchAll(REGISTER)][0] as RegExpMatchArray | undefined;
    const madeParts = made?.at(2) ?? 'xyzw';
    if (made) for (const part of madeParts) step.makes.add(`${made[1]}.${part}`);
    const wanted = PARTS_OF_DOT[does] ?? madeParts;
    for (const [, register, parts = 'xyzw'] of sources.join(',').matchAll(REGISTER)) {
      const used =
        parts.length === 1 || READS_WHOLE.has(does)
          ? parts
          : Array.from(wanted, (part) => parts.padEnd(4, parts.at(-1))['xyzw'.indexOf(part)]).join(
              '',
            );
      for (const part of used) step.uses.add(`${register}.${part}`);
    }
  });
  return steps;
}

function sayWhatIsAlive(file: string, howMany: number): void {
  const listing = readFileSync(file, 'utf8').split('\n');
  const steps = stepsOf(listing);
  // Read from the end: a number is alive from where it is made to its last use. For each, the line that uses it next.
  let alive = new Map<string, number>();
  const branches: { after: Map<string, number>; otherwise?: Map<string, number> }[] = [];
  // (a half, H, takes half a register)
  const roomFor = (held: Map<string, number>) =>
    [...held.keys()].reduce((sum, name) => sum + (name.startsWith('H') ? 0.5 : 1), 0);
  let busiest = { room: 0, at: 0, held: alive };
  for (let at = steps.length - 1; at >= 0; at--) {
    const { line, does, makes, uses, onlySometimes } = steps[at];
    if (does === 'ENDIF') {
      branches.push({ after: new Map(alive) });
    } else if (does === 'ELSE') {
      const branch = branches[branches.length - 1];
      branch.otherwise = alive;
      alive = new Map(branch.after);
    } else if (does === 'IF') {
      const branch = branches.pop();
      for (const [name, usedAt] of branch?.otherwise ?? branch?.after ?? []) {
        alive.set(name, Math.min(usedAt, alive.get(name) ?? Infinity));
      }
    }
    if (!onlySometimes) for (const name of makes) alive.delete(name);
    for (const name of uses) alive.set(name, line);
    const room = roomFor(alive);
    if (room >= busiest.room) busiest = { room, at, held: new Map(alive) };
  }
  console.log(`busiest at line ${steps[busiest.at].line}: ${busiest.room} numbers held at once`);
  console.log('of those, carried furthest from there:');
  const furthest = [...busiest.held].sort((a, b) => b[1] - a[1]).slice(0, howMany);
  for (const [name, usedAt] of furthest) {
    const maker = steps.slice(0, busiest.at + 1).findLast(({ makes }) => makes.has(name));
    const madeAt = maker ? `made at line ${maker.line}` : 'given to the shader';
    console.log(`  ${name}  ${madeAt}, next used at ${usedAt}: ${listing[usedAt - 1].trim()}`);
  }
}
