import { build } from 'esbuild';
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';

// La versión sale de TODO lo que se publica: si cambia cualquier pantalla, cambia
// la versión, cambia sw.js y el iPhone detecta que hay algo nuevo. (Si solo se mirara
// src/app.jsx, un cambio en otra pantalla no llegaría nunca a la app instalada.)
const CACHE_LINE = /const CACHE_NAME = '.*?';/;
const filesIn = (dir) => readdirSync(dir).sort().flatMap((name) => {
  const p = join(dir, name);
  return statSync(p).isDirectory() ? filesIn(p) : [p];
});
// Dibujos de los ejercicios (demos/): tienen su propia caché en sw.js, con la lista de
// archivos y una versión que solo cambia si cambian ellos. Se escribe antes de calcular la
// versión de la app, para que esta también cambie cuando cambia un dibujo.
const DEMO_LINES = /const DEMO_CACHE = '.*?';\nconst DEMO_FILES = \[.*?\];/s;
const demoFiles = filesIn('demos').filter((f) => f.endsWith('.json'));
const demoHasher = createHash('sha256');
for (const file of demoFiles) {
  demoHasher.update(file.split('\\').join('/'));
  demoHasher.update(readFileSync(file));
}
const demoUrls = demoFiles.map((f) => `./${f.split('\\').join('/')}`);
const swBefore = readFileSync('sw.js', 'utf8');
if (!DEMO_LINES.test(swBefore)) throw new Error('sw.js: no encuentro las líneas DEMO_CACHE / DEMO_FILES');
writeFileSync('sw.js', swBefore.replace(DEMO_LINES,
  `const DEMO_CACHE = 'app-fitness-demos-${demoHasher.digest('hex').slice(0, 8)}';\nconst DEMO_FILES = ${JSON.stringify(demoUrls)};`));

const sources = [...filesIn('src'), 'index.html', 'manifest.json', 'sw.js', ...filesIn('icons'), ...filesIn('demos')];
const hasher = createHash('sha256');
for (const file of sources) {
  hasher.update(file);
  // En sw.js se ignora la línea de la versión, que la escribe este mismo script.
  hasher.update(file === 'sw.js' ? readFileSync(file, 'utf8').replace(CACHE_LINE, '') : readFileSync(file));
}
const hash = hasher.digest('hex').slice(0, 8);
const now = new Date();
const pad = (n) => String(n).padStart(2, '0');
const date = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`; // fecha local
const version = `${date}-${hash}`;

await build({
  entryPoints: ['src/app.jsx'],
  bundle: true,
  minify: true,
  loader: { '.js': 'jsx' },
  outfile: 'bundle.js',
  define: { __APP_VERSION__: JSON.stringify(version) }
});

// El prefijo 'app-fitness-' es el que sw.js usa para borrar SOLO sus cachés viejas.
const swPath = 'sw.js';
const sw = readFileSync(swPath, 'utf8');
writeFileSync(swPath, sw.replace(CACHE_LINE, `const CACHE_NAME = 'app-fitness-${version}';`));

console.log(`Version: ${version}`);
