// npm test: compila scripts/smoke-entry.jsx para Node y lo ejecuta.
import { build } from 'esbuild';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const out = join(tmpdir(), `app-fitness-smoke-${process.pid}.mjs`);
await build({
  entryPoints: ['scripts/smoke-entry.jsx'],
  bundle: true,
  platform: 'node',
  format: 'esm',
  outfile: out,
  loader: { '.js': 'jsx' },
  define: { __APP_VERSION__: '"test"' },
  logLevel: 'error',
  banner: { js: "import { createRequire } from 'module'; const require = createRequire(import.meta.url);" },
});
await import(pathToFileURL(out).href);
