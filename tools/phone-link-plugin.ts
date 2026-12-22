import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { renderUnicodeCompact } from 'uqr';
import type { Plugin } from 'vite';

// A page of tests for a phone to run (tools/phone), served beside the island while there is one.
const PHONES_TESTS = 'tools/phone/shadows.html';
// The last build made before this repository existed, as git keeps it: to ask a phone whether a
// fault is older than the repository.
const BUILD_78 = { servedAt: '/build-78.html', keptAt: 'build-78:legacy/build78.html' };

// Started with `--host`, the dev server can be opened from the phone on the home network. Its
// address is printed as a QR code as well, for the phone's camera: nothing to type.
export function phoneLink(): Plugin {
  return {
    name: 'phone-link',
    apply: 'serve',
    configureServer(server) {
      const printAddresses = server.printUrls.bind(server);
      server.printUrls = () => {
        printAddresses();
        const onTheNetwork = server.resolvedUrls?.network.at(0);
        if (onTheNetwork === undefined) return;
        console.log(`\n${renderUnicodeCompact(onTheNetwork)}\n`);
        if (!existsSync(resolve(server.config.root, PHONES_TESTS))) return;
        const tests = onTheNetwork + PHONES_TESTS;
        console.log(`  the phone's tests: ${tests}\n\n${renderUnicodeCompact(tests)}\n`);
      };

      server.middlewares.use(BUILD_78.servedAt, (_request, response) => {
        response.setHeader('Content-Type', 'text/html; charset=utf-8');
        response.end(execFileSync('git', ['show', BUILD_78.keptAt], { cwd: server.config.root }));
      });
    },
  };
}
