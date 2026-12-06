// What the page has been told on the browser's console, kept for the debug panel to show: a
// phone has no console to look in, and three.js says there, and nowhere else, when a shader
// would not compile cleanly or a shader reads more pictures than the graphics card allows.

// The first so many different things said are kept, each cut to so many letters.
const MOST_KEPT = 6;
const LETTERS_KEPT = 320;

export interface KeptWarnings {
  /** Each different warning or error, with how many times it has been said. */
  lines(): string[];
}

/** From now on, keeps what is said to the console as a warning or an error. Call it first of all. */
export function keepWarnings(): KeptWarnings {
  const timesSaid = new Map<string, number>();

  function keep(said: unknown[]): void {
    const text = said.map(String).join(' ').replace(/\s+/g, ' ').slice(0, LETTERS_KEPT);
    const times = timesSaid.get(text);
    if (times !== undefined) timesSaid.set(text, times + 1);
    else if (timesSaid.size < MOST_KEPT) timesSaid.set(text, 1);
  }

  for (const kind of ['warn', 'error'] as const) {
    const tell = console[kind].bind(console);
    console[kind] = (...said: unknown[]) => {
      keep(said);
      tell(...said);
    };
  }

  return {
    lines: () =>
      [...timesSaid].map(
        ([text, times]) => `console (${times} time${times === 1 ? '' : 's'}): ${text}`,
      ),
  };
}
