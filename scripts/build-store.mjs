// On Termux the Vite CLI can exit during the PWA plugin's nested build.
// Keep Node alive until the worker contains its injected precache manifest.
import { build } from 'vite';
import { readFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';

await build();
const deadline = Date.now() + 30000;
for (;;) {
  const worker = await readFile('dist/sw.js', 'utf8').catch((error) => {
    if (error.code === 'ENOENT') return '';
    throw error;
  });
  if (worker.includes('index.html') && !worker.includes('__WB_MANIFEST')) break;
  if (Date.now() >= deadline) throw new Error('Incomplete PWA build. Expected dist/sw.js with an injected precache.');
  await delay(100);
}
