import type { Run } from './run.ts';

// What has been measured so far outlives the page: a phone's graphics driver may take the page
// down at any step (docs/DEVICE_NOTES.md). It is written where the next load finds it, and sent
// to the computer, after every step.

const KEPT_AS = 'phones-frames-run';
export const READINGS_ADDRESS = '/phone/readings';

export function keep(run: Run): void {
  try {
    localStorage.setItem(KEPT_AS, JSON.stringify(run));
  } catch {
    // (a private window keeps nothing: the run goes on, and is sent all the same)
  }
}

export function lastRunKept(): Run | null {
  try {
    const kept = localStorage.getItem(KEPT_AS);
    return kept === null ? null : (JSON.parse(kept) as Run);
  } catch {
    return null;
  }
}

/** Hands the run to the dev server, which writes it to a file; gives the file's name, or null where nobody listens. */
export async function send(run: Run): Promise<string | null> {
  try {
    const answer = await fetch(READINGS_ADDRESS, { method: 'POST', body: JSON.stringify(run) });
    return answer.ok ? await answer.text() : null;
  } catch {
    return null;
  }
}
