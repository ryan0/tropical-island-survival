import { setTimeout as pause } from 'node:timers/promises';

// Speaks to a Chrome that listens on a port of this computer: a phone's, its port carried here
// down the cable (`phone-on-cable.ts`), or a desktop's started with `--remote-debugging-port`,
// which stands in for one. (By Chrome's own protocol and nothing between: Playwright asks a
// phone's Chrome for things only a desktop's has.)

interface Answer {
  id?: number;
  method?: string;
  params?: Record<string, unknown>;
  result?: Record<string, unknown>;
  error?: { message: string };
}

export interface Wire {
  ask(method: string, params?: Record<string, unknown>): Promise<Record<string, unknown>>;
  /** Waits for Chrome to say a thing of its own accord. */
  hear(method: string): Promise<Record<string, unknown>>;
  close(): void;
}

interface Target {
  type: string;
  url: string;
  webSocketDebuggerUrl: string;
}

const OPENS_WITHIN = 20_000;

async function connect(address: string): Promise<Wire> {
  const socket = new WebSocket(address);
  await new Promise((resolve, reject) => {
    socket.addEventListener('open', resolve, { once: true });
    socket.addEventListener(
      'error',
      () => {
        reject(new Error(`Chrome does not answer at ${address}`));
      },
      { once: true },
    );
  });
  let asked = 0;
  const waiting = new Map<number, (answer: Answer) => void>();
  const listening = new Map<string, (params: Record<string, unknown>) => void>();
  socket.addEventListener('message', ({ data }) => {
    const answer = JSON.parse(String(data)) as Answer;
    if (answer.id !== undefined) {
      waiting.get(answer.id)?.(answer);
      waiting.delete(answer.id);
    } else if (answer.method !== undefined) {
      listening.get(answer.method)?.(answer.params ?? {});
      listening.delete(answer.method);
    }
  });
  // (the cable pulled out, or the page's process gone: whoever waits is told)
  socket.addEventListener('close', () => {
    for (const answer of waiting.values()) answer({ error: { message: 'Chrome has gone' } });
    waiting.clear();
  });

  return {
    ask(method, params = {}) {
      return new Promise((resolve, reject) => {
        const id = ++asked;
        waiting.set(id, ({ result, error }) => {
          if (error === undefined) resolve(result ?? {});
          else reject(new Error(`${method}: ${error.message}`));
        });
        if (socket.readyState === WebSocket.OPEN) {
          socket.send(JSON.stringify({ id, method, params }));
        } else {
          reject(new Error(`${method}: Chrome has gone`));
        }
      });
    },
    hear: (method) =>
      new Promise((resolve) => {
        listening.set(method, resolve);
      }),
    close() {
      socket.close();
    },
  };
}

const listOf = async (port: number): Promise<Target[]> =>
  (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()) as Target[];

/** Whether a Chrome answers at a port. */
export async function answersAt(port: number): Promise<boolean> {
  try {
    await listOf(port);
    return true;
  } catch {
    return false;
  }
}

/** Opens an address in a page of its own (a desktop's Chrome: a phone is told by its own command). */
export async function openPage(port: number, address: string): Promise<void> {
  await fetch(`http://127.0.0.1:${port}/json/new?${encodeURIComponent(address)}`, {
    method: 'PUT',
  });
}

/** A line to the page whose address begins so, once it is there. */
export async function pageAt(port: number, address: string): Promise<Wire> {
  const until = Date.now() + OPENS_WITHIN;
  while (Date.now() < until) {
    const page = (await listOf(port)).find(
      ({ type, url }) => type === 'page' && url.startsWith(address),
    );
    if (page !== undefined) return connect(page.webSocketDebuggerUrl);
    await pause(300);
  }
  throw new Error(`Chrome has no page at ${address}`);
}

/** What some words of JavaScript come to in the page. */
export async function evaluate(wire: Wire, expression: string): Promise<unknown> {
  const { result } = (await wire.ask('Runtime.evaluate', {
    expression,
    returnByValue: true,
    awaitPromise: true,
  })) as { result?: { value?: unknown } };
  return result?.value;
}

/** The page as it is on the glass, as a PNG. */
export async function takePicture(wire: Wire): Promise<Buffer> {
  const { data } = await wire.ask('Page.captureScreenshot', { format: 'png' });
  return Buffer.from(String(data), 'base64');
}

const TRACED = [
  'devtools.timeline',
  'disabled-by-default-devtools.timeline',
  'toplevel',
  'gpu',
  'viz',
  'cc',
  'benchmark',
  'disabled-by-default-gpu.service',
];

/** What every process of Chrome's does for some seconds, for https://ui.perfetto.dev to show. */
export async function takeTrace(wire: Wire, seconds: number): Promise<Buffer> {
  await wire.ask('Tracing.start', {
    traceConfig: { includedCategories: TRACED, recordMode: 'recordUntilFull' },
    transferMode: 'ReturnAsStream',
  });
  await pause(seconds * 1000);
  const complete = wire.hear('Tracing.tracingComplete');
  await wire.ask('Tracing.end');
  const { stream } = await complete;
  const pieces: Buffer[] = [];
  let isWhole = false;
  while (!isWhole) {
    const { data, base64Encoded, eof } = (await wire.ask('IO.read', { handle: stream })) as {
      data: string;
      base64Encoded?: boolean;
      eof: boolean;
    };
    pieces.push(Buffer.from(data, base64Encoded === true ? 'base64' : 'utf8'));
    isWhole = eof;
  }
  await wire.ask('IO.close', { handle: stream });
  return Buffer.concat(pieces);
}
