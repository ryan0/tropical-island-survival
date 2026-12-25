import { execFileSync } from 'node:child_process';
import { renderUnicodeCompact } from 'uqr';
import type { Plugin } from 'vite';
import { servePhonesReadings } from './phone/readings-server.ts';

// Pages for a phone to run (tools/phone/README.md), served beside the island: one measures its
// frames, the other draws shadows by themselves.
const MEASURING_PAGE = 'tools/phone/measure.html';
const SHADOWS_PAGE = 'tools/phone/shadows.html';
const DEV_SERVERS_SCRIPT = /<script type="module" src="[^"]*\/@vite\/client"><\/script>/;
// The last build made before this repository existed, as git keeps it: to ask a phone whether a
// fault is older than the repository.
const BUILD_78 = { servedAt: '/build-78.html', keptAt: 'build-78:legacy/build78.html' };

// Started with `--host`, the dev server can be opened from the phone on the home network. Its
// address is printed as a QR code as well, for the phone's camera: nothing to type.
export function phoneLink(): Plugin {
  return {
    name: 'phone-link',
    apply: 'serve',
    // The dev server puts a script into every page that loads it again when a file is saved: not
    // into the one that is measuring.
    transformIndexHtml: {
      order: 'post',
      handler: (html, { path }) =>
        path.endsWith(MEASURING_PAGE) ? html.replace(DEV_SERVERS_SCRIPT, '') : html,
    },
    configureServer(server) {
      const printAddresses = server.printUrls.bind(server);
      server.printUrls = () => {
        printAddresses();
        const onTheNetwork = server.resolvedUrls?.network.at(0);
        if (onTheNetwork === undefined) return;
        console.log(`\n${renderUnicodeCompact(onTheNetwork)}\n`);
        const measuring = onTheNetwork + MEASURING_PAGE;
        console.log(
          `  to measure the phone's frames: ${measuring}\n\n${renderUnicodeCompact(measuring)}\n`,
        );
        console.log(`  shadows by themselves: ${onTheNetwork}${SHADOWS_PAGE}\n`);
      };
      servePhonesReadings(server);

      server.middlewares.use(BUILD_78.servedAt, (_request, response) => {
        response.setHeader('Content-Type', 'text/html; charset=utf-8');
        response.end(execFileSync('git', ['show', BUILD_78.keptAt], { cwd: server.config.root }));
      });
    },
  };
}
