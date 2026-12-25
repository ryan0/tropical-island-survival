import { execFileSync } from 'node:child_process';

// The phone at the other end of a cable, by `adb`, which comes with Android's tools for
// developers: whether it is there and ready, and Chrome's port of it carried to this computer.
//
// (Written on 25 December 2026 with no phone to try it on.)

const CHROME = 'com.android.chrome';
const WAKE = 'KEYCODE_WAKEUP';
const CHROMES_SWITCHES = '/data/local/tmp/chrome-command-line';

const HOW_TO_ALLOW = [
  'On the phone: Settings, About phone, touch "Build number" seven times; then Settings, System,',
  'Developer options, "USB debugging" on. Then plug it in with a cable that carries data.',
].join('\n');

/** Said to whoever ran the command, without the story of where in the program it was. */
export class NotReady extends Error {}

function adb(...words: string[]): string {
  try {
    return execFileSync('adb', words, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  } catch (error) {
    const { code, stderr } = error as { code?: string; stderr?: string };
    if (code === 'ENOENT') throw new NotReady('There is no adb here: sudo apt install adb');
    throw new NotReady(`adb ${words.join(' ')} failed: ${(stderr ?? '').trim()}`);
  }
}

/** The one phone that is plugged in and allows it; says in words what is in the way otherwise. */
function findPhone(): string {
  const lines = adb('devices')
    .split('\n')
    .slice(1)
    .map((line) => line.trim())
    .filter((line) => line !== '');
  const phones = lines.map((line) => line.split(/\s+/));
  const ready = phones.find(([, state]) => state === 'device');
  if (ready !== undefined) return ready[0];
  if (phones.length === 0)
    throw new NotReady(`No phone is plugged in, or it does not allow it.\n${HOW_TO_ALLOW}`);
  const [[name, state]] = phones;
  if (state === 'unauthorized') {
    throw new NotReady(
      `The phone ${name} asks whether to trust this computer: look at its screen, and touch Allow.`,
    );
  }
  throw new NotReady(
    state === 'no'
      ? `This computer may not speak to the phone (Linux wants a rule for it): sudo apt install android-sdk-platform-tools-common, then plug it in again.`
      : `The phone ${name} is "${state}": pull the cable out and plug it in again.`,
  );
}

export interface PhoneOnCable {
  model: string;
  /** Has the phone's own `localhost` at a port reach this computer's. */
  bringServer(port: number): void;
  /** Opens an address in the phone's Chrome. */
  open(address: string): void;
  /** Chrome's port, as a port of this computer. */
  chromesPort(): number;
  /** Takes the ports away again. */
  letGo(): void;
  /** How warm it is, and how full: a warm phone is a slow one. */
  warmth(): string;
  /**
   * Has Chrome start afresh with switches of its own, and gives what puts it back as it was.
   * Chrome reads them only if `chrome://flags/#enable-command-line-on-non-rooted-devices` is on,
   * which is the phone's owner's to switch.
   */
  startChromeWith(switches: readonly string[]): () => void;
}

export function phoneOnCable(): PhoneOnCable {
  const name = findPhone();
  const shell = (...words: string[]) => adb('-s', name, 'shell', ...words);

  shell('input', 'keyevent', WAKE);
  if (/mDreamingLockscreen=true|isKeyguardShowing=true/.test(shell('dumpsys', 'window')))
    throw new NotReady('The phone is locked: unlock it, and run this again.');
  if (!shell('pm', 'list', 'packages', CHROME).includes(CHROME))
    throw new NotReady('The phone has no Chrome.');

  /** Writes Chrome's switches, or takes the file away where there was none, and stops Chrome so that it reads them. */
  function setSwitches(line: string): void {
    // (the phone's own shell does the writing: the line is put in quotes for it)
    if (line === '') shell('rm', '-f', CHROMES_SWITCHES);
    else shell(`echo '${line.replaceAll("'", '')}' > ${CHROMES_SWITCHES}`);
    shell('am', 'force-stop', CHROME);
  }

  const portsHere: number[] = [];
  const portsThere: number[] = [];
  return {
    model: shell('getprop', 'ro.product.model').trim(),
    bringServer(port) {
      adb('-s', name, 'reverse', `tcp:${port}`, `tcp:${port}`);
      portsThere.push(port);
    },
    open(address) {
      // (the phone's own shell reads the words again: the address is put in quotes for it)
      shell(
        'am',
        'start',
        '-a',
        'android.intent.action.VIEW',
        '-d',
        `'${address.replaceAll("'", '%27')}'`,
        CHROME,
      );
    },
    chromesPort() {
      const port = Number(
        adb('-s', name, 'forward', 'tcp:0', 'localabstract:chrome_devtools_remote').trim(),
      );
      portsHere.push(port);
      return port;
    },
    letGo() {
      for (const port of portsHere.splice(0)) adb('-s', name, 'forward', '--remove', `tcp:${port}`);
      for (const port of portsThere.splice(0))
        adb('-s', name, 'reverse', '--remove', `tcp:${port}`);
    },
    startChromeWith(switches) {
      const before = shell(`cat ${CHROMES_SWITCHES} 2>/dev/null || true`).trim();
      setSwitches(['chrome', ...switches].join(' '));
      return () => {
        setSwitches(before);
      };
    },
    warmth() {
      const [, tenths = '?'] = /temperature: (\d+)/.exec(shell('dumpsys', 'battery')) ?? [];
      const [, level = '?'] = /level: (\d+)/.exec(shell('dumpsys', 'battery')) ?? [];
      const [, status = '?'] =
        /Thermal Status: (\d+)/.exec(shell('dumpsys', 'thermalservice')) ?? [];
      return `battery ${level}% at ${Number(tenths) / 10} C, held back for heat: ${status} (0 not at all, 3 and more much)`;
    },
  };
}
