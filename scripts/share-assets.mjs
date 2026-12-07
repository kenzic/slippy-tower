// Renders the share card and icons (tools/share-card.ts) in headless Chrome and writes them to public/.
// Usage: npm run share-assets            (set CHROME=/path/to/chrome if it is not in the default place)
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createServer } from 'vite';

const ROOT = resolve(import.meta.dirname, '..');
const OUT = join(ROOT, 'public');
const NAMES = ['og-image.png', 'apple-touch-icon.png', 'favicon-32.png'];

const CHROME_CANDIDATES = [
  process.env.CHROME,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
].filter(Boolean);
const chrome = CHROME_CANDIDATES.find((p) => existsSync(p));
if (!chrome) {
  console.error('Chrome not found. Set CHROME=/path/to/chrome and retry.');
  process.exit(1);
}

const written = new Set();
const server = await createServer({
  root: ROOT,
  logLevel: 'error',
  server: { port: 5199, strictPort: false },
  plugins: [
    {
      name: 'share-assets-sink',
      configureServer(s) {
        s.middlewares.use('/__share-assets', (req, res) => {
          const name = new URL(req.url ?? '', 'http://x').searchParams.get('name') ?? '';
          if (req.method !== 'POST' || !NAMES.includes(name)) {
            res.statusCode = 400;
            return res.end('bad request');
          }
          const chunks = [];
          req.on('data', (c) => chunks.push(c));
          req.on('end', () => {
            writeFileSync(join(OUT, name), Buffer.concat(chunks));
            written.add(name);
            res.end('ok');
          });
        });
      },
    },
  ],
});
await server.listen();
const base = server.resolvedUrls.local[0];
const profile = mkdtempSync(join(tmpdir(), 'share-assets-'));

try {
  await new Promise((done, fail) => {
    const p = spawn(chrome, [
      '--headless=new',
      '--disable-gpu',
      '--no-first-run',
      `--user-data-dir=${profile}`,
      '--virtual-time-budget=10000',
      '--dump-dom',
      `${base}tools/share-card.html?save`,
    ], { stdio: ['ignore', 'pipe', 'ignore'] });
    let dom = '';
    p.stdout.on('data', (d) => (dom += d));
    p.on('error', fail);
    p.on('exit', () => (dom.includes('share-assets:done') ? done() : fail(new Error('page did not finish rendering'))));
  });
  const missing = NAMES.filter((n) => !written.has(n));
  if (missing.length) throw new Error(`not written: ${missing.join(', ')}`);
  for (const n of NAMES) console.log(`public/${n}  ${(statSync(join(OUT, n)).size / 1024).toFixed(1)} KB`);
} finally {
  await server.close();
  rmSync(profile, { recursive: true, force: true });
}
