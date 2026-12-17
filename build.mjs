import { build } from 'vite';
import { mkdirSync, readFileSync } from 'node:fs';
import { writeEditorPair } from 'clipo-plugin-sdk/release';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('./', import.meta.url));
const output = join(root, 'dist');
mkdirSync(output, { recursive: true });
const board = join(root, 'src/editor.tsx');
const result = await build({
  root,
  configFile: false,
  publicDir: false,
  logLevel: 'error',
  build: {
    write: false,
    lib: { entry: board, formats: ['iife'], name: 'ClipoBoard' },
    rolldownOptions: { output: { codeSplitting: false } },
  },
  define: { 'process.env.NODE_ENV': JSON.stringify('production') },
});
const files = [result].flat().flatMap((r) => r.output);
const [script, ...extra] = files.filter((f) => f.type === 'chunk');
const css = files.find((f) => f.fileName.endsWith('.css')).source;
if (
  extra.length ||
  script.dynamicImports.some((name) => name !== script.fileName) ||
  script.imports.length
)
  throw Error(JSON.stringify([extra.length, script.dynamicImports.slice(0, 5), script.imports]));
// The package uses string literals for FontFace sources, outside Vite's CSS pipeline.
const dist = dirname(fileURLToPath(import.meta.resolve('@excalidraw/excalidraw')));
const js = script.code
  .replace(
    /["`]\.\/(fonts\/[\w./-]+\.woff2)["`]/g,
    (_, file) =>
      '"data:font/woff2;base64,' + readFileSync(join(dist, file)).toString('base64') + '"'
  )
  .replace(/<\/script/gi, '<\\/script');
if (js.includes('./fonts/')) throw Error('Invalid font bundle');
const manifest = {
  id: 'clipo.canvas',
  name: 'Excalidraw',
  version: '1.4.1',
  apiVersion: 1,
  permissions: ['workspace.view', 'storage.private', 'editor.drawing'],
  contributes: {
    activity: { title: 'Excalidraw', icon: 'pencil-ruler' },
    view: { type: 'collection' },
  },
};
writeEditorPair(output, manifest, '1.4.0', { script: js, css });
