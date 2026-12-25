import type { BuildToMeasure } from './run.ts';

// Which builds of the island there are to measure from where the page was opened: those the dev
// server knows of, or those of the site it stands on.

/** (What the dev server answers at `/phone/builds`, too: readings-server.ts.) */
export interface BuildsOffered {
  all: BuildToMeasure[];
  /** The build the work in hand is to be compared with, where there is one. */
  before: BuildToMeasure | null;
  /** The work in hand. */
  now: BuildToMeasure;
}

/** The site GitHub publishes: main at its root, every unmerged branch below `preview/` (tools/assemble-site.ts). */
async function buildsOfTheSite(): Promise<BuildsOffered> {
  const here = new URL('./', location.href).href;
  const [root] = here.split('preview/');
  const main: BuildToMeasure = { name: 'main', address: root };
  let previews: BuildToMeasure[] = [];
  try {
    const list = new URL('preview/', root).href;
    const answer = await fetch(list);
    if (answer.ok) {
      const page = new DOMParser().parseFromString(await answer.text(), 'text/html');
      previews = [...page.querySelectorAll('li a')].map((link) => ({
        name: link.textContent,
        address: new URL(link.getAttribute('href') ?? '', list).href,
      }));
    }
  } catch {
    // (a page by itself: there is what stands beside it)
  }
  const now = previews.find(({ address }) => address === here) ?? previews.at(0);
  return now === undefined
    ? { all: [main], before: null, now: main }
    : { all: [main, ...previews], before: main, now };
}

export async function findBuilds(): Promise<BuildsOffered> {
  try {
    const answer = await fetch('/phone/builds');
    if (answer.ok) return (await answer.json()) as BuildsOffered;
  } catch {
    // (no dev server: a published page)
  }
  return buildsOfTheSite();
}
